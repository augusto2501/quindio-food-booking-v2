# Calidad de datos según ISO/IEC 25012

ISO/IEC 25012 define 15 características de calidad de datos en dos grupos: **inherentes** (dependen del dato) y **dependientes del sistema** (dependen de cómo el sistema los guarda y entrega). Esta tabla muestra cómo las cumple Quindío Food Booking y dónde se verifica.

## Inherentes

| Característica | Cómo se cumple | Dónde |
|---|---|---|
| **Exactitud** (*accuracy*) | Normalización en la frontera: correos en minúscula y sin espacios, celulares colombianos a 10 dígitos (`+57 310…` → `310…`), textos de una línea sin saltos ni espacios dobles. Los municipios y tipos de cocina son catálogos cerrados | `packages/contracts` (`emailSchema`, `colombianMobileSchema`, `singleLine`, `MUNICIPALITIES`) |
| **Completitud** | Campos obligatorios como `NOT NULL`. Un restaurante no se puede publicar sin horario ni mesas activas, ni quedarse sin ellos mientras está publicado | Esquemas Drizzle; `Restaurant.publish()` y `assertStillPublishable` |
| **Consistencia** | La calificación de cada restaurante es una proyección (`rating_sum`, `rating_count`) que se actualiza en la misma transacción que la reseña con un incremento atómico, y una restricción `CHECK` la mantiene entre 1 y 5 de promedio. Los cupos de una experiencia nunca superan la capacidad (`CHECK seats_taken between 0 and capacity` + `UPDATE` condicional). Las mismas reglas en web, API y base de datos (esquemas Zod compartidos + restricciones `CHECK`). Restricción `EXCLUDE` contra reservas solapadas de una mesa. Etiquetas de mesa y nombres de platos únicos por restaurante sin importar mayúsculas. Correo único sin importar mayúsculas | `@qfb/contracts`; `reservations_no_overlap`; índices únicos sobre `lower()` |
| **Credibilidad** | Las reseñas son **verificadas**: solo las escribe quien tuvo una reserva cumplida, una por visita y dentro de 30 días; el nombre público es nombre + inicial. Los datos de una reserva (nombre del restaurante y de la mesa) se copian al reservar, así la reserva refleja lo que el cliente vio aunque luego cambien. Fuente única: cada dato tiene un solo módulo dueño | `reservations.restaurant_name`, `table_label`; un esquema por módulo |
| **Actualidad** (*currentness*) | La disponibilidad se calcula en cada consulta, nunca desde una caché. Concurrencia optimista (`version`) evita guardar sobre datos desactualizados | `ReservationsService.availability`; `DrizzleRestaurantRepository.update` |

## Inherentes y dependientes del sistema

| Característica | Cómo se cumple | Dónde |
|---|---|---|
| **Accesibilidad** | Web con HTML semántico, etiquetas asociadas a cada campo, errores anunciados (`role="alert"`, `aria-live`), navegación por teclado, enlace "Saltar al contenido", foco visible y respeto a `prefers-reduced-motion` | `apps/web` |
| **Conformidad** (*compliance*) | **Ley 1581 de 2012** (habeas data): consentimiento explícito obligatorio y registro de **versión y fecha** de la política aceptada. Fechas ISO 8601 con zona, errores RFC 9457, tokens RFC 9068 | `users.privacy_policy_version`, `privacy_accepted_at`; `/privacidad` |
| **Confidencialidad** | Contraseñas con Argon2id, refresh tokens solo como hash, mínimo privilegio en la base de datos, el restaurante solo ve nombre y celular de quien reservó en su local, redacción de datos sensibles en logs, TLS en producción | [SEGURIDAD.md](SEGURIDAD.md) |
| **Eficiencia** | Índices para las consultas reales (`restaurant_id, starts_at`, `customer_id, starts_at`), paginación obligatoria (máximo 50 por página), carga de mesas y horarios sin consultas N+1 | Esquemas Drizzle; `DrizzleRestaurantRepository.hydrate` |
| **Precisión** | Tipos ajustados: `timestamptz` para instantes, `time` para horarios, `smallint` con rango para tamaño de grupo y capacidad, códigos de reserva con formato verificado (`QFB-` + 6 caracteres sin ambiguos como O/0 o I/1). Precios de la carta en pesos enteros, entre $1.000 y $1.000.000 y múltiplos de $100 | `reservations_code_format`, `reservations_party_size`, `menu_items_price` |
| **Trazabilidad** | `created_at`/`updated_at` en todas las entidades; historial de solo inserción de cada cambio de estado de una reserva con quién, con qué rol, cuándo y por qué; registro de cada correo con intentos y error | `reservation_history`; `notifications.deliveries` |
| **Comprensibilidad** | Catálogos y mensajes en español, estados con nombres claros, códigos de error estables (`RESERVATION_SLOT_TAKEN`, `TABLE_LABEL_TAKEN`…), documentación de esquemas | `packages/contracts`; `docs/` |

## Dependientes del sistema

| Característica | Cómo se cumple | Dónde |
|---|---|---|
| **Disponibilidad** | Comprobaciones de salud (`/api/health/live` y `/ready`) usadas por Docker, reinicio automático de contenedores, cierre ordenado al recibir SIGTERM | `HealthController`; `docker-compose.yml` |
| **Portabilidad** | Todo en contenedores; PostgreSQL estándar; migraciones SQL versionadas; contratos independientes del framework (Zod / Standard Schema) | `docker-compose.yml`; `apps/api/drizzle/` |
| **Recuperabilidad** | Transacciones atómicas (unidad de trabajo): una reserva y su historial se guardan juntos o no se guarda nada. Los eventos se publican solo tras el commit. Correos con reintentos e idempotencia (nunca se envía dos veces). Volumen persistente de PostgreSQL | `UnitOfWork`; `NotificationDispatcher` |

## Restricciones en la base de datos

Las reglas no dependen solo del código: PostgreSQL las hace cumplir aunque alguien escriba directamente en la base.

| Tabla | Restricciones |
|---|---|
| `identity.users` | formato de correo y celular, largo del nombre, intentos fallidos ≥ 0, versión de sesión ≥ 1, correo único sin mayúsculas |
| `identity.refresh_tokens` | vencimiento posterior a la creación, hash único |
| `restaurants.restaurants` | formato del slug, celular, largo de la descripción, nivel de precio 1–4, duración de reserva permitida, versión ≥ 1 |
| `restaurants.dining_tables` | capacidad 1–20, etiqueta única por restaurante |
| `restaurants.opening_hours` | día 0–6, cierre posterior a la apertura, un periodo por día |
| `reservations.reservations` | formato del código, grupo 1–20, notas ≤ 300, fin posterior al inicio, **sin solapes por mesa** (`EXCLUDE`) |
| `reservations.reservation_history` | solo inserción para la API |
| `notifications.deliveries` | intentos ≥ 0, clave de idempotencia única |

## Cómo se verifica

- `pnpm test`: pruebas de reglas de dominio, validación compartida y arquitectura.
- `./scripts/smoke.sh`: normalización del celular, correo duplicado sin mayúsculas, regla de publicación, etiquetas únicas, carrera por la misma mesa y rechazo directo en PostgreSQL de una reserva solapada.
