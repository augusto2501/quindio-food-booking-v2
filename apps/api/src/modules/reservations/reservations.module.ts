import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { RestaurantsModule } from '../restaurants/index.js';
import { ReservationsService } from './application/reservations.service.js';
import {
  CustomerDirectory,
  ReservationCodeGenerator,
  ReservationRepository,
  RestaurantDirectory,
} from './domain/ports.js';
import { BestFitTableStrategy, TableAssignmentStrategy } from './domain/table-assignment.js';
import { FacadeCustomerDirectory, FacadeRestaurantDirectory } from './infrastructure/directory.adapters.js';
import { DrizzleReservationRepository } from './infrastructure/drizzle-reservation.repository.js';
import { RandomReservationCodeGenerator } from './infrastructure/random-code.generator.js';
import { ReservationsController } from './presentation/reservations.controller.js';

@Module({
  imports: [RestaurantsModule, IdentityModule],
  controllers: [ReservationsController],
  providers: [
    ReservationsService,
    { provide: ReservationRepository, useClass: DrizzleReservationRepository },
    { provide: RestaurantDirectory, useClass: FacadeRestaurantDirectory },
    { provide: CustomerDirectory, useClass: FacadeCustomerDirectory },
    { provide: ReservationCodeGenerator, useClass: RandomReservationCodeGenerator },
    { provide: TableAssignmentStrategy, useClass: BestFitTableStrategy },
  ],
})
export class ReservationsModule {}
