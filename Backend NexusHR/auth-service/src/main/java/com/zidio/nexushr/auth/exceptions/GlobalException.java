package com.zidio.nexushr.auth.exceptions;

import com.zidio.nexushr.auth.dto.response.ApiResponse;
import com.zidio.nexushr.auth.dto.response.ErrorResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalException {

    @ExceptionHandler(UserAlreadyExistsException.class)
    public ResponseEntity<?> exceptionHandler(UserAlreadyExistsException exception) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(400, exception.getMessage(), java.time.Instant.now()));
    }

    // Wrong email or password, or an invalid refresh token
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<?> exceptionHandler(BadCredentialsException exception) {
        return ResponseEntity
                .status(HttpStatus.UNAUTHORIZED)
                .body(new ErrorResponse(401, exception.getMessage(), java.time.Instant.now()));
    }

    @ExceptionHandler(AccountInactiveException.class)
    public ResponseEntity<?> exceptionHandler(AccountInactiveException exception) {
        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(new ErrorResponse(403, exception.getMessage(), java.time.Instant.now()));
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<?> exceptionHandler(ResourceNotFoundException exception) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(404, exception.getMessage(), java.time.Instant.now()));
    }

    // Refused by a rule (e.g. HR changing an ADMIN's status, or your own), or an invalid reset link
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> exceptionHandler(IllegalArgumentException exception) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(400, exception.getMessage(), java.time.Instant.now()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<?> exceptionHandler(IllegalStateException exception) {
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(409, exception.getMessage(), java.time.Instant.now()));
    }

    // DB constraint (e.g. unique email or employee id). The raw SQL error is not exposed to the client.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> exceptionHandler(DataIntegrityViolationException exception) {
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(409,
                        "The request conflicts with existing data (for example, the email or employee is already in use)",
                        java.time.Instant.now()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(e -> errors.put(e.getField(), e.getDefaultMessage()));

        return ResponseEntity.badRequest()
                .body(new ApiResponse<>(Boolean.TRUE, errors, "Validation failed"));
    }

}
