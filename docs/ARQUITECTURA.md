# Arquitectura

## Visión general

```text
Navegador ──HTTPS──▶ nginx (web) ──/api──▶ API NestJS ──▶ PostgreSQL
                     │  Angular estático         │
                     │  CSP con nonce            └──SMTP──▶ Mailpit / servidor de correo
```

Web y API comparten **un solo origen** (nginx hace de proxy de `/api`). Así no hace falta CORS y la cookie de sesión puede ser `SameSite=Strict`.

## Monolito modular

Un solo despliegue, seis módulos con límites estrictos. Se pueden extraer como servicios más adelante sin rehacer el dominio ([ADR-0001](adr/0001-monolito-modular.md)).

| Módulo | Responsabilidad | Esquema en PostgreSQL |
|---|---|---|
| `identity` | Registro, ingreso, roles, sesiones y JWT | `identity` |
| `restaurants` | Perfil, horario, mesas, publicación, catálogo público | `restaurants` |
| `reservations` | Disponibilidad, reservas, cancelación, agenda y estadísticas del restaurante | `reservations` |
| `reviews` | Reseñas verificadas de visitas cumplidas y respuestas del restaurante | `reviews` |
| `experiences` | Experiencias con cupos limitados, inscripciones y cancelaciones | `experiences` |
| `notifications` | Correos transaccionales con reintentos e idempotencia | `notifications` |

### Reglas de los límites (verificadas por `apps/api/test/architecture.spec.ts`)

1. Un módulo solo importa el `index.ts` (API pública) de otro módulo; nunca sus archivos internos.
2. El dominio no depende de infraestructura, presentación, Drizzle, pg, Express ni jose.
3. El núcleo compartido (`src/shared`) no depende de ningún módulo de negocio.
4. Cada módulo tiene su propio esquema de base de datos y **no hay llaves foráneas entre esquemas**. Los datos de otro módulo se piden por su fachada.

### Comunicación entre módulos

- **Consultas síncronas por fachada**: `reservations` pregunta a `RestaurantsFacade` el perfil de reserva y a `IdentityFacade` el contacto del cliente. Los adaptadores `RestaurantDirectory` y `CustomerDirectory` (capa anticorrupción) traducen esos datos al lenguaje de reservas.
- **Reseñas**: `reviews` consulta la visita a `ReservationsFacade.findVisit` (estado, dueño, fecha) y el restaurante a `RestaurantsFacade`. Al publicar una reseña, en la **misma transacción**, pide a `RestaurantsFacade.adjustRating` sumar la calificación a la proyección `rating_sum` / `rating_count` del restaurante, con un incremento atómico en SQL (dos reseñas simultáneas no se pisan). El listado y el orden "Mejor calificados" leen esa proyección sin recalcular.
- **Experiencias**: `experiences` usa `RestaurantsFacade` para saber quién administra el restaurante y si está publicado; los cupos se toman con un `UPDATE … WHERE seats_taken + n <= capacity` atómico, así nunca se sobrevende.
- **Eventos de dominio asíncronos**: `identity.user-registered`, `reservations.confirmed`, `reservations.cancelled`, `experiences.booked` y `experiences.booking-cancelled` se publican **después del commit** (si la transacción falla, no sale ningún correo). `notifications` los escucha.

## Capas dentro de cada módulo

```text
presentation/    controladores HTTP: validación de entrada (Zod), roles, códigos HTTP
application/     casos de uso: orquestan dominio, transacción y eventos
domain/          agregados inmutables, reglas, puertos (interfaces), errores, eventos
infrastructure/  adaptadores: repositorios Drizzle, argon2, jose, SMTP
```

La dependencia apunta hacia adentro (arquitectura hexagonal): el dominio define **puertos** como clases abstractas que Nest usa como tokens de inyección, y la infraestructura los implementa.

## Patrones de diseño usados

| Patrón | Dónde | Para qué |
|---|---|---|
| Agregado inmutable | `User`, `Restaurant`, `Reservation` | Cada cambio devuelve un objeto nuevo y valida sus invariantes |
| Máquina de estados | `Reservation` (CONFIRMED → CANCELLED / COMPLETED / NO_SHOW) | Transiciones válidas explícitas |
| Repositorio | `*Repository` + `Drizzle*Repository` | El dominio no conoce SQL |
| Unidad de trabajo | `UnitOfWork` sobre `AsyncLocalStorage` | Transacciones sin pasar el cliente por todas partes, con ganchos `afterCommit` |
| Estrategia | `TableAssignmentStrategy` → `BestFitTableStrategy` | Política de asignación de mesa intercambiable |
| Fachada | `IdentityFacade`, `RestaurantsFacade` | API pública mínima de cada módulo |
| Capa anticorrupción | `RestaurantDirectory`, `CustomerDirectory` | Reservas no depende del modelo de otros módulos |
| Observador | Eventos de dominio + `@OnEvent` | Notificaciones desacopladas |
| Concurrencia optimista | Columna `version` en `restaurants` | Dos ediciones simultáneas no se pisan |
| Método plantilla | `RestaurantManagementService.change()` | Cargar → autorizar → modificar → guardar, igual en todas las operaciones |
| Contrato compartido | `@qfb/contracts` | API y web validan con los mismos esquemas Zod |

## Flujo de una reserva

1. La web pide `GET /api/restaurants/:id/availability?date&partySize`.
2. `ReservationsService` obtiene el perfil por la fachada, las ocupaciones del día y calcula las franjas (cada 30 min, mínimo 1 h de anticipación, máximo 60 días, la reserva completa debe caber antes del cierre).
3. `POST /api/reservations` repite el cálculo en el servidor (nunca confía en el cliente), valida las reglas del cliente (máximo 3 reservas activas, sin reservas que se crucen) y escoge mesa con la estrategia de mejor ajuste.
4. El `INSERT` corre en una transacción. Si otra persona tomó la mesa en el mismo instante, **la restricción `EXCLUDE` de PostgreSQL** lo rechaza y el servicio prueba la siguiente mesa; si no queda ninguna, responde 409.
5. Tras el commit se publica `reservations.confirmed` y se envía el correo.

## Errores

Todas las respuestas de error siguen **RFC 9457** (`application/problem+json`) con un `code` estable:

| Tipo de error de dominio | HTTP |
|---|---|
| Validación | 400 |
| Sin sesión | 401 |
| Sin permiso (por rol) | 403 |
| No encontrado (o no es tuyo) | 404 |
| Conflicto (correo repetido, mesa tomada) | 409 |
| Regla de negocio incumplida | 422 |
| Demasiadas solicitudes | 429 |

Los errores 500 nunca exponen detalles; el detalle completo va al log con el `requestId`.

## Frontend

- Componentes standalone, `OnPush`, detección de cambios sin zone.js y estado con **signals**.
- Rutas en español con carga diferida: `/restaurantes`, `/restaurantes/:slug`, `/mis-reservas`, `/panel`, `/ingresar`, `/registro`, `/privacidad`.
- Filtros del directorio en la URL (compartibles).
- Validación con los mismos esquemas Zod de la API.
- Diseño "editorial cafetero": Fraunces + Manrope, paleta de papel, verde cafetal, terracota y dorado, portadas SVG generadas por tipo de cocina.
- Paquete inicial: 85 kB comprimido (los catálogos sin Zod van separados para no cargar el validador al inicio).
