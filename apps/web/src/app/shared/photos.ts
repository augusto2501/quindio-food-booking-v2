import type { CoverPhoto, DishPhoto } from '@qfb/contracts';

/**
 * Fotos servidas por la propia web (public/fotos), en WebP de 1600 px y 720 px,
 * sin metadatos EXIF. Todas tienen licencia libre de Wikimedia Commons: los
 * créditos se muestran en /creditos-fotos, como exige la licencia.
 */
export interface Photo {
  /** Nombre corto para el selector de portada. */
  label: string;
  /** Texto alternativo: describe la imagen para lectores de pantalla. */
  alt: string;
  author: string;
  license: 'CC0' | 'CC BY 2.0' | 'CC BY 4.0' | 'CC BY-SA 2.0' | 'CC BY-SA 3.0' | 'CC BY-SA 4.0';
  /** Página de la obra original en Wikimedia Commons. */
  source: string;
  /** Relación de aspecto del original, para reservar el espacio y evitar saltos (CLS). */
  width: number;
  height: number;
  /** Punto de enfoque al recortar (CSS object-position); por defecto, el centro. */
  focus?: string;
}

export type SitePhoto = 'valle-cocora' | 'paisaje-salento';
export type PhotoKey = CoverPhoto | DishPhoto | SitePhoto;

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';

export const PHOTOS: Record<PhotoKey, Photo> = {
  'bandeja-paisa': {
    focus: '50% 60%',
    label: 'Bandeja paisa',
    alt: 'Bandeja paisa con huevo frito, chicharrón, chorizo, arroz y fríjoles sobre hoja de plátano',
    author: 'TitiNicola',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Bandeja_Paisa_-_Comida_tipica_colombiana.jpg`,
    width: 1600,
    height: 945,
  },
  'trucha-almendras': {
    focus: '50% 85%',
    label: 'Trucha',
    alt: 'Trucha entera con almendras tostadas, papas doradas y ensalada en una mesa al aire libre',
    author: 'Ladislaus Hoffner',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Commanderij_(Sint-Pieters-Voeren).jpg`,
    width: 1600,
    height: 1067,
  },
  'granos-cafe': {
    label: 'Cerezas de café',
    alt: 'Rama de cafeto con cerezas de café rojas y verdes',
    author: 'Bernard Gagnon',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Coffee_berries_in_Hacienda_Guayabal,_Colombia.jpg`,
    width: 1600,
    height: 1067,
  },
  'finca-cafetera': {
    focus: '30% 55%',
    label: 'Finca cafetera',
    alt: 'Casa de finca blanca entre cafetales al atardecer, con montañas al fondo',
    author: 'Alejandro Bayer Tamayo',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Atardecer_en_Filandia_(15414199908).jpg`,
    width: 1600,
    height: 1067,
  },
  'fachada-filandia': {
    label: 'Casona de colores',
    alt: 'Fachada de casona de bahareque con puertas y balcones de colores en Filandia',
    author: 'Bernard Gagnon',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Building_in_Filandia,_02.jpg`,
    width: 1600,
    height: 1067,
  },
  'calle-filandia': {
    label: 'Calle de pueblo',
    alt: 'Calle de Filandia con casas de balcones de colores y banderines',
    author: 'Bernard Gagnon',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Calle_7,_Filandia_01.jpg`,
    width: 1600,
    height: 1067,
  },
  arepas: {
    label: 'Arepas',
    alt: 'Arepas asadas apiladas en un plato junto a un jugo de naranja',
    author: 'Fora do Eixo',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Arepas_3.jpg`,
    width: 1600,
    height: 1060,
  },
  'taza-cafe': {
    label: 'Capuchino',
    alt: 'Capuchino con arte latte en forma de corazón visto desde arriba sobre mesa de madera',
    author: 'Jonathan McIntosh',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Cappuccino_(birds_eye).jpg`,
    width: 1600,
    height: 1067,
  },
  parrilla: {
    focus: '60% 50%',
    label: 'Parrilla',
    alt: 'Corte de res a la parrilla con papas y vegetales sobre tabla de madera',
    author: 'Geoffreyrabbit',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}A_angus_beef_steak_with_potato_slices_and_vegetables.jpg`,
    width: 1600,
    height: 1200,
  },
  pizza: {
    label: 'Pizza',
    alt: 'Pizza margarita de borde inflado y tostado con albahaca fresca',
    author: 'Missvain',
    license: 'CC BY 4.0',
    source: `${COMMONS}Eataly_Las_Vegas_-_Feb_2019_-_Sarah_Stierch_12.jpg`,
    width: 1600,
    height: 1200,
  },
  'bowl-vegetariano': {
    label: 'Bowls vegetarianos',
    alt: 'Bowls vegetarianos coloridos con verduras, aguacate y limón vistos desde arriba',
    author: 'Ella Olsson',
    license: 'CC BY 2.0',
    source: `${COMMONS}Sweet_potato_kale_curry_dish_(45352725854).jpg`,
    width: 1600,
    height: 1067,
  },
  postre: {
    label: 'Repostería',
    alt: 'Porción de cheesecake con mermelada de moras',
    author: 'Peachyeung316',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}1963_mandarin_cheesecake_with_blackberry_jam.jpg`,
    width: 1600,
    height: 1200,
  },
  'sancocho': {
    label: 'Sancocho',
    alt: 'Sancocho de espinazo con papa, maíz y cilantro en plato hondo',
    author: 'Xemenendura',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Sancocho_de_Espinazo.jpg`,
    width: 1600,
    height: 1200,
  },
  'arroz-con-leche': {
    label: 'Arroz con leche',
    alt: 'Arroz con leche con canela en cazuela de barro',
    author: 'Francesc Fort',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Taverna_Basca_Che_-_Arroz_con_Leche.jpg`,
    width: 1600,
    height: 1202,
  },
  'chocolate-santafereno': {
    label: 'Chocolate con queso',
    alt: 'Taza de chocolate caliente con arepa y queso fresco',
    author: 'Quinn Comendant',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Colombian_classic_-_hot_chocolate_with_arepa_and_cheese_(in_porcelain_with_pink_flowers).jpg`,
    width: 1600,
    height: 1195,
  },
  'tinto': {
    label: 'Tinto',
    alt: 'Taza de café negro sobre posavasos de corcho',
    author: 'massage-techniques',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Espresso_shot.jpg`,
    width: 1600,
    height: 1200,
  },
  'ceviche': {
    label: 'Ceviche',
    alt: 'Ceviche de pescado con cebolla morada, limón y ají',
    author: 'Wilfredo Rodríguez',
    license: 'CC0',
    source: `${COMMONS}Ceviche_at_the_Municipal_Market_of_Sao_Paulo.jpg`,
    width: 1600,
    height: 1153,
  },
  'lasagna': {
    label: 'Lasaña',
    alt: 'Porción de lasaña gratinada',
    author: 'Gordana Adzieva',
    license: 'CC BY 4.0',
    source: `${COMMONS}Домашна_лазања.jpg`,
    width: 1600,
    height: 1200,
  },
  'pasta': {
    label: 'Pasta',
    alt: 'Espaguetis con ajo, aceite de oliva y perejil',
    author: 'Schellenberg',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Aglio_e_olio_e_prezzemolo.jpg`,
    width: 1600,
    height: 1067,
  },
  'costillas': {
    label: 'Costillas',
    alt: 'Costillas de cerdo en salsa barbacoa con ensalada',
    author: 'N509FZ',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}BBQ_pork_half_ribs_at_New_Yorker_Steak_and_Salad,_Beijing_Xitieying_(20210920190149).jpg`,
    width: 1600,
    height: 1067,
  },
  'hamburguesa-vegetal': {
    label: 'Hamburguesa vegetal',
    alt: 'Hamburguesa vegetal con papas asadas',
    author: 'Mike Peel',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}At_Tenerife_2023_833.jpg`,
    width: 1600,
    height: 1200,
  },
  'ensalada': {
    label: 'Ensalada',
    alt: 'Ensalada fresca de hojas verdes con aderezo',
    author: 'FitTasteTic',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}10_minute_Recipe_for_a_Healthy_Garden_Salad_-_49859039238.jpg`,
    width: 1600,
    height: 898,
  },
  'limonada-coco': {
    label: 'Limonada de coco',
    alt: 'Vaso de limonada cremosa con limones y hierbabuena',
    author: 'Mocktail-Liebe',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Brasilianische_Limonade_5.jpg`,
    width: 1600,
    height: 1067,
  },
  'jugo-mora': {
    label: 'Jugo de mora',
    alt: 'Dos vasos de jugo natural de fruta roja',
    author: 'MMRSV',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}Cardápio_Natural.jpg`,
    width: 1600,
    height: 1200,
  },
  'bandeja-sencilla': {
    label: 'Bandeja paisa (2)',
    alt: 'Bandeja paisa con huevo, chorizo, chicharrón, carne molida y aguacate',
    author: 'Dtarazona',
    license: 'CC BY-SA 3.0',
    source: `${COMMONS}Bandeja_paisa_del_Chocolos_30062011.jpg`,
    width: 1600,
    height: 898,
  },
  'trucha-arepa': {
    label: 'Pescado con arepa',
    alt: 'Dos pescados fritos con arepa asada y limón',
    author: 'Wilfredo Rodríguez',
    license: 'CC0',
    source: `${COMMONS}Pescado_Lisa_con_Arepa,_Comida_Margariteña.JPG`,
    width: 1600,
    height: 1159,
  },
  'arepa-queso': {
    label: 'Arepa con queso',
    alt: 'Arepa asada con queso derretido',
    author: 'Kazem',
    license: 'CC BY-SA 3.0',
    source: `${COMMONS}Arepa_asada.JPG`,
    width: 1600,
    height: 1200,
  },
  'latte': {
    label: 'Latte',
    alt: 'Café latte con arte en forma de hoja',
    author: 'Vee Satayamas',
    license: 'CC BY 4.0',
    source: `${COMMONS}A_cup_of_cappuccino.jpg`,
    width: 1600,
    height: 1067,
  },
  'churrasco': {
    label: 'Churrasco',
    alt: 'Churrasco a la parrilla con vegetales y salsa',
    author: 'Geoffreyrabbit',
    license: 'CC BY-SA 4.0',
    source: `${COMMONS}A_picture_of_peach.jpg`,
    width: 1600,
    height: 1200,
  },
  'pizza-horno': {
    label: 'Pizza de horno',
    alt: 'Pizza margarita de horno de leña',
    author: 'pelican',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Margherita_-_Five50_Aria.jpg`,
    width: 1600,
    height: 1064,
  },
  'tostada-aguacate': {
    label: 'Tostada de aguacate',
    alt: 'Tostadas de aguacate con tomate y huevo pochado',
    author: 'Luca Nebuloni from Milan, Italy',
    license: 'CC BY 2.0',
    source: `${COMMONS}Avocado_toast_with_eggs_(28508171495).jpg`,
    width: 1600,
    height: 1067,
  },
  'valle-cocora': {
    focus: '80% 50%',
    label: 'Valle de Cocora',
    alt: 'Palma de cera entre montañas cubiertas de niebla, vista desde Salento',
    author: 'Alejandro Bayer Tamayo',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Cruce_de_Cordillera_Central_-_Vista_desde_Salento_(14727917452).jpg`,
    width: 1600,
    height: 1067,
  },
  'paisaje-salento': {
    label: 'Paisaje de Salento',
    alt: 'Valle verde con colinas y bosques cerca de Salento, Quindío',
    author: 'Pedro Szekely',
    license: 'CC BY-SA 2.0',
    source: `${COMMONS}Colombia_Landscape_Near_Salento_(40291533535).jpg`,
    width: 1600,
    height: 1200,
  },
};

export const LICENSE_URLS: Record<Photo['license'], string> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.es',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/deed.es',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/deed.es',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/deed.es',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/deed.es',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
};

export const photoFocus = (key: PhotoKey): string => PHOTOS[key].focus ?? '50% 50%';
export const photoSrc = (key: PhotoKey): string => `/fotos/${key}.webp`;
export const photoSrcSet = (key: PhotoKey): string => `/fotos/${key}-720.webp 720w, /fotos/${key}.webp 1600w`;

/** Valida una clave que llega de la API (p. ej. la foto de una experiencia) contra el catálogo. */
export const asPhotoKey = (value: string | null | undefined): PhotoKey | null =>
  value && Object.hasOwn(PHOTOS, value) ? (value as PhotoKey) : null;
