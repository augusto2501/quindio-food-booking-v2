import type { CookieOptions, Request, Response } from 'express';

/** El refresh token solo viaja a las rutas de sesión, nunca al resto de la API. */
export const REFRESH_COOKIE_PATH = '/api/auth';

/**
 * Con HTTPS se usa el prefijo `__Secure-`: el navegador rechaza la cookie si
 * alguien intenta fijarla sin Secure (p. ej. desde HTTP o un subdominio).
 */
export function refreshCookieName(secure: boolean): string {
  return secure ? '__Secure-qfb_rt' : 'qfb_rt';
}

function options(secure: boolean, expires?: Date): CookieOptions {
  return {
    httpOnly: true, // JavaScript no la puede leer: un XSS no se la lleva.
    secure,
    sameSite: 'strict', // No viaja en peticiones iniciadas desde otros sitios (CSRF).
    path: REFRESH_COOKIE_PATH,
    ...(expires ? { expires } : {}),
  };
}

export function setRefreshCookie(res: Response, secure: boolean, token: string, expires: Date): void {
  res.cookie(refreshCookieName(secure), token, options(secure, expires));
}

export function clearRefreshCookie(res: Response, secure: boolean): void {
  res.clearCookie(refreshCookieName(secure), options(secure));
}

export function readRefreshCookie(req: Request, secure: boolean): string | undefined {
  const value: unknown = req.cookies?.[refreshCookieName(secure)];
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}
