import { createHmac, generateKeyPairSync, randomUUID } from 'node:crypto';
import { importPKCS8, SignJWT } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { JoseAccessTokens, type AccessTokenSettings } from './jose-access-tokens.js';

const pemPair = () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
};

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const userId = randomUUID();
const claims = { sub: userId, role: 'CUSTOMER' as const, sessionVersion: 1 };

describe('JoseAccessTokens (seguridad del JWT)', () => {
  let settings: AccessTokenSettings;
  let tokens: JoseAccessTokens;

  /** Firma un token a mano con la llave correcta, para probar claims o cabeceras alteradas. */
  const forge = async (
    header: Record<string, unknown>,
    payload: Record<string, unknown>,
    keyPem = settings.privateKeyPem,
  ) =>
    new SignJWT(payload)
      .setProtectedHeader({ alg: 'Ed25519', typ: 'at+jwt', kid: settings.keyId, ...header } as never)
      .sign(await importPKCS8(keyPem, 'Ed25519'));

  const validPayload = () => {
    const now = Math.floor(Date.now() / 1000);
    return {
      sub: userId,
      role: 'CUSTOMER',
      sv: 1,
      jti: randomUUID(),
      iss: settings.issuer,
      aud: settings.audience,
      iat: now,
      nbf: now,
      exp: now + 600,
    };
  };

  beforeAll(() => {
    settings = {
      ...pemPair(),
      keyId: 'test-key-1',
      issuer: 'https://api.quindiofoodbooking.test',
      audience: 'qfb-web',
      ttlSeconds: 600,
    };
    tokens = new JoseAccessTokens(settings);
  });

  it('emite y verifica un token válido sin datos personales', async () => {
    const { token, expiresIn } = await tokens.issue(claims);
    expect(expiresIn).toBe(600);
    await expect(tokens.verify(token)).resolves.toEqual(claims);

    const [header, payload] = token.split('.').slice(0, 2).map((part) => JSON.parse(Buffer.from(part, 'base64url').toString()));
    expect(header).toMatchObject({ alg: 'Ed25519', typ: 'at+jwt', kid: 'test-key-1' });
    expect(Object.keys(payload).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'jti', 'nbf', 'role', 'sub', 'sv']);
  });

  it('rechaza alg "none" (token sin firma)', async () => {
    const unsigned = `${b64({ alg: 'none', typ: 'at+jwt' })}.${b64(validPayload())}.`;
    await expect(tokens.verify(unsigned)).rejects.toThrow();
  });

  it('rechaza la confusión de algoritmos: HS256 firmado con la llave pública', async () => {
    const body = `${b64({ alg: 'HS256', typ: 'at+jwt', kid: settings.keyId })}.${b64(validPayload())}`;
    const signature = createHmac('sha256', settings.publicKeyPem).update(body).digest('base64url');
    await expect(tokens.verify(`${body}.${signature}`)).rejects.toThrow();
  });

  it('rechaza un token firmado con otra llave', async () => {
    const other = pemPair();
    await expect(tokens.verify(await forge({}, validPayload(), other.privateKeyPem))).rejects.toThrow();
  });

  it('rechaza un token con el payload alterado', async () => {
    const { token } = await tokens.issue(claims);
    const [h, , s] = token.split('.');
    const tampered = `${h}.${b64({ ...validPayload(), role: 'ADMIN' })}.${s}`;
    await expect(tokens.verify(tampered)).rejects.toThrow();
  });

  it('rechaza tokens vencidos', async () => {
    const past = Math.floor(Date.now() / 1000) - 3600;
    await expect(tokens.verify(await forge({}, { ...validPayload(), iat: past, nbf: past, exp: past + 60 }))).rejects.toThrow();
  });

  it('rechaza tokens con vida más larga que el TTL aunque su exp sea futuro', async () => {
    const old = Math.floor(Date.now() / 1000) - 3600;
    await expect(tokens.verify(await forge({}, { ...validPayload(), iat: old, nbf: old, exp: old + 86_400 }))).rejects.toThrow();
  });

  it('rechaza emisor o audiencia equivocados', async () => {
    await expect(tokens.verify(await forge({}, { ...validPayload(), iss: 'https://otro.test' }))).rejects.toThrow();
    await expect(tokens.verify(await forge({}, { ...validPayload(), aud: 'otra-app' }))).rejects.toThrow();
  });

  it('rechaza un JWT de otro tipo (typ distinto de at+jwt)', async () => {
    await expect(tokens.verify(await forge({ typ: 'JWT' }, validPayload()))).rejects.toThrow();
  });

  it('rechaza un kid desconocido', async () => {
    await expect(tokens.verify(await forge({ kid: 'llave-vieja' }, validPayload()))).rejects.toThrow();
  });

  it('rechaza claims faltantes o con forma inválida', async () => {
    const { sv: _sv, ...withoutVersion } = validPayload();
    await expect(tokens.verify(await forge({}, withoutVersion))).rejects.toThrow();
    await expect(tokens.verify(await forge({}, { ...validPayload(), role: 'SUPERUSER' }))).rejects.toThrow();
    await expect(tokens.verify(await forge({}, { ...validPayload(), sub: 'no-es-uuid' }))).rejects.toThrow();
  });
});
