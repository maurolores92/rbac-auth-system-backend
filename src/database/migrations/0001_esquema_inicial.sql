-- Esquema de partida. Usa IF NOT EXISTS para adoptar sin cambios las bases creadas antes de tener migraciones.

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  slug VARCHAR(255),
  color VARCHAR(255),
  user_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  last_name VARCHAR(255),
  email VARCHAR(255) CONSTRAINT users_email_key UNIQUE,
  phone VARCHAR(255),
  password VARCHAR(255),
  is_admin BOOLEAN DEFAULT FALSE,
  role_id INTEGER REFERENCES roles (id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_by_admin_id INTEGER,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
