/**
 * API pública del módulo identity. Los demás módulos solo pueden importar
 * desde aquí (lo verifica test/architecture.spec.ts).
 */
export { IdentityModule } from './identity.module.js';
export { IdentityFacade, type UserContact } from './application/identity.facade.js';
export { USER_REGISTERED, type UserRegisteredEvent } from './domain/events.js';
