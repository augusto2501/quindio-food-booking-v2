import { Injectable } from '@nestjs/common';
import { eq, inArray, sql } from 'drizzle-orm';
import { TransactionContext } from '../../../shared/database/transaction-context.js';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../../../shared/database/pg-errors.js';
import { emailAlreadyRegistered } from '../domain/errors.js';
import { UserRepository } from '../domain/ports.js';
import { User } from '../domain/user.js';
import { users } from './identity.schema.js';

type UserRow = typeof users.$inferSelect;

const toDomain = (row: UserRow): User => User.restore({ ...row });

@Injectable()
export class DrizzleUserRepository extends UserRepository {
  constructor(private readonly tx: TransactionContext) {
    super();
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.tx.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.tx.db
      .select()
      .from(users)
      .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
      .limit(1);
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    const rows = await this.tx.db.select().from(users).where(inArray(users.id, [...ids]));
    return rows.map(toDomain);
  }

  async insert(user: User): Promise<void> {
    try {
      await this.tx.db.insert(users).values({ ...user.snapshot() });
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) throw emailAlreadyRegistered();
      throw error;
    }
  }

  async update(user: User): Promise<void> {
    const { id, ...changes } = user.snapshot();
    await this.tx.db.update(users).set(changes).where(eq(users.id, id));
  }
}
