import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ReservationCodeGenerator } from '../domain/ports.js';

/** Sin 0/O ni 1/I: el código se dicta por teléfono sin confusiones. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

@Injectable()
export class RandomReservationCodeGenerator extends ReservationCodeGenerator {
  next(): string {
    let code = '';
    for (let i = 0; i < LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    return `QFB-${code}`;
  }
}
