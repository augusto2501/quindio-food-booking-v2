# ADR-0002: Access token JWT corto + refresh token opaco en cookie

- Estado: aceptada
- Fecha: 2026-12-21

## Contexto

Se pidió especial cuidado con la seguridad de JWT. Opciones: sesión de servidor con cookie, JWT de larga duración, o JWT corto con refresh token.

## Decisión

- **Access token**: JWT Ed25519 de 10 minutos, solo en memoria del navegador, enviado como `Bearer`. Lleva la versión de sesión, que la API compara con la base de datos en cada petición.
- **Refresh token**: valor opaco aleatorio, guardado como hash, en cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`, rotado en cada uso, con detección de reutilización.

## Alternativas descartadas

- **JWT largo en `localStorage`**: un XSS roba una sesión de días y no hay forma de revocarla.
- **Refresh token JWT**: no aporta nada (hay que consultarlo en la base para rotarlo) y agrega superficie de ataque.
- **HS256**: quien verifica puede firmar; con firma asimétrica solo la API firma.

## Consecuencias

- La revocación es inmediata (versión de sesión) a costa de una consulta por petición, aceptable para este volumen.
- La web y la API deben compartir origen para que `SameSite=Strict` funcione: nginx sirve ambas.
- Al recargar la página, la app recupera la sesión con un refresh silencioso.
