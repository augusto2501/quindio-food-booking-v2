# ADR-0001: Monolito modular en lugar de microservicios

- Estado: aceptada
- Fecha: 2026-12-21

## Contexto

El proyecto original era una maqueta. La nueva versión necesita módulos bien diferenciados (identidad, restaurantes, reservas, notificaciones), pero lo mantiene una sola persona y corre en un solo equipo o servidor.

## Decisión

Un solo despliegue NestJS con cuatro módulos aislados: cada uno con sus capas (dominio, aplicación, infraestructura, presentación), su esquema de PostgreSQL y una API pública (`index.ts`). Se comunican por fachadas y por eventos de dominio en proceso. Una prueba de arquitectura hace fallar el build si un módulo importa archivos internos de otro.

## Consecuencias

- Una sola base de datos y transacciones locales: la reserva y su historial son atómicos sin sagas.
- Despliegue, depuración y pruebas simples.
- Extraer un módulo como servicio más adelante es viable: sus límites ya existen y los eventos pasarían a un broker (por ejemplo RabbitMQ).
- Se debe vigilar que no aparezcan dependencias ocultas (llaves foráneas o consultas entre esquemas): la prueba de arquitectura y la regla "un esquema por módulo" lo previenen.
