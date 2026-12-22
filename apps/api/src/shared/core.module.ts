import { Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from './domain/clock.js';
import { InProcessEventPublisher } from './domain/event-publisher.js';
import { DomainEventPublisher } from './domain/events.js';
import { IdGenerator, RandomUuidGenerator } from './domain/id-generator.js';

/** Núcleo compartido (shared kernel): puertos transversales que usan todos los módulos. */
@Global()
@Module({
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: IdGenerator, useClass: RandomUuidGenerator },
    { provide: DomainEventPublisher, useClass: InProcessEventPublisher },
  ],
  exports: [Clock, IdGenerator, DomainEventPublisher],
})
export class CoreModule {}
