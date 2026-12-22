/**
 * pg ignora `password` si también recibe `connectionString`, así que la
 * contraseña (leída de un secreto) se agrega a la URL en memoria, al conectar.
 * Nunca se escribe en la configuración ni en los logs.
 */
export function withPassword(connectionUrl: string, password: string | undefined): string {
  if (!password) return connectionUrl;
  const url = new URL(connectionUrl);
  url.password = password;
  return url.toString();
}
