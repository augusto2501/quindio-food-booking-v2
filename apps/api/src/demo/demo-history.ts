import type { ExperienceKind } from '@qfb/contracts';

/**
 * Datos para que la demo tenga vida: clientes de ejemplo, textos de reseñas
 * y experiencias próximas. Todo inventado (teléfonos 300 555 02xx).
 */
export const DEMO_GUESTS = [
  { key: 'valentina.mejia', fullName: 'Valentina Mejía', phone: '3005550201' },
  { key: 'santiago.londono', fullName: 'Santiago Londoño', phone: '3005550202' },
  { key: 'isabella.cardona', fullName: 'Isabella Cardona', phone: '3005550203' },
  { key: 'mateo.henao', fullName: 'Mateo Henao', phone: '3005550204' },
  { key: 'laura.zuluaga', fullName: 'Laura Zuluaga', phone: '3005550205' },
  { key: 'daniel.osorio', fullName: 'Daniel Osorio', phone: '3005550206' },
  { key: 'sofia.botero', fullName: 'Sofía Botero', phone: '3005550207' },
  { key: 'julian.ramirez', fullName: 'Julián Ramírez', phone: '3005550208' },
] as const;

/** Comentarios por calificación (índice = estrellas). Genéricos a propósito: sirven para cualquier restaurante. */
export const REVIEW_TEXTS: Record<number, readonly string[]> = {
  5: [
    'Todo impecable: la comida llegó caliente, las porciones generosas y la atención muy cálida. Volveremos con la familia.',
    'Reservamos para un cumpleaños y nos tenían la mesa lista junto a la ventana. Los postres son de otro nivel.',
    'De lo mejor que comimos en el viaje por el Eje Cafetero. El tinto del final, perfecto.',
    'Llegamos con hambre después de caminar y salimos felices. Precio justo para la calidad.',
    'Ambiente tranquilo, música suave y un servicio atento sin ser invasivo. Muy recomendado.',
  ],
  4: [
    'Muy buena comida y bonito lugar. Tardaron un poco con los platos fuertes, pero valió la pena.',
    'Rico y bien servido. Le faltaba un poquito de sal a la sopa, el resto excelente.',
    'La reserva funcionó perfecto y la mesa estaba lista a la hora. Volvería por el postre.',
    'Buena relación calidad-precio. El fin de semana se llena, mejor reservar como hicimos.',
  ],
  3: [
    'Correcto sin más. La comida bien, pero el lugar estaba muy lleno y costaba conversar.',
    'Los platos estaban bien, aunque esperábamos un poco más por el precio.',
  ],
  2: ['La atención fue lenta y llegó un plato equivocado. Lo corrigieron, pero se nos fue la tarde.'],
  1: ['No tuvimos una buena experiencia: esperamos casi una hora por la comida.'],
};

export const OWNER_REPLIES: readonly string[] = [
  '¡Gracias por visitarnos! Nos alegra mucho que lo hayan disfrutado. Los esperamos pronto.',
  'Mil gracias por sus palabras. Se las compartimos a todo el equipo de cocina.',
  'Gracias por el comentario. Ya estamos ajustando los tiempos de cocina para los fines de semana.',
  'Lamentamos la espera. Nos encantaría recibirlos de nuevo y demostrarles que podemos hacerlo mejor.',
];

export interface DemoExperience {
  restaurant: string;
  title: string;
  kind: ExperienceKind;
  description: string;
  daysAhead: number;
  time: string;
  durationMinutes: number;
  capacity: number;
  priceCop: number;
  photo: string;
  /** Cupos ya tomados por clientes de ejemplo, para que se vea movimiento. */
  booked: number;
}

export const DEMO_EXPERIENCES: DemoExperience[] = [
  {
    restaurant: 'Hacienda Mirador del Roble',
    title: 'Cata de cafés especiales al atardecer',
    kind: 'Cata de café',
    description:
      'Recorremos el beneficio de la finca y catamos cuatro cafés de origen Quindío con un barista certificado: lavado, honey, natural y una fermentación especial.\n\nIncluye pandebono recién horneado y una bolsa de 250 g para llevar.',
    daysAhead: 6,
    time: '16:30',
    durationMinutes: 120,
    capacity: 14,
    priceCop: 95_000,
    photo: 'finca-cafetera',
    booked: 9,
  },
  {
    restaurant: 'Tostadero Palma de Cera',
    title: 'Taller de métodos: V60, prensa y Chemex',
    kind: 'Cata de café',
    description:
      'Aprende a preparar en casa un café como el de la barra. Cada persona tiene su estación, su balanza y su molino. Cupos pequeños para que todos practiquen.',
    daysAhead: 4,
    time: '10:00',
    durationMinutes: 90,
    capacity: 8,
    priceCop: 70_000,
    photo: 'taza-cafe',
    booked: 6,
  },
  {
    restaurant: 'Casa del Balcón',
    title: 'Cena maridada de cinco tiempos',
    kind: 'Cena maridada',
    description:
      'Cinco tiempos de cocina de autor con producto del Quindío, cada uno con un vino o un coctel de la casa. El chef presenta cada plato en la mesa.',
    daysAhead: 11,
    time: '19:30',
    durationMinutes: 180,
    capacity: 20,
    priceCop: 240_000,
    photo: 'fachada-filandia',
    booked: 17,
  },
  {
    restaurant: 'Arepería Doña Inés',
    title: 'Clase de arepas de maíz pelado',
    kind: 'Clase de cocina',
    description:
      'Doña Inés enseña su receta de siempre: pelar el maíz, molerlo, amasar y asar en tiesto. Al final almorzamos lo que preparamos con hogao y quesito.',
    daysAhead: 8,
    time: '09:30',
    durationMinutes: 150,
    capacity: 10,
    priceCop: 60_000,
    photo: 'arepas',
    booked: 3,
  },
  {
    restaurant: 'Trattoria La Estación',
    title: 'Pasta fresca a mano',
    kind: 'Clase de cocina',
    description:
      'Harina, huevo y paciencia: preparamos tagliatelle y ravioli rellenos de ahuyama, con dos salsas. Incluye copa de vino y la cena.',
    daysAhead: 15,
    time: '18:00',
    durationMinutes: 150,
    capacity: 12,
    priceCop: 135_000,
    photo: 'pasta',
    booked: 4,
  },
  {
    restaurant: 'Brasa Alta',
    title: 'Noche de música colombiana en vivo',
    kind: 'Música en vivo',
    description:
      'Trío de cuerdas con bambucos, pasillos y boleros mientras se prende la parrilla. La entrada es libre con inscripción; la carta se paga aparte.',
    daysAhead: 5,
    time: '20:00',
    durationMinutes: 150,
    capacity: 40,
    priceCop: 0,
    photo: 'parrilla',
    booked: 22,
  },
  {
    restaurant: 'Fonda La Cosecha',
    title: 'Recorrido por la finca y almuerzo campesino',
    kind: 'Recorrido por finca',
    description:
      'Caminata suave entre cafetales y platanera con un caficultor de la vereda, y almuerzo campesino en fogón de leña al regreso. Lleva zapatos cómodos.',
    daysAhead: 13,
    time: '08:30',
    durationMinutes: 300,
    capacity: 16,
    priceCop: 110_000,
    photo: 'calle-filandia',
    booked: 16,
  },
];
