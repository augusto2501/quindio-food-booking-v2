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

## Capturas

![Portada: buscador por municipio sobre el valle, con una reserva confirmada de ejemplo](docs/capturas/inicio.jpg)

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/inicio-experiencias.jpg" alt="Experiencias de la semana en la portada"><br><sub><b>Experiencias de la semana.</b> La foto de la finca se abre al hacer scroll.</sub></td>
    <td width="50%"><img src="docs/capturas/restaurantes.jpg" alt="Listado de restaurantes con filtros y rango de precio"><br><sub><b>Restaurantes.</b> Filtros por municipio y cocina, calificación y precio por persona.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/ficha-reserva.jpg" alt="Ficha del restaurante con la carta y el panel de reserva"><br><sub><b>Reserva.</b> Solo aparecen las horas con mesa libre; la carta muestra fotos y precios en pesos.</sub></td>
    <td><img src="docs/capturas/resenas.jpg" alt="Reseñas verificadas con respuesta del restaurante"><br><sub><b>Reseñas verificadas.</b> Solo opina quien llegó con reserva; el restaurante responde en público.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/experiencias.jpg" alt="Catálogo de experiencias con cupos"><br><sub><b>Experiencias.</b> Catas, clases y cenas con cupos limitados.</sub></td>
    <td><img src="docs/capturas/mis-reservas.jpg" alt="Mis reservas del cliente"><br><sub><b>Mis reservas.</b> Código de reserva, estado y cancelación.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/capturas/panel-estadisticas.jpg" alt="Panel del restaurante con estadísticas"><br><sub><b>Panel del restaurante.</b> Reservas por día, horas de llegada, días de la semana e inasistencia.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/capturas/movil-inicio.jpg" alt="Portada en el celular" width="260">
  &nbsp;&nbsp;
  <img src="docs/capturas/movil-carta.jpg" alt="Carta del restaurante en el celular" width="260">
</p>

<sub>Capturas tomadas de la aplicación corriendo en Docker con los datos de demostración.</sub>

## Qué hace

- **Clientes**: buscan restaurantes por municipio y cocina, ven horarios con mesa realmente libre, reservan con confirmación inmediata y cancelan hasta 2 horas antes.
- **Restaurantes**: crean su perfil con foto de portada, publican su **carta** (entradas, platos fuertes, postres y bebidas, con foto y precio en pesos), definen horario y mesas, publican, ven la agenda del día y marcan quién llegó.
- **Precios claros**: cada restaurante muestra su rango por persona (de `$` = menos de $25.000 a `$$$$` = más de $90.000) y cada plato su precio en COP.
- **Reseñas verificadas**: solo opina quien fue con reserva y el restaurante marcó como "llegó" (una reseña por visita, hasta 30 días después). Promedio y distribución por estrellas; el restaurante responde en público. Listado ordenable por "Mejor calificados".
- **Experiencias y eventos**: catas de café, cenas maridadas, clases de cocina, música en vivo y recorridos por finca con **cupos limitados**. El cliente reserva sus cupos (hasta 6), el total se calcula en el servidor y puede cancelar hasta 24 horas antes; si el restaurante cancela, avisa por correo a cada inscrito.
- **Estadísticas del restaurante**: reservas por día, horas de llegada, días de la semana, personas esperadas e inasistencia, en rangos de 7, 30 y 90 días (hora de Colombia), con tabla accesible de los mismos datos.
- **Correos**: bienvenida, confirmación y cancelación de reservas y de experiencias.

## Arranque rápido (Docker)

Requisitos: Docker con Compose, `openssl`.

```bash
./scripts/generate-env.sh        # crea .env y secrets/ (contraseñas y llaves Ed25519 aleatorias)
docker compose up -d --build     # postgres → migraciones → api → web
```

- Web: http://localhost:8080
- Correos (Mailpit): http://localhost:8026
- Administrador inicial: `ADMIN_EMAIL` de `.env`, contraseña en `secrets/admin_password`.

### Datos de demostración

Diez restaurantes inventados pero verosímiles (Filandia, Salento, Circasia, Quimbaya, Armenia, Calarcá y Montenegro), con carta, horario, mesas y fotos reales con licencia libre. Además: unas 770 reservas cerradas de los últimos dos meses (para las estadísticas), unas 340 reseñas verificadas con respuestas de los dueños y 7 experiencias próximas con cupos ya tomados. El historial se crea con los mismos casos de uso de la API, "viajando" el reloj al pasado, así cumple todas las reglas del dominio:

```bash
docker compose --profile demo run --rm seed-demo   # idempotente: se puede repetir
```

- Usuarios `<nombre>@demo.quindiofoodbooking.co` (clientes: `cliente@…`, `valentina.mejia@…` y otros 7; dueños: `gloria.restrepo@…`, `andres.giraldo@…`, `mariana.ocampo@…`, `juanpablo.arango@…`, `luisa.quintero@…`).
- Contraseña común en `secrets/demo_password` (la crea `generate-env.sh`).
- Fotos: Wikimedia Commons (CC0, CC BY y CC BY-SA), servidas desde el propio sitio; autor y licencia en `/creditos-fotos`.

Prueba de punta a punta (60 verificaciones: CSP, JWT, roles, carrera por la misma mesa, reseñas sin visita, sobreventa de cupos, estadísticas, rotación de sesión…):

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
