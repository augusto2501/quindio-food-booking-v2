# Quindío Food Booking v2

Reservas de mesa en restaurantes de los 12 municipios del Quindío. Es la nueva versión del proyecto formativo del SENA [`quindio_food_booking`](https://github.com/augusto2501/quindio_food_booking) (Angular 12, solo maqueta), rehecho como **monolito modular** con buenas prácticas, seguridad y calidad de datos según **ISO/IEC 25012**.

| Capa | Tecnología |
|---|---|
| Web | Angular 22 (standalone, zoneless, signals) + Tailwind CSS v4 |
| API | NestJS 12 (ESM) · Drizzle ORM · Zod 4 |
| Datos | PostgreSQL 17 |
| Correo | `@nestjs/mail` (Mailpit en local) |
| Infraestructura | Docker Compose · nginx |
| Pruebas | Vitest (API y web) · prueba de humo de punta a punta |

## Qué hace

- **Clientes**: buscan restaurantes por municipio y cocina, ven horarios con mesa realmente libre, reservan con confirmación inmediata y cancelan hasta 2 horas antes.
- **Restaurantes**: crean su perfil, definen horario y mesas, publican, ven la agenda del día y marcan quién llegó.
- **Correos**: bienvenida, confirmación y cancelación.

## Arranque rápido (Docker)

Requisitos: Docker con Compose, `openssl`.

```bash
./scripts/generate-env.sh        # crea .env y secrets/ (contraseñas y llaves Ed25519 aleatorias)
docker compose up -d --build     # postgres → migraciones → api → web
```

- Web: http://localhost:8080
- Correos (Mailpit): http://localhost:8026
- Administrador inicial: `ADMIN_EMAIL` de `.env`, contraseña en `secrets/admin_password`.

Prueba de punta a punta (43 verificaciones: CSP, JWT, roles, carrera por la misma mesa, rotación de sesión…):

```bash
./scripts/smoke.sh
```

> Los límites anti-abuso son reales: tras correr la prueba varias veces seguidas verás `429`. Espera un par de minutos o reinicia la API.

## Desarrollo local

```bash
pnpm install
pnpm build:contracts
docker compose up -d postgres mailpit migrate
pnpm dev:api      # http://localhost:3000 (necesita las variables de .env exportadas)
pnpm dev:web      # http://localhost:4200, con proxy de /api hacia la API
```

| Comando | Qué hace |
|---|---|
| `pnpm test` | Pruebas unitarias de contratos, API (74) y web (16) |
| `pnpm typecheck` | TypeScript estricto en todo el monorepo |
| `pnpm lint` | oxlint |
| `pnpm --filter api db:generate` | Genera una migración a partir de los esquemas Drizzle |

## Estructura

```text
apps/
  api/                 NestJS: monolito modular
    src/modules/
      identity/        cuentas, sesiones, JWT
      restaurants/     perfil, horario, mesas, publicación
      reservations/    disponibilidad, reservas, agenda
      notifications/   correos
    src/shared/        núcleo: configuración, BD, errores, seguridad
    drizzle/           migraciones SQL
  web/                 Angular + Tailwind, servido por nginx
packages/contracts/    esquemas Zod y tipos compartidos por API y web
infra/postgres/        creación de roles de la base de datos
scripts/               generate-env.sh, smoke.sh
docs/                  arquitectura, seguridad, calidad de datos, ADR
```

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md): módulos, capas, patrones y flujo de una reserva.
- [Seguridad](docs/SEGURIDAD.md): JWT, sesiones, OWASP, cabeceras, base de datos.
- [Calidad de datos ISO/IEC 25012](docs/CALIDAD-DATOS-ISO25012.md): las 15 características y cómo se cumplen.
- [Decisiones de arquitectura (ADR)](docs/adr/).
