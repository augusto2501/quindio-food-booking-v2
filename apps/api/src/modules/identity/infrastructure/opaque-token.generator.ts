import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { OpaqueTokenGenerator } from '../domain/ports.js';

const TOKEN_BYTES = 32;

/**
 * Refresh tokens opacos de 256 bits (no son JWT: no llevan datos ni se
 * pueden validar sin la base, así que revocarlos es inmediato).
 */
@Injectable()
export class RandomOpaqueTokenGenerator extends OpaqueTokenGenerator {
  generate(): { token: string; hash: string } {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    return { token, hash: this.hash(token) };
  }

  /** SHA-256 basta: el token ya es aleatorio de 256 bits; no hace falta un hash lento. */
  hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }
}
