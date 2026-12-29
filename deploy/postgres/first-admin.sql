-- Creates the first ADMIN account in an empty database. It has no password:
-- set one with a reset link (steps: NexusHR-React/README.md). Does nothing if an admin already exists.
--
-- docker compose exec postgres sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v email=you@example.com -f /scripts/first-admin.sql'

WITH new_user AS (
    INSERT INTO public.users (email, status, failed_attempts, invitation_pending, created_at, updated_at, created_by, version)
    SELECT lower(trim(:'email')), 'ACTIVE', 0, TRUE, NOW(), NOW(), 'first-admin.sql', 0
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE r.name = 'ADMIN'
    )
    RETURNING id
)
INSERT INTO public.user_roles (user_id, role_id)
SELECT new_user.id, r.id
FROM new_user
JOIN public.roles r ON r.name = 'ADMIN';
