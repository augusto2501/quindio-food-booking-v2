import { Injectable } from '@nestjs/common';
import { UserRepository } from '../domain/ports.js';

export interface UserContact {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

/**
 * API pública del módulo identity para los demás módulos. Ninguno lee las
 * tablas de identity ni importa sus clases internas: solo esta fachada.
 */
@Injectable()
export class IdentityFacade {
  constructor(private readonly users: UserRepository) {}

  async findContact(userId: string): Promise<UserContact | null> {
    const user = await this.users.findById(userId);
    return user ? { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone } : null;
  }

  async findContacts(userIds: readonly string[]): Promise<Map<string, UserContact>> {
    if (userIds.length === 0) return new Map();
    const users = await this.users.findByIds([...new Set(userIds)]);
    return new Map(
      users.map((u) => [u.id, { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone }]),
    );
  }
}
