-- user_role.sports_id is only for Coach. Student sport is on enrollment.
UPDATE user_role ur
SET sports_id = NULL,
    modified_on = NOW()
FROM role r
WHERE ur.role_id = r.role_id
  AND r.role_name = 'Student'
  AND ur.sports_id IS NOT NULL
  AND ur.is_deleted = 0;
