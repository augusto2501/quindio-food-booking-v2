# Seguridad

Resumen de las defensas y de **por qué** están. Las afirmaciones de este documento están verificadas por pruebas: unitarias (`apps/api/src/**/*.spec.ts`) y de punta a punta (`scripts/smoke.sh`).

## 1. JWT: decisiones y malas prácticas evitadas

El access token es un JWT firmado. Esta tabla resume las malas prácticas habituales y cómo se evitan aquí.

| Mala práctica | Riesgo | Qué hacemos |
|---|---|---|
| Aceptar `alg: none` | Cualquiera fabrica tokens | La verificación fija el algoritmo: `algorithms: ['Ed25519']`. Probado con un token `none` |
| Confusión de algoritmos (RS/ES → HS256 usando la llave pública como secreto) | Falsificación de tokens | Firma asimétrica Ed25519 y algoritmo fijado. Probado firmando HS256 con la llave pública |
| Secreto HMAC débil o compartido | Fuerza bruta offline; cualquiera que verifica también puede firmar | Par de llaves Ed25519 generado con `openssl`; la llave privada solo la tiene la API, como Docker secret |
| Tokens de larga duración | Un token robado sirve por días | 10 minutos (`ACCESS_TOKEN_TTL_SECONDS`, máximo 15) |
| No poder revocar | Cerrar sesión o un robo no corta el acceso | Claim `sv` (versión de sesión) comparado con la base de datos en **cada** petición: cerrar sesión en todos los dispositivos o detectar un robo invalida los tokens al instante |
| Rol solo en el token | Un cambio de rol tarda en aplicar | El guard compara el rol del token con el de la base de datos |
| Datos sensibles en el payload (es solo Base64) | Fuga de datos | Solo `sub`, `role`, `sv`, `jti` y los claims estándar. Ni correo ni nombre |
| No validar `iss`, `aud`, `exp`, `nbf` | Tokens de otro sistema o vencidos aceptados | Se exigen `iss`, `aud`, `exp`, `iat`, `jti`; tolerancia de reloj de 5 s y `maxTokenAge` |
| Confundir tipos de token | Usar otro JWT como access token | `typ: at+jwt` (RFC 9068) obligatorio |
| Rotación de llaves imposible | Llave comprometida para siempre | `kid` en la cabecera; se rechazan tokens con otro `kid` |
| Token en `localStorage` | Un XSS lo roba | El access token vive **solo en memoria** de la app |
| Token en la URL | Queda en logs, historial y `Referer` | Solo se lee de `Authorization: Bearer`. Probado: `?access_token=` se ignora |
| Enviar el token a cualquier dominio | Fuga a terceros | El interceptor solo lo agrega a `/api/` (probado) |

## 2. Sesión y refresh token

- **Opaco, no JWT**: 32 bytes aleatorios. En la base de datos solo se guarda su **SHA-256**; un volcado de la tabla no permite iniciar sesión.
- **Cookie** `__Secure-qfb_rt` con `HttpOnly`, `Secure`, `SameSite=Strict` y `Path=/api/auth`: JavaScript no puede leerla y solo viaja a las rutas de sesión.
- **Rotación en cada uso** (OAuth 2.0 Security BCP): cada refresh token sirve una vez.
- **Detección de robo**: si llega un refresh token ya usado, alguien lo copió. Se cierran **todas** las sesiones del usuario, incluidos los access tokens ya emitidos (subiendo la versión de sesión). Esto se agregó al encontrar, en la prueba de punta a punta, que revocar solo la familia dejaba vivo el último access token del atacante hasta 10 minutos.
- **Vencimiento** por inactividad (7 días) y absoluto (30 días, aunque se use a diario).
- **CSRF**: además de `SameSite=Strict`, las rutas que usan la cookie exigen la cabecera `X-QFB-CSRF: 1`, que un formulario de otro sitio no puede enviar.
- **Respuestas de sesión** con `Cache-Control: no-store`.

## 3. Cuentas

- Contraseñas con **Argon2id** (19 MiB, 2 iteraciones, paralelismo 1: parámetros mínimos de OWASP). Mínimo 12 caracteres con letras y números.
- **Bloqueo** de 15 minutos tras 5 intentos fallidos.
- **Sin enumeración de cuentas**: mismo mensaje y tiempo similar si el correo no existe (se calcula un hash de relleno).
- Nadie se registra como `ADMIN`: solo hay `CUSTOMER` y `RESTAURANT_OWNER` por autoservicio; el administrador se siembra con un secreto.

## 4. Autorización

- **Seguro por defecto**: un guard global exige token en toda ruta salvo las marcadas `@Public()`.
- **Roles** con `@Roles(...)`, verificados contra la base de datos.
- **Propiedad**: un dueño solo gestiona sus restaurantes; a los demás se les responde **404** (no se revela que el recurso existe). Un cliente solo ve y cancela sus reservas.
- El frontend tiene guardas de ruta solo por experiencia de usuario; la API siempre vuelve a verificar.
- Redirección tras ingresar solo a rutas internas (`safeReturnUrl`, contra redirecciones abiertas).

## 5. Entrada y salida

- Toda entrada se valida con **Zod** en la frontera (cuerpo, parámetros y consulta) con esquemas compartidos con la web. Lo que no está en el esquema se descarta.
- Cuerpos JSON de máximo 32 kB (64 kB en nginx).
- Consultas parametrizadas con Drizzle; el texto de búsqueda escapa `%` y `_` del `LIKE`.
- Angular escapa todo lo que se muestra; no se usa `innerHTML`.
- Errores RFC 9457 sin detalles internos; los 500 son genéricos.

## 6. Límites de uso

| Dónde | Límite |
|---|---|
| nginx, `/api/auth/login` y `/register` | 10 por minuto por IP (ráfaga de 10) |
| API, registro | 5 cada 10 minutos |
| API, ingreso | 5 por minuto |
| API, refresh | 30 por minuto |
| API, resto | 120 por minuto |

nginx reemplaza `X-Forwarded-For` con la IP real y la API confía en exactamente 1 proxy, así que el cliente no puede falsear su IP para saltarse los límites.

## 7. Cabeceras del navegador

- **CSP estricta** con un nonce distinto en cada respuesta: `script-src 'self'`, estilos solo propios o con nonce, sin `unsafe-inline` ni `unsafe-eval`, `frame-ancestors 'none'`, `object-src 'none'`.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva, `Cross-Origin-Opener-Policy: same-origin`.
- La API (helmet) responde con `default-src 'none'`.
- HSTS se activa en producción detrás de HTTPS (comentado en `nginx.conf`).
- Sin dependencias de terceros en tiempo de ejecución en el navegador: las fuentes se sirven desde el mismo origen.

## 8. Base de datos

- **Mínimo privilegio**: las migraciones usan `qfb_owner` (dueño del esquema); la API usa `qfb_app`, que **solo lee y escribe datos**: no puede crear, alterar ni borrar tablas.
- `reservation_history` es de **solo inserción** para la API (`UPDATE` y `DELETE` revocados): el historial no se puede alterar.
- `reviews.reviews` y `experiences.bookings` no se pueden borrar desde la API (`DELETE` revocado): una reseña o una inscripción cambia de estado, nunca desaparece.
- Las reseñas solo se aceptan sobre una reserva **propia y cumplida** (la verifica el servidor contra el módulo de reservas, no el navegador); una por reserva (índice único). Los totales de las experiencias los calcula el servidor; el navegador solo envía cuántos cupos.
- `statement_timeout` de 10 s.
- La base solo es alcanzable en la red interna `backend` de Docker; nginx no la ve. El puerto local se publica solo en `127.0.0.1`.

## 9. Secretos y contenedores

- `scripts/generate-env.sh` crea contraseñas y llaves aleatorias en `secrets/` (permisos 700, fuera de git).
- Los secretos llegan a los contenedores como **Docker secrets** (`*_FILE`), no como variables de entorno visibles en `docker inspect`. La contraseña de la base se agrega a la URL de conexión solo en memoria.
- La configuración se valida al arrancar y los errores nombran la variable, **nunca su valor** (probado).
- Contenedores sin root, con sistema de archivos de solo lectura, sin capacidades de Linux (`cap_drop: ALL`) y puertos solo en `127.0.0.1`.
- `no-new-privileges` está documentado pero desactivado: en este equipo (kernel 7.0 + AppArmor) impide ejecutar cualquier proceso. Actívalo en servidores donde funcione.
- Logs (pino) con redacción de `authorization`, `cookie`, `set-cookie`, contraseñas y tokens.

## Pendiente para producción

- HTTPS con certificado y HSTS.
- Un SMTP real con `SMTP_STARTTLS=required`.
- Almacén compartido (Redis) para los límites de uso si hay varias instancias de la API.
- Copias de seguridad cifradas de PostgreSQL.
- Rotación periódica de las llaves JWT (cambiar `JWT_KEY_ID` y regenerar).
