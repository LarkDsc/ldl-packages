// src/lib/fletes.js
//
// Tarifas de flete que se cobran al COMPRADOR, por zona de entrega.
// Complementa a geografia.js (no se modifica ni se duplica su lógica): los
// nombres de localidades, municipios, sectores y barrios deben coincidir
// EXACTAMENTE con los de ese archivo (tildes y mayúsculas incluidas).
//
// CRITERIOS
// - La lista del mensajero es lo que nos cobran a nosotros; las tarifas de
//   este archivo son lo que se cobra al comprador. Nunca se redondea hacia
//   abajo: ningún barrio queda por debajo de su precio en la lista.
// - Tarifa mínima: $5.000 (FLETE_MINIMO). Lo que en la lista era menor se subió.
// - Cada zona (localidad de Barranquilla o municipio) tiene una tarifa base en
//   FLETE_BASE. Un barrio solo aparece en FLETE_EXCEPCIONES si su precio en la
//   lista es MAYOR que la base (para no perder dinero) o más de un 25 % MENOR
//   (diferencia grande). Las diferencias menores se redondean hacia arriba a la base.
// - Los barrios de geografia.js que no están en la lista toman la base de su
//   zona (ver el listado al final del archivo, por si quieres confirmarlos).
// - Ubicaciones de la lista que no existen en geografia.js se ignoraron
//   (geografia.js manda).
//
// CÓMO EDITAR
// - Cambiar la tarifa de toda una zona: edita su valor en FLETE_BASE.
// - Cambiar un barrio o sector: agrégalo, edítalo o quítalo en
//   FLETE_EXCEPCIONES[zona].
// - Zona nueva en geografia.js: agrega su tarifa en FLETE_BASE y corre
//   validarFletes() para revisar que todo siga cuadrando.
// - null en FLETE_BASE = tarifa pendiente: calcularFlete() devuelve null y el
//   formulario debe manejarlo (p. ej. mostrar "flete por confirmar").

import {
  LOCALIDADES_BARRANQUILLA,
  BARRIOS_POR_LOCALIDAD,
  SECTORES_POR_MUNICIPIO,
  listarMunicipios,
} from './geografia.js';

export const FLETE_MINIMO = 5000;

// Tarifa base por zona. Zona = localidad (Barranquilla) o municipio (resto).
export const FLETE_BASE = {
  // Barranquilla, por localidad
  Riomar: 10000,
  'Norte-Centro Histórico': 10000,
  Metropolitana: 8000,
  Suroriente: 8000,
  Suroccidente: 7000,
  // Otros municipios
  Soledad: 12000,
  Galapa: 15000, // la lista no trae precios de Galapa; tarifa indicada por el propietario
  'Puerto Colombia': 15000, // ídem
};

// Excepciones por zona -> barrio/sector. Solo lo que se aparta de la base.
export const FLETE_EXCEPCIONES = {
  Riomar: {
    'Adela de Char': 12000,
    'Villa Campestre': 12000,
    // Redondeado a la base: Villa Santos (lista 8000).
  },
  'Norte-Centro Histórico': {
    'El Boliche': 12000,
    'Campo Alegre': 6000,
    'Las Colinas': 7000,
    // Redondeados a la base (lista 8000): Ciudad Jardín, El Recreo, Granadillo,
    // Las Delicias, Las Mercedes, Lucero, San Francisco.
  },
  Metropolitana: {
    // Sin excepciones. Redondeados a la base: los de 7000 y La Sierrita (6000).
  },
  Suroriente: {
    'Atlántico': 10000,
    // Redondeado a la base: El Valle (lista 6000).
  },
  Suroccidente: {
    'Hipódromo': 12000,
    'San Roque': 10000,
    'Siape': 10000,
    'Alfonso López': 8000,
    'El Carmen': 8000,
    'Los Andes': 8000,
    'San Isidro': 8000,
    'Nueva Granada': 8000, // en la lista queda dentro del bloque de 8000 (el "7000" siguiente abre otro bloque)
    'Ciudad Modesto': 5000, // lista 4000, subido al mínimo
    'Evaristo Sourdis': 5000,
    'Las Estrellas': 5000,
    'Las Malvinas': 5000,
    'Lipaya': 5000,
    'Loma Fresca': 5000,
    // Redondeados a la base (lista 6000): El Pueblo, El Romance,
    // La Cuchilla de Villate, La Manga, La Pradera, Las Terrazas,
    // Los Olivos I y II, Por Fin, Villa Rosario.
  },
  Soledad: {
    // Sin excepciones. Ciudadela Metropolitana, Villa del Rey y Ferrocarril
    // están en la lista a 12000 y todo el municipio toma esa tarifa.
  },
};

// BARRIOS SIN PRECIO EN LA LISTA (toman la base de su zona; confirmar cuando se pueda)
// - Norte-Centro Histórico (1): La Bendición de Dios.
// - Metropolitana (2): La Victoria, Los Continentes.
// - Suroriente (21 de 26): El Milagro, José Antonio Galán, La Alboraya,
//   La Chinita, La Magdalena, La Victoria, Las Nieves, Las Palmas, Las Palmeras,
//   Los Laureles, Los Trupillos, Primero de Mayo, Rebolo, San Nicolás,
//   Santa Elena, Simón Bolívar, Universal I, Universal II, Villa Blanca,
//   Villa del Carmen, Zona Franca.
// - Suroccidente (11): Boyacá, La Libertad, Los Rosales, Me Quejo, Montes,
//   Pasadena, San Felipe, San José, Santa Elena, Tayrona, Villa Kennedy.
// - Soledad (9): Villa Estadio, Los Robles, El Oasis, Ciudad Caribe,
//   Los Almendros, Villa Marbella, Las Margaritas, San José, San Miguel.
// - Galapa (4) y Puerto Colombia (7): ningún sector está en la lista; todos
//   toman 15000, la tarifa indicada por el propietario para esos municipios.
// - Nombres repetidos entre Barranquilla y Soledad (Centro, La Paz, Las Gardenias,
//   Los Pinos): el precio de la lista es el de Barranquilla (Centro, Las Gardenias
//   y Los Pinos, en su localidad). La Paz de Barranquilla no está en geografia.js,
//   así que ese precio de la lista no se usa. Los sectores homónimos de Soledad
//   cobran la tarifa de Soledad (12000).

const propio = (obj, clave) =>
  obj && Object.prototype.hasOwnProperty.call(obj, clave) ? obj[clave] : undefined;

/**
 * Flete (COP) a cobrar por una dirección.
 * - Barranquilla: pasa `localidad` y `barrio`.
 * - Otros municipios: pasa `sector` (el sector elegido o escrito).
 * Si el barrio/sector no tiene excepción (o es texto libre), devuelve la base
 * de la zona. Devuelve null si la zona no tiene tarifa todavía o falta el dato.
 */
export function calcularFlete({ municipio, localidad, barrio, sector } = {}) {
  if (!municipio) return null;
  const esBarranquilla = municipio === 'Barranquilla';
  const zona = esBarranquilla ? localidad : municipio;
  const lugar = esBarranquilla ? barrio : sector;
  if (!zona) return null;

  const base = propio(FLETE_BASE, zona);
  if (base == null) return null;

  const excepcion = lugar ? propio(propio(FLETE_EXCEPCIONES, zona), lugar) : undefined;
  return Math.max(excepcion ?? base, FLETE_MINIMO);
}

/**
 * Revisa que este archivo siga cuadrando con geografia.js. Útil después de
 * editar cualquiera de los dos. Devuelve { errores, pendientes } (arrays de texto).
 */
export function validarFletes() {
  const errores = [];
  const pendientes = [];

  const zonas = [
    ...LOCALIDADES_BARRANQUILLA,
    ...listarMunicipios().filter((m) => m !== 'Barranquilla'),
  ];
  for (const zona of zonas) {
    const base = propio(FLETE_BASE, zona);
    if (base === undefined) errores.push(`Falta la tarifa base de "${zona}".`);
    else if (base === null) pendientes.push(`"${zona}" no tiene tarifa todavía.`);
    else if (base < FLETE_MINIMO) errores.push(`La base de "${zona}" es menor al mínimo.`);
  }

  for (const [zona, lista] of Object.entries(FLETE_EXCEPCIONES)) {
    const barrios = propio(BARRIOS_POR_LOCALIDAD, zona) ?? propio(SECTORES_POR_MUNICIPIO, zona);
    if (!barrios) {
      errores.push(`Hay excepciones para "${zona}", que ya no está en geografia.js (puedes borrarlas).`);
      continue;
    }
    for (const [barrio, precio] of Object.entries(lista)) {
      if (!barrios.includes(barrio)) {
        errores.push(`"${barrio}" (${zona}) ya no está en geografia.js (puedes borrar la excepción).`);
      }
      if (precio < FLETE_MINIMO) errores.push(`"${barrio}" (${zona}) está por debajo del mínimo.`);
    }
  }

  return { errores, pendientes };
}
