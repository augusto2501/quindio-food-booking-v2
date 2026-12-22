import { randomUUID } from 'node:crypto';
import { importPKCS8, importSPKI, jwtVerify, SignJWT, type CryptoKey } from 'jose';
import { ROLES } from '@qfb/contracts';
import { z } from 'zod';
import {
  AccessTokenIssuer,
  AccessTokenVerifier,
  type AccessTokenClaims,
} from '../domain/ports.js';

/**
 * Ed25519 (RFC 9864): firma asimétrica. Solo la API tiene la llave privada; la
 * pública basta para verificar. El algoritmo está fijo al verificar, así que
 * `alg: none` o un HS256 firmado con la llave pública se rechazan.
 */
export const ACCESS_TOKEN_ALG = 'Ed25519';
/** Tipo explícito (RFC 9068): un JWT de otro propósito no pasa como access token. */
export const ACCESS_TOKEN_TYP = 'at+jwt';
const CLOCK_TOLERANCE_SECONDS = 5;

export interface AccessTokenSettings {
  privateKeyPem: string;
  publicKeyPem: string;
  keyId: string;
  issuer: string;
  audience: string;
  ttlSeconds: number;
}

/** Los claims mínimos: ni correo, ni teléfono, ni nombre (el JWT se puede leer en base64). */
const claimsSchema = z.object({
  sub: z.uuid(),
  role: z.enum(ROLES),
  sv: z.number().int().min(1),
  jti: z.uuid(),
});

export class JoseAccessTokens implements AccessTokenIssuer, AccessTokenVerifier {
  private readonly privateKey: Promise<CryptoKey>;
  private readonly publicKey: Promise<CryptoKey>;

  constructor(private readonly settings: AccessTokenSettings) {
    this.privateKey = importPKCS8(settings.privateKeyPem, ACCESS_TOKEN_ALG);
    this.publicKey = importSPKI(settings.publicKeyPem, ACCESS_TOKEN_ALG);
  }

  async issue(claims: AccessTokenClaims): Promise<{ token: string; expiresIn: number }> {
    const { ttlSeconds, keyId, issuer, audience } = this.settings;
    const token = await new SignJWT({ role: claims.role, sv: claims.sessionVersion })
      .setProtectedHeader({ alg: ACCESS_TOKEN_ALG, typ: ACCESS_TOKEN_TYP, kid: keyId })
      .setSubject(claims.sub)
      .setIssuer(issuer)
      .setAudience(audience)
      .setJti(randomUUID())
      .setIssuedAt()
      .setNotBefore('0s')
      .setExpirationTime(`${ttlSeconds}s`)
      .sign(await this.privateKey);
    return { token, expiresIn: ttlSeconds };
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    const { issuer, audience, keyId, ttlSeconds } = this.settings;
    const { payload, protectedHeader } = await jwtVerify(token, await this.publicKey, {
      algorithms: [ACCESS_TOKEN_ALG],
      typ: ACCESS_TOKEN_TYP,
      issuer,
      audience,
      requiredClaims: ['sub', 'jti', 'iat', 'exp', 'nbf'],
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      // Aunque alguien pusiera un `exp` lejano con otra llave filtrada, un token más viejo que el TTL no sirve.
      maxTokenAge: ttlSeconds + CLOCK_TOLERANCE_SECONDS,
    });
    if (protectedHeader.kid !== keyId) throw new Error('kid desconocido');
    const claims = claimsSchema.parse(payload);
    return { sub: claims.sub, role: claims.role, sessionVersion: claims.sv };
  }
}
