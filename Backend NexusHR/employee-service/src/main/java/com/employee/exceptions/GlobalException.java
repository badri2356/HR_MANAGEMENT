package com.employee.exceptions;


import com.employee.dtos.response.ErrorResponse;
import feign.FeignException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;

@RestControllerAdvice
public class GlobalException {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @ExceptionHandler(UserAlreadyExistsException.class)
    public ResponseEntity<?> exceptionHandler(UserAlreadyExistsException exception) {
        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), exception.getMessage(), Instant.now()));
    }

    @ExceptionHandler(AccountInactiveException.class)
    public ResponseEntity<?> exceptionHandler(AccountInactiveException exception) {
        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(new ErrorResponse(HttpStatus.FORBIDDEN.value(), exception.getMessage(), Instant.now()));
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<?> exceptionHandler(ResourceNotFoundException exception) {
        return ResponseEntity
                .status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(HttpStatus.NOT_FOUND.value(), exception.getMessage(), Instant.now()));
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ResponseEntity<?> handleDuplicate(DuplicateResourceException exception) {
        HttpStatus status = HttpStatus.CONFLICT;
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(status.value(), exception.getMessage(), Instant.now()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<?> handleIllegalState(IllegalStateException exception) {
        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(new ErrorResponse(HttpStatus.CONFLICT.value(), exception.getMessage(), Instant.now()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<?> handleAccessDenied(AccessDeniedException exception, HttpServletRequest request) {

        String action = switch (request.getMethod()) {
            case "POST" -> "create";
            case "PUT", "PATCH" -> "update";
            case "DELETE" -> "delete";
            default -> "view";
        };

        String message = "You are not allowed to " + action + " this resource";

        return ResponseEntity
                .status(HttpStatus.FORBIDDEN)
                .body(new ErrorResponse(HttpStatus.FORBIDDEN.value(), message, Instant.now()));
    }

    @ExceptionHandler(InvalidFileException.class)
    public ResponseEntity<?> handleInvalidFileException(InvalidFileException ex) {
        int status = HttpStatus.BAD_REQUEST.value();

        return ResponseEntity
                .status(status)
                .body(new ErrorResponse(status, ex.getMessage(), Instant.now()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleIllegalArgumentException(
            IllegalArgumentException ex) {
        int status = HttpStatus.BAD_REQUEST.value();

        return ResponseEntity
                .status(status)
                .body(new ErrorResponse(status, ex.getMessage(), Instant.now()));
    }

    // Errors from other services (e.g. auth-service during employee create)
    @ExceptionHandler(FeignException.class)
    public ResponseEntity<?> handleFeign(FeignException ex) {
        int status;
        String message;
        if (ex.status() >= 400 && ex.status() < 500) {
            status = ex.status();                       // e.g. 400/409 from auth-service: pass through
            message = "Auth service rejected the request" + authMessage(ex);
        } else if (ex.status() < 0) {
            status = HttpStatus.SERVICE_UNAVAILABLE.value(); // auth-service unreachable
            message = "Auth service is unavailable, please try again";
        } else {
            status = HttpStatus.BAD_GATEWAY.value();
            message = "Auth service failed, please try again";
        }
        return ResponseEntity
                .status(status)
                .body(new ErrorResponse(status, message, Instant.now()));
    }

    // Only the "message" of auth-service's JSON error, or nothing if there isn't one
    private String authMessage(FeignException ex) {
        try {
            String message = JSON.readTree(ex.contentUTF8()).path("message").asString("");
            return message.isBlank() ? "" : ": " + message;
        } catch (JacksonException e) {
            return "";
        }
    }
}
