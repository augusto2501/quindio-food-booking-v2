import type { CoverPhoto, Cuisine, DishPhoto, MenuCategory, Municipality, OpeningPeriod } from '@qfb/contracts';

/**
 * Datos de demostración: restaurantes inventados, pero con la cocina, los
 * nombres y las direcciones típicos de cada municipio del Quindío. Ningún
 * nombre, teléfono ni correo corresponde a un negocio o persona real
 * (teléfonos 300 555 01xx, correos en el subdominio demo).
 */
export const DEMO_EMAIL_DOMAIN = 'demo.quindiofoodbooking.co';

export interface DemoOwner {
  key: string;
  fullName: string;
  phone: string;
}

export interface DemoRestaurant {
  owner: string;
  name: string;
  description: string;
  municipality: Municipality;
  address: string;
  cuisine: Cuisine;
  phone: string;
  priceLevel: number;
  reservationMinutes: number;
  coverPhoto: CoverPhoto;
  openingHours: OpeningPeriod[];
  tables: { label: string; capacity: number }[];
  menu: DemoDish[];
}

export interface DemoDish {
  category: MenuCategory;
  name: string;
  description: string;
  priceCop: number;
  photo: DishPhoto | null;
}

/** Atajo para escribir la carta: [categoría, nombre, precio, foto, descripción]. */
type DishSpec = [MenuCategory, string, number, DishPhoto | null, string];
const dishes = (spec: DishSpec[]): DemoDish[] =>
  spec.map(([category, name, priceCop, photo, description]) => ({ category, name, priceCop, photo, description }));

export const DEMO_OWNERS: DemoOwner[] = [
  { key: 'gloria.restrepo', fullName: 'Gloria Restrepo', phone: '3005550101' },
  { key: 'andres.giraldo', fullName: 'Andrés Giraldo', phone: '3005550102' },
  { key: 'mariana.ocampo', fullName: 'Mariana Ocampo', phone: '3005550103' },
  { key: 'juanpablo.arango', fullName: 'Juan Pablo Arango', phone: '3005550104' },
  { key: 'luisa.quintero', fullName: 'Luisa Fernanda Quintero', phone: '3005550105' },
];

export const DEMO_CUSTOMER = { key: 'cliente', fullName: 'Camila Duque', phone: '3005550199' };

/** Horario semanal: los mismos horarios de `opens` a `closes` en los días indicados (0 = domingo). */
function week(days: number[], opens: string, closes: string): OpeningPeriod[] {
  return days.map((weekday) => ({ weekday, opens, closes }));
}

const tables = (spec: [string, number][]) => spec.map(([label, capacity]) => ({ label, capacity }));

export const DEMO_RESTAURANTS: DemoRestaurant[] = [
  {
    owner: 'gloria.restrepo',
    name: 'Fonda La Cosecha',
    description:
      'Fonda de corredor ancho y fogón de leña frente al mirador de Filandia. Servimos la bandeja paisa como la hacía la abuela: fríjoles cargamanto de olla, chicharrón carnudo, chorizo de Santa Rosa, maduro, arepa de maíz pelado y aguacate de la finca. Los domingos hay sancocho trifásico y mazamorra con panela.',
    municipality: 'Filandia',
    address: 'Calle 6 # 5-42, a media cuadra del parque principal',
    cuisine: 'Típica paisa',
    phone: '3005550111',
    priceLevel: 2,
    reservationMinutes: 90,
    coverPhoto: 'bandeja-paisa',
    openingHours: [...week([0, 6], '08:00', '20:00'), ...week([2, 3, 4, 5], '11:30', '20:00')],
    tables: tables([['Corredor 1', 4], ['Corredor 2', 4], ['Fogón', 6], ['Ventana', 2], ['Patio', 8]]),
    menu: dishes([
      ['Entradas', 'Arepa con quesito', 9000, 'arepa-queso', 'Arepa de maíz pelado asada en leña con quesito campesino derretido.'],
      ['Entradas', 'Sancocho trifásico (taza)', 14000, 'sancocho', 'Res, cerdo y gallina con papa, yuca, mazorca y cilantro. Solo domingos.'],
      ['Platos fuertes', 'Bandeja paisa de la casa', 39000, 'bandeja-paisa', 'Fríjoles cargamanto, chicharrón carnudo, chorizo, carne molida, huevo, maduro, arroz, arepa y aguacate.'],
      ['Platos fuertes', 'Bandeja paisa sencilla', 29000, 'bandeja-sencilla', 'Versión de almuerzo: fríjoles, chorizo, chicharrón, huevo, arroz y arepa.'],
      ['Platos fuertes', 'Trucha frita con arepa', 34000, 'trucha-arepa', 'Trucha de Salento frita entera, con arepa asada, patacón y limón.'],
      ['Postres', 'Arroz con leche', 9000, 'arroz-con-leche', 'Cremoso, con canela y uvas pasas, servido en cazuela de barro.'],
      ['Bebidas', 'Chocolate con queso', 8500, 'chocolate-santafereno', 'Chocolate de mesa batido en molinillo, con arepa y queso para sumergir.'],
      ['Bebidas', 'Jugo de mora en agua o en leche', 7000, 'jugo-mora', 'Mora de Castilla de las veredas de Filandia.'],
    ]),
  },
  {
    owner: 'gloria.restrepo',
    name: 'Casa del Balcón',
    description:
      'Casona de bahareque de 1912 con balcones verdes sobre la calle del Tiempo Detenido. Cocina de fusión que cruza el recetario quindiano con técnicas de otras latitudes: chicharrón laqueado en panela y jengibre, ceviche de trucha con leche de coco y patacón, y postres con café de origen. Carta corta que cambia con la temporada.',
    municipality: 'Filandia',
    address: 'Carrera 5 # 7-15, calle del Tiempo Detenido',
    cuisine: 'Fusión',
    phone: '3005550112',
    priceLevel: 3,
    reservationMinutes: 120,
    coverPhoto: 'fachada-filandia',
    openingHours: [...week([3, 4], '18:00', '22:30'), ...week([5, 6], '12:30', '23:00'), ...week([0], '12:30', '18:00')],
    tables: tables([['Balcón 1', 2], ['Balcón 2', 2], ['Salón 1', 4], ['Salón 2', 4], ['Comedor largo', 10]]),
    menu: dishes([
      ['Entradas', 'Ceviche de trucha y coco', 28000, 'ceviche', 'Trucha curada en limón mandarino, leche de coco, cebolla morada y crocante de patacón.'],
      ['Entradas', 'Tostada de aguacate y hogao', 19000, 'tostada-aguacate', 'Pan de masa madre, aguacate hass, hogao tibio y huevo pochado.'],
      ['Platos fuertes', 'Costillas laqueadas en panela', 52000, 'costillas', 'Costillas de cerdo cocidas 12 horas, laqueadas en panela y jengibre, con puré de arracacha.'],
      ['Platos fuertes', 'Churrasco en reducción de café', 58000, 'churrasco', 'Corte de res madurado con salsa de café de Filandia y vegetales asados.'],
      ['Platos fuertes', 'Pasta al ajo con cilantro cimarrón', 36000, 'pasta', 'Espaguetis frescos, ajo confitado, aceite de oliva y cilantro cimarrón.'],
      ['Postres', 'Cheesecake de mora', 18000, 'postre', 'Base de galleta de avena y coulis de moras silvestres.'],
      ['Bebidas', 'Limonada de coco', 12000, 'limonada-coco', 'Limón, leche de coco y hierbabuena.'],
    ]),
  },
  {
    owner: 'andres.giraldo',
    name: 'Truchera Río Quindío',
    description:
      'Trucha arcoíris criada en estanques de agua de montaña a diez minutos del Valle de Cocora. La preparamos al ajillo, en salsa de almendras, gratinada o a la plancha, siempre con patacón, ensalada de la huerta y arroz con coco. Terraza junto al río y chimenea para las tardes de niebla.',
    municipality: 'Salento',
    address: 'Vía al Valle de Cocora, kilómetro 3',
    cuisine: 'Pescados y mariscos',
    phone: '3005550121',
    priceLevel: 2,
    reservationMinutes: 90,
    coverPhoto: 'trucha-almendras',
    openingHours: week([0, 1, 2, 3, 4, 5, 6], '11:00', '18:30'),
    tables: tables([['Río 1', 4], ['Río 2', 4], ['Río 3', 6], ['Chimenea', 4], ['Terraza', 2], ['Kiosco', 10]]),
    menu: dishes([
      ['Entradas', 'Ceviche de trucha', 24000, 'ceviche', 'Trucha arcoíris del estanque, limón, cebolla morada, ají y cilantro.'],
      ['Entradas', 'Patacón con hogao', 12000, null, 'Patacones crocantes con hogao casero y queso costeño.'],
      ['Platos fuertes', 'Trucha en salsa de almendras', 38000, 'trucha-almendras', 'Trucha entera dorada con almendras tostadas, papas criollas y ensalada.'],
      ['Platos fuertes', 'Trucha frita con arepa', 33000, 'trucha-arepa', 'Frita entera, con arepa asada, patacón, arroz con coco y limón.'],
      ['Platos fuertes', 'Sancocho de trucha', 30000, 'sancocho', 'Caldo espeso con trucha, papa, yuca, plátano y cilantro. Ideal para la niebla.'],
      ['Postres', 'Arroz con leche', 8000, 'arroz-con-leche', 'Con canela y arequipe.'],
      ['Bebidas', 'Limonada de coco', 11000, 'limonada-coco', 'Cremosa y bien fría.'],
      ['Bebidas', 'Aguapanela con limón', 4500, null, 'Panela de trapiche del Quindío, caliente o fría.'],
    ]),
  },
  {
    owner: 'andres.giraldo',
    name: 'Tostadero Palma de Cera',
    description:
      'Café de especialidad tostado cada mañana con granos de fincas de Salento y Córdoba. Métodos filtrados, espresso y bebidas frías, acompañados de pandebono, almojábanas recién horneadas y torta de banano. Barra frente al tostador para ver el proceso y catas guiadas los sábados.',
    municipality: 'Salento',
    address: 'Calle Real # 4-18',
    cuisine: 'Cafetería y repostería',
    phone: '3005550122',
    priceLevel: 1,
    reservationMinutes: 60,
    coverPhoto: 'taza-cafe',
    openingHours: week([0, 1, 2, 3, 4, 5, 6], '07:30', '19:00'),
    tables: tables([['Barra 1', 2], ['Barra 2', 2], ['Ventana', 2], ['Sala', 4], ['Mesa de cata', 8]]),
    menu: dishes([
      ['Bebidas', 'Tinto de origen', 3500, 'tinto', 'Café filtrado del día, de fincas de Salento y Córdoba.'],
      ['Bebidas', 'Capuchino', 8500, 'taza-cafe', 'Espresso doble con leche texturizada.'],
      ['Bebidas', 'Latte', 9000, 'latte', 'Espresso con abundante leche y arte latte.'],
      ['Bebidas', 'Chocolate con queso', 8000, 'chocolate-santafereno', 'Chocolate de mesa con arepa de maíz y queso fresco.'],
      ['Entradas', 'Arepa con quesito', 7500, 'arepa-queso', 'Arepa asada con mantequilla y quesito campesino.'],
      ['Entradas', 'Tostada de aguacate', 16000, 'tostada-aguacate', 'Pan de masa madre, aguacate, tomate y huevo pochado.'],
      ['Postres', 'Cheesecake de maracuyá', 12000, 'postre', 'Horneado, con salsa de frutos rojos.'],
    ]),
  },
  {
    owner: 'mariana.ocampo',
    name: 'Hacienda Mirador del Roble',
    description:
      'Cocina cafetera de autor dentro de una finca productora en las colinas de Circasia. Menú de degustación de seis tiempos que recorre el ciclo del café: de la cereza a la taza, con cordero en costra de café, trucha curada en pulpa de cereza y helado de aguapanela. Se recomienda llegar al atardecer para recorrer los cafetales.',
    municipality: 'Circasia',
    address: 'Vereda La Concha, finca El Roble (vía Circasia – Filandia)',
    cuisine: 'Cafetera de autor',
    phone: '3005550131',
    priceLevel: 4,
    reservationMinutes: 150,
    coverPhoto: 'finca-cafetera',
    openingHours: [...week([4, 5, 6], '12:30', '22:00'), ...week([0], '12:30', '17:00')],
    tables: tables([['Terraza 1', 2], ['Terraza 2', 2], ['Terraza 3', 4], ['Salón', 6], ['Mesa del chef', 8]]),
    menu: dishes([
      ['Entradas', 'Cereza de café y trucha curada', 32000, 'ceviche', 'Primer tiempo del menú: trucha curada en pulpa de cereza de café, cebolla encurtida y aceite de cilantro.'],
      ['Entradas', 'Ensalada de la huerta', 26000, 'ensalada', 'Hojas de la finca, flores comestibles y vinagreta de miel de caña.'],
      ['Platos fuertes', 'Cordero en costra de café', 78000, 'churrasco', 'Lomo de cordero, costra de café tostado en la finca y puré de ahuyama.'],
      ['Platos fuertes', 'Costilla de cerdo y panela', 68000, 'costillas', 'Cocción lenta, glaseado de panela y café, papas criollas.'],
      ['Platos fuertes', 'Menú de degustación (6 tiempos)', 185000, null, 'Recorrido del ciclo del café, de la cereza a la taza. Por persona, con maridaje de cafés.'],
      ['Postres', 'Helado de aguapanela', 22000, null, 'Con crocante de café y sal de Zipaquirá.'],
      ['Bebidas', 'Café de la finca en método filtrado', 12000, 'tinto', 'Variedad Castillo lavada, preparado en mesa.'],
    ]),
  },
  {
    owner: 'mariana.ocampo',
    name: 'Arepería Doña Inés',
    description:
      'Arepas de maíz pelado molido en piedra y asadas en parrilla de carbón, como en las galerías de Quimbaya. Rellenas de hogao y carne desmechada, de chócolo con quesito o de huevo; también calentado con chicharrón para el desayuno y chocolate santafereño con queso. Precios de barrio y ambiente familiar.',
    municipality: 'Quimbaya',
    address: 'Carrera 4 # 14-33, frente a la galería municipal',
    cuisine: 'Típica paisa',
    phone: '3005550132',
    priceLevel: 1,
    reservationMinutes: 60,
    coverPhoto: 'arepas',
    openingHours: week([0, 2, 3, 4, 5, 6], '06:30', '14:00'),
    tables: tables([['Mesa 1', 4], ['Mesa 2', 4], ['Mesa 3', 2], ['Mesa larga', 8]]),
    menu: dishes([
      ['Platos fuertes', 'Arepa de carne desmechada', 14000, 'arepas', 'Rellena de hogao y carne desmechada, asada en carbón.'],
      ['Platos fuertes', 'Arepa de chócolo con quesito', 12000, 'arepa-queso', 'Dulce y suave, con quesito campesino derretido.'],
      ['Platos fuertes', 'Calentado con chicharrón', 16000, 'bandeja-sencilla', 'Fríjoles y arroz del día anterior, huevo, chicharrón y arepa. Para el desayuno.'],
      ['Entradas', 'Arepa de huevo', 8000, null, 'Frita, con huevo entero adentro.'],
      ['Bebidas', 'Chocolate con queso', 7000, 'chocolate-santafereno', 'Con arepa y queso fresco.'],
      ['Bebidas', 'Tinto', 2500, 'tinto', 'Café recién colado.'],
    ]),
  },
  {
    owner: 'juanpablo.arango',
    name: 'Brasa Alta',
    description:
      'Parrilla de carbón de guayabo en el norte de Armenia. Cortes madurados en casa —punta de anca, bife de chorizo y costilla de cerdo en salsa de lulo— con papa criolla, yuca frita y chimichurri de cilantro. Carta de vinos sudamericanos y cervezas artesanales del Eje Cafetero.',
    municipality: 'Armenia',
    address: 'Avenida Bolívar # 14N-22',
    cuisine: 'Parrilla',
    phone: '3005550141',
    priceLevel: 3,
    reservationMinutes: 120,
    coverPhoto: 'parrilla',
    openingHours: [...week([1, 2, 3, 4], '12:00', '22:00'), ...week([5, 6], '12:00', '23:30'), ...week([0], '12:00', '18:00')],
    tables: tables([['Parrilla 1', 4], ['Parrilla 2', 4], ['Salón 1', 2], ['Salón 2', 2], ['Salón 3', 6], ['Privado', 12]]),
    menu: dishes([
      ['Entradas', 'Chorizo santarrosano con arepa', 16000, 'arepas', 'Chorizo de Santa Rosa a la brasa con arepa y limón.'],
      ['Entradas', 'Ensalada de la casa', 18000, 'ensalada', 'Lechugas, tomate, aguacate y vinagreta de lulo.'],
      ['Platos fuertes', 'Punta de anca (400 g)', 62000, 'parrilla', 'Madurada en casa, al carbón de guayabo, con papa criolla y chimichurri de cilantro.'],
      ['Platos fuertes', 'Bife de chorizo (350 g)', 68000, 'churrasco', 'Con yuca frita y vegetales a la parrilla.'],
      ['Platos fuertes', 'Costilla de cerdo en salsa de lulo', 49000, 'costillas', 'Costillas a la brasa glaseadas en salsa agridulce de lulo.'],
      ['Postres', 'Cheesecake de arequipe', 16000, 'postre', 'Con coulis de mora.'],
      ['Bebidas', 'Limonada de coco', 12000, 'limonada-coco', 'Cremosa y bien fría.'],
    ]),
  },
  {
    owner: 'juanpablo.arango',
    name: 'Trattoria La Estación',
    description:
      'Pizza napolitana de masa madre con 48 horas de fermentación, horneada en horno de leña a 450 °C, a pasos de la antigua estación del ferrocarril de Armenia. Pastas frescas hechas a diario y una pizza de temporada con chorizo de Calarcá, maduro y queso campesino que ya es clásica de la casa.',
    municipality: 'Armenia',
    address: 'Carrera 19 # 25-08, sector de la antigua estación del tren',
    cuisine: 'Italiana',
    phone: '3005550142',
    priceLevel: 2,
    reservationMinutes: 90,
    coverPhoto: 'pizza',
    openingHours: [...week([2, 3, 4, 5, 6], '12:00', '22:30'), ...week([0], '12:00', '21:00')],
    tables: tables([['Horno', 2], ['Mesa 1', 4], ['Mesa 2', 4], ['Mesa 3', 4], ['Familiar', 8]]),
    menu: dishes([
      ['Entradas', 'Ensalada caprese con albahaca de huerta', 22000, 'ensalada', 'Tomate, queso fresco, albahaca y aceite de oliva.'],
      ['Platos fuertes', 'Pizza margarita', 32000, 'pizza', 'Masa madre de 48 horas, tomate, mozzarella fresca y albahaca.'],
      ['Platos fuertes', 'Pizza del Quindío', 38000, 'pizza-horno', 'Chorizo de Calarcá, maduro, queso campesino y cebolla morada.'],
      ['Platos fuertes', 'Lasaña boloñesa', 34000, 'lasagna', 'Pasta fresca, ragú de res y cerdo, bechamel y parmesano gratinado.'],
      ['Platos fuertes', 'Espaguetis aglio e olio', 28000, 'pasta', 'Ajo, aceite de oliva, ají y perejil.'],
      ['Postres', 'Cheesecake de frutos rojos', 15000, 'postre', 'Horneado, con mermelada de moras.'],
      ['Bebidas', 'Limonada de coco', 11000, 'limonada-coco', 'Limón, coco y hierbabuena.'],
    ]),
  },
  {
    owner: 'luisa.quintero',
    name: 'La Huerta de Calarcá',
    description:
      'Cocina vegetariana de mercado con lo que llega cada mañana de las veredas de Calarcá: bowls de quinua y aguacate, lasaña de plátano maduro con ahuyama, hamburguesa de fríjol y arepa de zanahoria. Opciones veganas y sin gluten señaladas en la carta, jugos de fruta de temporada y kombucha de la casa.',
    municipality: 'Calarcá',
    address: 'Calle 39 # 25-14, cerca del parque Bolívar',
    cuisine: 'Vegetariana',
    phone: '3005550151',
    priceLevel: 2,
    reservationMinutes: 60,
    coverPhoto: 'bowl-vegetariano',
    openingHours: week([1, 2, 3, 4, 5, 6], '11:30', '20:00'),
    tables: tables([['Huerta 1', 2], ['Huerta 2', 2], ['Salón 1', 4], ['Salón 2', 4], ['Comunal', 10]]),
    menu: dishes([
      ['Entradas', 'Tostada de aguacate', 17000, 'tostada-aguacate', 'Pan de masa madre, aguacate, tomate y huevo pochado (opción vegana sin huevo).'],
      ['Entradas', 'Ensalada de quinua y frutas', 19000, 'ensalada', 'Quinua, hojas verdes, mango, aguacate y semillas.'],
      ['Platos fuertes', 'Bowl de la huerta', 26000, 'bowl-vegetariano', 'Curry suave de batata y kale, arroz integral, garbanzos y aguacate. Vegano.'],
      ['Platos fuertes', 'Hamburguesa de fríjol', 27000, 'hamburguesa-vegetal', 'Fríjol rojo y avena, pan brioche, lechuga y papas asadas.'],
      ['Platos fuertes', 'Pasta con pesto de cilantro', 25000, 'pasta', 'Espaguetis con pesto de cilantro y nueces. Vegana.'],
      ['Bebidas', 'Jugo de mora', 7500, 'jugo-mora', 'En agua o en leche vegetal.'],
      ['Bebidas', 'Limonada de coco', 10000, 'limonada-coco', 'Con leche de coco.'],
    ]),
  },
  {
    owner: 'luisa.quintero',
    name: 'Dulce Bahareque',
    description:
      'Pastelería y café en una casa de bahareque restaurada de Montenegro, camino al Parque del Café. Postres con frutas del Quindío: cheesecake de maracuyá, torta de café y arequipe, brazo de reina con guayaba y obleas tradicionales. Tinto de finca vecina y chocolate de mesa batido en molinillo.',
    municipality: 'Montenegro',
    address: 'Carrera 6 # 17-40, una cuadra arriba de la plaza',
    cuisine: 'Cafetería y repostería',
    phone: '3005550152',
    priceLevel: 1,
    reservationMinutes: 60,
    coverPhoto: 'postre',
    openingHours: week([0, 1, 3, 4, 5, 6], '09:00', '19:00'),
    tables: tables([['Ventana 1', 2], ['Ventana 2', 2], ['Patio 1', 4], ['Patio 2', 4], ['Sala', 6]]),
    menu: dishes([
      ['Postres', 'Cheesecake de maracuyá', 13000, 'postre', 'Horneado, con salsa de maracuyá y moras.'],
      ['Postres', 'Arroz con leche', 8000, 'arroz-con-leche', 'Receta de la abuela, con canela.'],
      ['Postres', 'Torta de café y arequipe', 11000, null, 'Bizcocho húmedo de café de finca con arequipe.'],
      ['Bebidas', 'Tinto de finca vecina', 3000, 'tinto', 'Café recién colado.'],
      ['Bebidas', 'Capuchino', 7500, 'taza-cafe', 'Con arte latte.'],
      ['Bebidas', 'Latte', 8000, 'latte', 'Espresso con leche cremosa.'],
      ['Bebidas', 'Chocolate con queso', 7500, 'chocolate-santafereno', 'Chocolate de mesa batido en molinillo.'],
    ]),
  },
];
