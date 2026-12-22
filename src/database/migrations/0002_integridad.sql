-- El `sync({ alter: true })` anterior agregaba una restricción UNIQUE idéntica en cada arranque
-- (users_email_key1, users_email_key2…). Se deja solo la original.
DO $$
DECLARE duplicated RECORD;
BEGIN
  FOR duplicated IN
    SELECT conname FROM pg_constraint
    WHERE contype = 'u' AND conrelid = 'users'::regclass AND conname ~ '^users_email_key[0-9]+$'
  LOOP
    EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', duplicated.conname);
  END LOOP;
END $$;

-- La API anterior permitía crear roles repetidos. El más antiguo conserva su identificador.
UPDATE roles SET slug = roles.slug || '-' || roles.id
FROM (
  SELECT id, row_number() OVER (PARTITION BY coalesce(user_id, 0), slug ORDER BY id) AS copy FROM roles
) AS numbered
WHERE roles.id = numbered.id AND numbered.copy > 1;
CREATE UNIQUE INDEX roles_team_slug_key ON roles (coalesce(user_id, 0), slug);

-- Un equipo se lleva sus roles al eliminarse. Se rehace la clave porque su regla dependía de la versión.
DO $$
DECLARE existing RECORD;
BEGIN
  FOR existing IN
    SELECT con.conname FROM pg_constraint con
    JOIN pg_attribute att ON att.attrelid = con.conrelid AND con.conkey = ARRAY[att.attnum]
    WHERE con.contype = 'f' AND con.conrelid = 'roles'::regclass AND att.attname = 'user_id'
  LOOP
    EXECUTE format('ALTER TABLE roles DROP CONSTRAINT %I', existing.conname);
  END LOOP;
END $$;
DELETE FROM roles WHERE user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users WHERE users.id = roles.user_id);
ALTER TABLE roles
  ADD CONSTRAINT roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX users_created_by_admin_id_idx ON users (created_by_admin_id);
CREATE INDEX users_role_id_idx ON users (role_id);

-- La API anterior permitía asignarse el rol superadmin. Se retira a todas las cuentas:
-- desde ahora se otorga en el servidor con `npm run user:superadmin`.
UPDATE users SET is_admin = FALSE WHERE is_admin IS NULL;
UPDATE users SET role_id = (
  SELECT id FROM roles WHERE user_id IS NULL AND slug = CASE WHEN users.is_admin THEN 'admin' ELSE 'usuario' END
)
WHERE role_id IN (SELECT id FROM roles WHERE user_id IS NULL AND slug = 'superadmin');
