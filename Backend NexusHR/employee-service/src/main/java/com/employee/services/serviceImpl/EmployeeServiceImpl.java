package com.employee.services.serviceImpl;

import com.employee.audit.Audited;
import com.employee.client.AuthClient;
import com.employee.domain.entity.Department;
import com.employee.domain.entity.Employee;
import com.employee.domain.enums.AuditAction;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.domain.enums.NotificationType;
import com.employee.dtos.request.EmployeeRequestDto;
import com.employee.dtos.request.ProvisionRequest;
import com.employee.dtos.request.SkillsRequestDto;
import com.employee.dtos.request.UserStatusRequest;
import com.employee.dtos.response.ApiResponse;
import com.employee.dtos.response.EmployeeResponseDto;
import com.employee.dtos.response.PageResponse;
import com.employee.events.NotificationEvent;
import com.employee.exceptions.DuplicateResourceException;
import com.employee.exceptions.ResourceNotFoundException;
import com.employee.repositories.DepartmentRepository;
import com.employee.repositories.EmployeeRepository;
import com.employee.services.service.EmployeeService;
import com.google.gson.Gson;
import io.netty.util.internal.StringUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
public class EmployeeServiceImpl implements EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final AuthClient authClient;
    private final RedisTemplate<String, String> redisTemplate;
    private final Gson gson;

    public EmployeeServiceImpl(EmployeeRepository employeeRepository, DepartmentRepository departmentRepository, ApplicationEventPublisher eventPublisher, AuthClient authClient, RedisTemplate<String, String> redisTemplate, Gson gson) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.eventPublisher = eventPublisher;
        this.authClient = authClient;
        this.redisTemplate = redisTemplate;
        this.gson = gson;
    }


    @Override
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_CREATED, entityId = "#result.id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode}), #{#result.email}")
    public EmployeeResponseDto create(EmployeeRequestDto requestDto) {

        String email = requestDto.getEmail().trim().toLowerCase();

        if (employeeRepository.existsByEmail(email)) {
            throw new DuplicateResourceException(
                    "Employee with email " + email + " already exists");
        }

        Department department = departmentRepository.findById(requestDto.getDepartmentId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Department not found with id " + requestDto.getDepartmentId()));

        Employee manager = null;
        if (requestDto.getManagerId() != null) {
            manager = employeeRepository.findById(requestDto.getManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Manager not found with id " + requestDto.getManagerId()));
        }

        Employee employee = buildEmployee(requestDto, email, department, manager);
        // saveAndFlush: get the id now, and fail on DB constraints BEFORE calling auth-service
        Employee saved = employeeRepository.saveAndFlush(employee);

        // Create/link the login account. If this throws, the employee insert rolls back.
        // provision() is idempotent on auth-service, so a retry after a failure is safe.
        ApiResponse<Map<String, Long>> response =
                authClient.provision(new ProvisionRequest(email, saved.getId()));

        Long userId = (response == null || response.getData() == null)
                ? null : response.getData().get("userId");
        if (userId == null) {
            throw new IllegalStateException("Auth service did not return a user id for " + email);
        }

        // Managed entity: the change is written on commit, no second save() needed
        saved.setUserId(userId);
        clearEmployeePages();

        return toResponse(saved);
    }


    @Override
    @Transactional
    public PageResponse<EmployeeResponseDto> getAll(int page, int size, Authentication authentication) {
        int safePage = Math.max(page, 0);                  // no negative pages
        int safeSize = Math.min(Math.max(size, 1), 100);   // between 1 and 100

        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by("firstName").ascending());

        // A manager only sees their own team. This must stay above the cache:
        // the cached pages hold the whole company, for HR and ADMIN only.
        if (!isHrOrAdmin(authentication)) {
            Page<Employee> team = employeeRepository.findByManagerEmail(authentication.getName().toLowerCase(), pageable);
            return new PageResponse<>(team.map(this::toResponse));
        }

        String data = redisTemplate.opsForValue().get("employees:" + safePage + ":" + safeSize);
        if (!StringUtil.isNullOrEmpty(data)){
            PageResponse<EmployeeResponseDto> response = gson.fromJson(data, PageResponse.class);
            return response;
        }

        Page<Employee> employees = employeeRepository.findAll(pageable);

        PageResponse<EmployeeResponseDto> response = new PageResponse<>(employees.map(this::toResponse));

        redisTemplate.opsForValue().set("employees:" + safePage + ":" + safeSize, gson.toJson(response), Duration.ofMinutes(5));

        return response;
    }

    @Override
    @Transactional
    public EmployeeResponseDto getById(Long id, Authentication authentication) {


        Employee employee = employeeRepository.findById(id).orElseThrow(
                () -> new ResourceNotFoundException("Employee not found with id " + id)
        );
        checkCanView(employee, authentication);

        return toResponseWithSkills(employee);
    }

    @Override
    @Transactional(readOnly = true)
    public EmployeeResponseDto getMe(String email) {

        Employee employee = employeeRepository.findByEmail(email).orElseThrow(
                () -> new ResourceNotFoundException("No employee profile found for " + email)
        );

        return toResponseWithSkills(employee);
    }

    @Override
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_UPDATED, entityId = "#id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode})")
    public EmployeeResponseDto update(Long id, EmployeeRequestDto requestDto) {

        Employee employee = employeeRepository.findById(id).orElseThrow(
                () -> new ResourceNotFoundException(
                        "Employee not found with id " + id
                ));

        String email = requestDto.getEmail().trim().toLowerCase();

        if (!employee.getEmail().equals(email)
                && employeeRepository.existsByEmail(email)) {

            throw new DuplicateResourceException(
                    "Employee with email " + email + " already exists"
            );
        }

        Department department = departmentRepository.findById(requestDto.getDepartmentId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Department not found with id " + requestDto.getDepartmentId()
                ));

        Employee manager = null;

        if (requestDto.getManagerId() != null) {
            manager = employeeRepository.findById(requestDto.getManagerId())
                    .orElseThrow(
                            () -> new ResourceNotFoundException("Manager not found with id " + requestDto.getManagerId())
                    );
        }
        employee.setFirstName(requestDto.getFirstName().trim());
        employee.setLastName(requestDto.getLastName().trim());
        employee.setEmail(email);
        employee.setPhone(requestDto.getPhone());
        employee.setDesignation(requestDto.getDesignation());
        employee.setJoiningDate(requestDto.getJoiningDate());
        employee.setEmploymentType(requestDto.getEmploymentType());
        employee.setDepartment(department);
        employee.setManager(manager);

        Employee save = employeeRepository.save(employee);

        clearEmployeePages();
        return toResponse(save);
    }

    @Override
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_APPROVED, entityId = "#id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode})")
    public EmployeeResponseDto approveEmployee(Long id) {

        Employee employee = employeeRepository.findById(id).orElseThrow(
                () -> new ResourceNotFoundException(
                        "Employee not present with id " + id
                ));

        if (employee.getStatus() != EmployeeStatus.ONBOARDING) {
            throw new IllegalStateException(
                    "Employee cannot be approved from status " + employee.getStatus()
            );
        }
        employee.setStatus(EmployeeStatus.ACTIVE);

        Employee save = employeeRepository.save(employee);

        eventPublisher.publishEvent(new NotificationEvent(
                save.getEmail(),
                NotificationType.EMPLOYEE_APPROVED,
                "Your onboarding is complete and your profile is now active."
        ));

        clearEmployeePages();
        return toResponse(save);
    }

    @Override
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_OFFBOARDED, entityId = "#id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode})")
    public EmployeeResponseDto offboardingEmployee(Long id) {

        Employee employee = employeeRepository.findById(id)
                .orElseThrow(
                        () -> new ResourceNotFoundException(
                                "Employee not present with id " + id
                        ));

        if (employee.getStatus() != EmployeeStatus.ACTIVE) {
            throw new IllegalStateException(
                    "Employee can not be offboarded from status " + employee.getStatus()
            );
        }

        employee.setStatus(EmployeeStatus.NOTICE_PERIOD);
        Employee save = employeeRepository.save(employee);

        clearEmployeePages();
        return toResponse(save);
    }

    @Override
    @CacheEvict(value = {"dashboard", "attrition", "skillGaps"}, allEntries = true)
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_EXITED, entityId = "#id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode}), reason: #{#reason}")
    public EmployeeResponseDto exitEmployee(Long id, String reason) {

        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Exit reason is required");
        }

        Employee employee = employeeRepository.findById(id)
                .orElseThrow(
                        () -> new ResourceNotFoundException("Employee not present with id " + id)
                );

        if (employee.getStatus() != EmployeeStatus.NOTICE_PERIOD) {
            throw new IllegalStateException(
                    "Employee can not be exited from status " + employee.getStatus()
            );
        }
        employee.setStatus(EmployeeStatus.EXITED);
        employee.setExitReason(reason.trim());
        employee.setExitDate(LocalDate.now(ZoneId.of("Asia/Kolkata")));

        // saveAndFlush: fail on DB constraints BEFORE disabling the login
        Employee save = employeeRepository.saveAndFlush(employee);

        // If this throws, the exit rolls back: nobody is EXITED while still able to log in
        if (save.getUserId() != null) {
            authClient.updateUserStatus(save.getUserId(), new UserStatusRequest("DISABLED"));
        } else {
            log.warn("Employee {} exited without a linked login account, nothing to disable", save.getId());
        }

        clearEmployeePages();
        return toResponse(save);
    }

    @Override
    @CacheEvict(value = {"skillGaps", "dashboard"}, allEntries = true)
    @Transactional
    @Audited(action = AuditAction.EMPLOYEE_UPDATED, entityId = "#id",
            details = "#{#result.firstName} #{#result.lastName} (#{#result.employeeCode}), skills: #{#result.skills}")
    public EmployeeResponseDto updateSkills(Long id, SkillsRequestDto request) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(
                        () -> new ResourceNotFoundException("Employee not found with employeeId " + id)
                );
        Set<String> word = request.getSkills()
                .stream()
                .filter(s ->  s != null && !s.isBlank())
                .map(String::trim)
                .collect(Collectors.toSet());

        employee.getSkills().clear();
        employee.getSkills().addAll(word);

        return toResponseWithSkills(employeeRepository.save(employee));
    }



    private Employee buildEmployee(EmployeeRequestDto requestDto, String email,
                                   Department department, Employee manager) {
        Employee employee = new Employee();
        employee.setFirstName(requestDto.getFirstName().trim());
        employee.setLastName(requestDto.getLastName().trim());
        employee.setEmail(email);
        employee.setPhone(requestDto.getPhone());
        employee.setDesignation(requestDto.getDesignation());
        employee.setEmploymentType(requestDto.getEmploymentType());
        employee.setJoiningDate(requestDto.getJoiningDate());
        employee.setDepartment(department);
        employee.setManager(manager);
        employee.setStatus(EmployeeStatus.ONBOARDING);
        employee.setEmployeeCode("EMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase());
        return employee;
    }

    // The list pages are cached for 5 minutes. After a change we delete them, so HR sees the new data at once.
    // We wait for the commit: deleting earlier would let another request cache the old data again.
    private void clearEmployeePages() {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    Set<String> keys = redisTemplate.keys("employees:*");
                    if (keys != null && !keys.isEmpty()) {
                        redisTemplate.delete(keys);
                    }
                } catch (Exception e) {
                    // The change is already saved; the old pages disappear by themselves after 5 minutes
                    log.warn("Could not clear the employee list cache: {}", e.getMessage());
                }
            }
        });
    }

    private boolean isHrOrAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_HR") || a.getAuthority().equals("ROLE_ADMIN"));
    }

    // HR and ADMIN: everyone. A manager: their own team, and themselves.
    private void checkCanView(Employee employee, Authentication authentication) {
        String caller = authentication.getName();
        boolean isSelf = employee.getEmail().equalsIgnoreCase(caller);
        boolean isTheirManager = employee.getManager() != null
                && employee.getManager().getEmail().equalsIgnoreCase(caller);
        if (!isHrOrAdmin(authentication) && !isSelf && !isTheirManager) {
            throw new AccessDeniedException("You can only view your own team");
        }
    }

    // Skills are in a separate table, so reading them costs one extra query per employee.
    // That's fine for one person, but not for a page of 100, so getAll() uses toResponse().
    private EmployeeResponseDto toResponseWithSkills(Employee employee) {
        EmployeeResponseDto response = toResponse(employee);
        response.setSkills(employee.getSkills().stream().sorted().toList());
        return response;
    }

    private EmployeeResponseDto toResponse(Employee employee) {
        EmployeeResponseDto response = new EmployeeResponseDto();
        response.setId(employee.getId());
        response.setEmployeeCode(employee.getEmployeeCode());
        response.setUserId(employee.getUserId());
        response.setFirstName(employee.getFirstName());
        response.setLastName(employee.getLastName());
        response.setEmail(employee.getEmail());
        response.setPhone(employee.getPhone());
        response.setDesignation(employee.getDesignation());
        response.setEmploymentType(employee.getEmploymentType());
        response.setEmployeeStatus(employee.getStatus());
        response.setJoiningDate(employee.getJoiningDate());
        response.setExitDate(employee.getExitDate());

        if (employee.getDepartment() != null) {
            response.setDepartmentId(employee.getDepartment().getId());
            response.setDepartmentName(employee.getDepartment().getName());
        }

        if (employee.getManager() != null) {
            response.setManagerId(employee.getManager().getId());
            response.setManagerName(employee.getManager().getFirstName() + " " + employee.getManager().getLastName());
        }

        return response;
    }

}



