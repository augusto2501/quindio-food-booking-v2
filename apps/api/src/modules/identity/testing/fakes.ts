import {
  AccessTokenIssuer,
  AccessTokenVerifier,
  OpaqueTokenGenerator,
  PasswordHasher,
  RefreshTokenStore,
  UserRepository,
  type AccessTokenClaims,
  type StoredRefreshToken,
} from '../domain/ports.js';
import { emailAlreadyRegistered } from '../domain/errors.js';
import type { User } from '../domain/user.js';

export class InMemoryUsers extends UserRepository {
  readonly byId = new Map<string, User>();
  async findById(id: string) { return this.byId.get(id) ?? null; }
  async findByEmail(email: string) { return [...this.byId.values()].find((u) => u.email === email) ?? null; }
  async findByIds(ids: readonly string[]) { return ids.map((id) => this.byId.get(id)).filter((u): u is User => !!u); }
  async insert(user: User) {
    if (await this.findByEmail(user.email)) throw emailAlreadyRegistered();
    this.byId.set(user.id, user);
  }
  async update(user: User) { this.byId.set(user.id, user); }
}

/** Hash reversible y rápido: los tests no prueban argon2, prueban la lógica. */
export class FakeHasher extends PasswordHasher {
  async hash(password: string) { return `hashed:${password}`; }
  async verify(hash: string, password: string) { return hash === `hashed:${password}`; }
}

export class FakeAccessTokens extends AccessTokenIssuer implements AccessTokenVerifier {
  async issue(claims: AccessTokenClaims) { return { token: `at:${JSON.stringify(claims)}`, expiresIn: 600 }; }
  async verify(token: string): Promise<AccessTokenClaims> {
    if (!token.startsWith('at:')) throw new Error('token inválido');
    return JSON.parse(token.slice(3)) as AccessTokenClaims;
  }
}

export class InMemoryRefreshTokens extends RefreshTokenStore {
  readonly rows = new Map<string, StoredRefreshToken & { tokenHash: string }>();
  async findByHash(tokenHash: string) { return [...this.rows.values()].find((r) => r.tokenHash === tokenHash) ?? null; }
  async insert(token: StoredRefreshToken & { tokenHash: string }) { this.rows.set(token.id, { ...token }); }
  async markUsed(id: string, at: Date) {
    const row = this.rows.get(id);
    if (!row || row.usedAt || row.revokedAt) return false;
    this.rows.set(id, { ...row, usedAt: at });
    return true;
  }
  async revokeFamily(familyId: string, at: Date) {
    for (const [id, row] of this.rows) if (row.familyId === familyId && !row.revokedAt) this.rows.set(id, { ...row, revokedAt: at });
  }
  async revokeAllForUser(userId: string, at: Date) {
    for (const [id, row] of this.rows) if (row.userId === userId && !row.revokedAt) this.rows.set(id, { ...row, revokedAt: at });
  }
}

export class CountingOpaqueTokens extends OpaqueTokenGenerator {
  private n = 0;
  generate() { this.n += 1; const token = `refresh-${this.n}`; return { token, hash: this.hash(token) }; }
  hash(token: string) { return `h(${token})`; }
}
