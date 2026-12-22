ALTER TABLE roles ADD COLUMN permissions TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Solo se guarda el hash: quien lea la base no puede usar los tokens.
  token_hash TEXT NOT NULL,
  previous_token_hash TEXT,
  rotated_at TIMESTAMPTZ NOT NULL,
  remember BOOLEAN NOT NULL,
  ip TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  tenant_id INTEGER NOT NULL,
  -- El nombre se copia: el registro se tiene que entender aunque se elimine a la persona.
  actor_id INTEGER REFERENCES users (id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  details JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX audit_logs_tenant_id_idx ON audit_logs (tenant_id, id DESC);

-- Texto sin acentos y en minúsculas. No depende de la configuración regional de la base,
-- que en algunas instalaciones no reconoce que "Ñ" y "ñ" son la misma letra.
CREATE FUNCTION search_text(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN lower(regexp_replace(normalize(value, NFD), E'[\u0300-\u036F]', '', 'g'));
