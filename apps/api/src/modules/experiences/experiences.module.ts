import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { RestaurantsModule } from '../restaurants/index.js';
import { ExperiencesService } from './application/experiences.service.js';
import {
  AttendeeDirectory,
  BookingCodeGenerator,
  BookingRepository,
  ExperienceRepository,
  HostDirectory,
} from './domain/ports.js';
import {
  FacadeAttendeeDirectory,
  FacadeHostDirectory,
  RandomBookingCodeGenerator,
} from './infrastructure/adapters.js';
import { DrizzleBookingRepository, DrizzleExperienceRepository } from './infrastructure/drizzle-experience.repository.js';
import { ExperiencesController } from './presentation/experiences.controller.js';

/** Experiencias con cupos (catas, cenas maridadas, clases): depende de restaurantes e identidad. */
@Module({
  imports: [RestaurantsModule, IdentityModule],
  controllers: [ExperiencesController],
  providers: [
    ExperiencesService,
    { provide: ExperienceRepository, useClass: DrizzleExperienceRepository },
    { provide: BookingRepository, useClass: DrizzleBookingRepository },
    { provide: HostDirectory, useClass: FacadeHostDirectory },
    { provide: AttendeeDirectory, useClass: FacadeAttendeeDirectory },
    { provide: BookingCodeGenerator, useClass: RandomBookingCodeGenerator },
  ],
})
export class ExperiencesModule {}
