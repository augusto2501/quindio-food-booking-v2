import { Injectable } from '@nestjs/common';
import type { ReservationStatus } from '@qfb/contracts';
import { ReservationRepository } from '../domain/ports.js';

/** Lo que otro módulo puede saber de una visita (para verificar una reseña). */
export interface VisitFacts {
  reservationId: string;
  customerId: string;
  restaurantId: string;
  restaurantName: string;
  status: ReservationStatus;
  startsAt: Date;
}

/** API pública del módulo reservations para los demás módulos. */
@Injectable()
export class ReservationsFacade {
  constructor(private readonly reservations: ReservationRepository) {}

  async findVisit(reservationId: string): Promise<VisitFacts | null> {
    const r = await this.reservations.findById(reservationId);
    if (!r) return null;
    const s = r.snapshot();
    return {
      reservationId: s.id,
      customerId: s.customerId,
      restaurantId: s.restaurantId,
      restaurantName: s.restaurantName,
      status: s.status,
      startsAt: s.startsAt,
    };
  }
}
