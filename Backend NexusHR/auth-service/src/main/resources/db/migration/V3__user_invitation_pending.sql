-- TRUE = account created by provisioning, the employee has not set a password yet
ALTER TABLE users
    ADD COLUMN invitation_pending BOOLEAN NOT NULL DEFAULT FALSE;

-- Keep only the newest reset token per user (ids are generated in increasing order)
DELETE FROM password_reset_token older
    USING password_reset_token newer
WHERE older.user_id = newer.user_id
  AND older.id < newer.id;

-- One active reset/invitation link per user
CREATE UNIQUE INDEX uk_password_reset_token_user_id ON password_reset_token (user_id);

-- users.email is already unique: uk_users_email (V1)
