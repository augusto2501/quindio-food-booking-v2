import type { EmailDraft } from './ports.js';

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
};
