package com.employee.repositories;

import com.employee.domain.entity.Goal;
import com.employee.domain.enums.GoalStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface GoalRepository extends JpaRepository<Goal, Long> {

    //find all goals of one employee with ascending order
    List<Goal> findByEmployeeIdOrderByDueDateAsc(Long employeeId);

    // All goals of a team
    List<Goal> findByEmployeeIdIn(Collection<Long> employeeIds);

    // For the reminders: goals due on one of these days that are not finished. Loads the employee in the same query
    @EntityGraph(attributePaths = "employee")
    List<Goal> findByDueDateInAndStatusNot(Collection<LocalDate> dueDates, GoalStatus status);
}
