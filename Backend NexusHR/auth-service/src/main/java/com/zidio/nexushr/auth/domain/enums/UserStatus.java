package com.zidio.nexushr.auth.domain.enums;

public enum UserStatus {
    ACTIVE,
    LOCKED,
    DISABLED   // must match ck_users_status in V1__initial_schema.sql
}
