import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { RefreshTokenStore, type StoredRefreshToken } from '../domain/ports.js';
import { refreshTokens } from './identity.schema.js';

@Injectable()
export class DrizzleRefreshTokenStore extends RefreshTokenStore {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async findByHash(tokenHash: string): Promise<StoredRefreshToken | null> {
    const [row] = await this.tx.db
      .select({
        id: refreshTokens.id,
        userId: refreshTokens.userId,
        familyId: refreshTokens.familyId,
        expiresAt: refreshTokens.expiresAt,
        familyExpiresAt: refreshTokens.familyExpiresAt,
        usedAt: refreshTokens.usedAt,
        revokedAt: refreshTokens.revokedAt,
      })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  }

  async insert(token: StoredRefreshToken & { tokenHash: string }): Promise<void> {
    await this.tx.db.insert(refreshTokens).values(token);
  }

  async markUsed(id: string, at: Date): Promise<boolean> {
    // Condicional: si dos peticiones usan el mismo token a la vez, solo una gana.
    const updated = await this.tx.db
      .update(refreshTokens)
      .set({ usedAt: at })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.usedAt), isNull(refreshTokens.revokedAt)))
      .returning({ id: refreshTokens.id });
    return updated.length === 1;
  }

  async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.tx.db
      .update(refreshTokens)
      .set({ revokedAt: at })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  async revokeAllForUser(userId: string, at: Date): Promise<void> {
    await this.tx.db
      .update(refreshTokens)
      .set({ revokedAt: at })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}
