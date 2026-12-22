import type { Role } from '@qfb/contracts';
import type { User } from './user.js';

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findByIds(ids: readonly string[]): Promise<User[]>;
  /** Lanza `EmailAlreadyRegistered` si el correo ya existe (lo garantiza un índice único). */
  abstract insert(user: User): Promise<void>;
  abstract update(user: User): Promise<void>;
}

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  abstract verify(hash: string, password: string): Promise<boolean>;
}

export interface AccessTokenClaims {
  sub: string;
  role: Role;
  sessionVersion: number;
}

export abstract class AccessTokenIssuer {
  abstract issue(claims: AccessTokenClaims): Promise<{ token: string; expiresIn: number }>;
}

export abstract class AccessTokenVerifier {
  /** Devuelve los claims o lanza si el token no es válido por cualquier motivo. */
  abstract verify(token: string): Promise<AccessTokenClaims>;
}

export interface StoredRefreshToken {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  familyExpiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

export abstract class RefreshTokenStore {
  abstract findByHash(tokenHash: string): Promise<StoredRefreshToken | null>;
  abstract insert(token: StoredRefreshToken & { tokenHash: string }): Promise<void>;
  /** Marca el token como usado solo si nadie lo usó antes. Devuelve false si perdió la carrera. */
  abstract markUsed(id: string, at: Date): Promise<boolean>;
  abstract revokeFamily(familyId: string, at: Date): Promise<void>;
  abstract revokeAllForUser(userId: string, at: Date): Promise<void>;
}

/** Genera tokens opacos aleatorios y su hash para guardarlos. */
export abstract class OpaqueTokenGenerator {
  abstract generate(): { token: string; hash: string };
  abstract hash(token: string): string;
}
