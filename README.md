# RBAC Auth API

[![CI](https://github.com/maurolores92/rbac-auth-system-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/maurolores92/rbac-auth-system-backend/actions/workflows/ci.yml)

API de autenticación y control de acceso por roles para sistemas multi-equipo: sesiones renovables, permisos por acción, roles personalizados y auditoría.

La interfaz está en [rbac-auth-system-front](https://github.com/maurolores92/rbac-auth-system-front) (Next.js + React).

## Ponerla en marcha

Necesitás Node 24. No hace falta instalar PostgreSQL ni Docker: `npm run db:dev` levanta una base local.

```bash
git clone https://github.com/maurolores92/rbac-auth-system-backend.git
cd rbac-auth-system-backend
npm install
cp .env.example .env     # completá JWT_SECRET_KEY
npm run db:dev           # dejala abierta en una terminal
```

En otra terminal:

```bash
npm run db:migrate
npm run dev
```

La API queda en <http://localhost:5002/api> y la documentación interactiva en <http://localhost:5002/api/docs>.

Con Docker, con la base incluida: `docker compose up --build`.

## Qué resuelve

- **Sesiones que se pueden cerrar.** Un token de acceso de 15 minutos y uno de renovación de un solo uso, en una cookie que JavaScript no puede leer. Si alguien reutiliza un token ya cambiado, la sesión se cierra.
- **Permisos por acción**, exigidos en la API y no solo ocultos en la interfaz. Un cambio de rol tiene efecto en el pedido siguiente.
- **Sin escalada de privilegios.** Nadie puede otorgar permisos que no tiene, cambiar su propio rol ni tocar la cuenta de alguien con más acceso.
- **Equipos aislados.** Quien se registra crea un equipo, con sus usuarios y roles. Un recurso ajeno responde 404, sin revelar que existe.
- **Auditoría** de ingresos, usuarios, roles y sesiones, que se conserva aunque se elimine a la persona.
- **Superadmin** que ve todos los equipos y puede suspenderlos. Ese rol se otorga solo desde el servidor.

## Tecnologías

NestJS 12 · TypeScript · PostgreSQL · Sequelize · JWT · Zod · Swagger · Vitest

## Cómo está organizada

```
src/
├── common/      Validaciones, paginado y filtros compartidos
├── config/      Variables de entorno validadas al arrancar
├── database/    Conexión y migraciones SQL
├── modules/     Un módulo por función: auth, users, roles, audit…
└── scripts/     Tareas de consola
```

Algunas decisiones:

- **Todo endpoint pide sesión**, salvo los marcados con `@Public()`. Olvidarse un decorador deja el endpoint cerrado, no abierto ([`access.guard.ts`](src/modules/auth/access.guard.ts)).
- **Un único catálogo de permisos** ([`access.catalog.ts`](src/modules/access/access.catalog.ts)) define los tipos, lo que exige cada endpoint y lo que se puede guardar en un rol.
- **La renovación es atómica**: la condición viaja en el `UPDATE`, así que de dos pedidos simultáneos solo uno cambia el token. Un margen de 20 segundos evita cerrar la sesión de quien tiene dos pestañas abiertas ([`sessions.service.ts`](src/modules/auth/sessions.service.ts)).
- **De los tokens se guarda solo el hash.** Una copia de la base no alcanza para entrar.
- **La sesión se verifica contra la base en cada pedido.** Cuesta una consulta, pero desactivar una cuenta la deja afuera en el momento.
- **Migraciones en SQL**, con un ejecutor propio de pocas líneas ([`migrator.ts`](src/database/migrator.ts)). La primera adopta bases creadas antes de que existieran.
- **Las pruebas usan un PostgreSQL real y descartable**, sin simular la base.

## Variables de entorno

| Variable           | Descripción                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `DATABASE_*`       | Conexión a PostgreSQL: `HOST`, `PORT`, `USER`, `PASSWORD` y `NAME`                          |
| `JWT_SECRET_KEY`   | Clave para firmar los tokens de acceso, de 32 caracteres o más                              |
| `CORS_ORIGINS`     | Sitios que pueden usar la API, separados por coma. Obligatoria en producción                |
| `COOKIE_SAME_SITE` | `lax` por defecto; `none` si la interfaz y la API están en dominios distintos (exige HTTPS) |
| `TRUST_PROXY`      | Cantidad de proxies delante de la API, para registrar y limitar por IP real                 |

## Comandos

| Comando                            | Qué hace                                                         |
| ---------------------------------- | ---------------------------------------------------------------- |
| `npm run dev`                      | Servidor con recarga automática                                  |
| `npm run db:dev`                   | PostgreSQL local, con datos en `.data/`                          |
| `npm run db:migrate`               | Aplica las migraciones pendientes                                |
| `npm run user:password -- email`   | Asigna una contraseña al azar a una cuenta y cierra sus sesiones |
| `npm run user:superadmin -- email` | Da acceso a todos los equipos                                    |
| `npm test`                         | Pruebas de integración                                           |
| `npm run lint` · `typecheck`       | Análisis estático                                                |

## Autor

Desarrollado por [Mauricio Lores](https://github.com/maurolores92).
