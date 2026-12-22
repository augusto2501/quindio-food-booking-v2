import type { EmailDraft } from './ports.js';

const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const seatsLabel = (n: number) => `${n} ${n === 1 ? 'cupo' : 'cupos'}`;

/** Plantillas de correo. Solo texto: el maquetado escapa todo lo interpolado. */
export const templates = {
  welcome(input: { to: string; name: string; webOrigin: string }): EmailDraft {
    return {
      to: input.to,
      subject: 'Bienvenido a Quindío Food Booking',
      heading: `¡Hola, ${input.name}!`,
      paragraphs: [
        'Tu cuenta quedó lista. Ya puedes reservar mesa en los mejores restaurantes del Quindío.',
        'Si no creaste esta cuenta, escríbenos y la cerramos.',
      ],
      action: { label: 'Explorar restaurantes', url: `${input.webOrigin}/restaurantes` },
    };
  },

  reservationConfirmed(input: {
    to: string;
    name: string;
    restaurant: string;
    when: string;
    partySize: number;
    table: string;
    code: string;
    webOrigin: string;
  }): EmailDraft {
    return {
      to: input.to,
      subject: `Reserva confirmada en ${input.restaurant} · ${input.code}`,
      heading: 'Tu mesa está reservada',
      paragraphs: [
        `${input.name}, te esperamos en ${input.restaurant}.`,
        `Fecha: ${input.when}. Personas: ${input.partySize}. Mesa: ${input.table}.`,
        `Código de reserva: ${input.code}. Puedes cancelar sin costo hasta 2 horas antes.`,
      ],
      action: { label: 'Ver mis reservas', url: `${input.webOrigin}/mis-reservas` },
    };
  },

  reservationCancelled(input: {
    to: string;
    name: string;
    restaurant: string;
    when: string;
    code: string;
    byRestaurant: boolean;
    reason: string;
    webOrigin: string;
  }): EmailDraft {
    return {
      to: input.to,
      subject: `Reserva cancelada · ${input.code}`,
      heading: 'Tu reserva fue cancelada',
      paragraphs: [
        input.byRestaurant
          ? `${input.name}, ${input.restaurant} canceló tu reserva del ${input.when}.`
          : `${input.name}, cancelaste tu reserva en ${input.restaurant} del ${input.when}.`,
        `Motivo: ${input.reason}`,
      ],
      action: { label: 'Buscar otra mesa', url: `${input.webOrigin}/restaurantes` },
    };
  },

  experienceBooked(input: {
    to: string;
    name: string;
    experience: string;
    restaurant: string;
    when: string;
    seats: number;
    totalCop: number;
    code: string;
    webOrigin: string;
  }): EmailDraft {
    return {
      to: input.to,
      subject: `Inscripción confirmada: ${input.experience} · ${input.code}`,
      heading: 'Tu cupo está asegurado',
      paragraphs: [
        `${input.name}, quedaste inscrito en «${input.experience}» de ${input.restaurant}.`,
        `Fecha: ${input.when}. ${seatsLabel(input.seats)}. Total a pagar en el lugar: ${input.totalCop === 0 ? 'sin costo' : cop.format(input.totalCop)}.`,
        `Código: ${input.code}. Puedes cancelar sin costo hasta 24 horas antes.`,
      ],
      action: { label: 'Ver mis reservas', url: `${input.webOrigin}/mis-reservas` },
    };
  },

  experienceBookingCancelled(input: {
    to: string;
    name: string;
    experience: string;
    restaurant: string;
    when: string;
    code: string;
    byHost: boolean;
    webOrigin: string;
  }): EmailDraft {
    return {
      to: input.to,
      subject: `Inscripción cancelada · ${input.code}`,
      heading: input.byHost ? 'La experiencia fue cancelada' : 'Cancelaste tu inscripción',
      paragraphs: [
        input.byHost
          ? `${input.name}, ${input.restaurant} canceló «${input.experience}» del ${input.when}. Lamentamos el cambio de planes.`
          : `${input.name}, cancelaste tu inscripción a «${input.experience}» del ${input.when}.`,
      ],
      action: { label: 'Ver otras experiencias', url: `${input.webOrigin}/experiencias` },
    };
  },
};
