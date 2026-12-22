import type { DomainEvent } from '../../../shared/domain/events.js';

export const USER_REGISTERED = 'identity.user-registered';

export interface UserRegisteredEvent extends DomainEvent {
  readonly name: typeof USER_REGISTERED;
  readonly userId: string;
}
