import type { Role } from '@qfb/contracts';

/** Política de bloqueo por intentos fallidos (OWASP ASVS 2.2.1). */
export const LOCKOUT_POLICY = {
  maxFailedAttempts: 5,
  lockMinutes: 15,
} as const;

export interface UserProps {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: Role;
  /** Se incrementa al cerrar todas las sesiones o cambiar la contraseña/rol: invalida los access tokens emitidos. */
  sessionVersion: number;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  privacyPolicyVersion: string;
  privacyAcceptedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agregado Usuario. Las reglas de bloqueo y de versión de sesión viven aquí,
 * no en el controlador ni en el repositorio. Inmutable: cada cambio devuelve
 * un usuario nuevo.
 */
export class User {
  private constructor(private readonly props: Readonly<UserProps>) {}

  static restore(props: UserProps): User {
    return new User({ ...props });
  }

  static register(input: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    passwordHash: string;
    role: Role;
    privacyPolicyVersion: string;
    now: Date;
  }): User {
    return new User({
      id: input.id,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash: input.passwordHash,
      role: input.role,
      sessionVersion: 1,
      failedLoginAttempts: 0,
      lockedUntil: null,
      privacyPolicyVersion: input.privacyPolicyVersion,
      privacyAcceptedAt: input.now,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string { return this.props.id; }
  get email(): string { return this.props.email; }
  get fullName(): string { return this.props.fullName; }
  get phone(): string { return this.props.phone; }
  get role(): Role { return this.props.role; }
  get passwordHash(): string { return this.props.passwordHash; }
  get sessionVersion(): number { return this.props.sessionVersion; }
  get createdAt(): Date { return this.props.createdAt; }

  snapshot(): Readonly<UserProps> {
    return this.props;
  }

  isLocked(now: Date): boolean {
    return this.props.lockedUntil !== null && this.props.lockedUntil.getTime() > now.getTime();
  }

  recordFailedLogin(now: Date): User {
    const attempts = this.props.failedLoginAttempts + 1;
    const lock = attempts >= LOCKOUT_POLICY.maxFailedAttempts;
    return new User({
      ...this.props,
      failedLoginAttempts: lock ? 0 : attempts,
      lockedUntil: lock ? new Date(now.getTime() + LOCKOUT_POLICY.lockMinutes * 60_000) : this.props.lockedUntil,
      updatedAt: now,
    });
  }

  recordSuccessfulLogin(now: Date): User {
    if (this.props.failedLoginAttempts === 0 && this.props.lockedUntil === null) return this;
    return new User({ ...this.props, failedLoginAttempts: 0, lockedUntil: null, updatedAt: now });
  }

  /** Invalida todos los access tokens vigentes de este usuario. */
  revokeAllSessions(now: Date): User {
    return new User({ ...this.props, sessionVersion: this.props.sessionVersion + 1, updatedAt: now });
  }
}
