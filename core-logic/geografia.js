// src/lib/geografia.js
//
// Datos geográficos del departamento del Atlántico, usados en la cascada
// de dirección del formulario de pedido (municipio -> localidad/sector ->
// barrio). Separado de la lógica de UI a propósito (ver AgentesMaestro.md,
// respuesta del propietario a la Fase 2, punto 4: "es útil por si quiero
// eliminar alguna zona después") — así, editar cobertura geográfica es
// editar solo este archivo, sin tocar componentes ni lógica de eventos.
//
// CÓMO EDITAR:
// - Para quitar un municipio de la lista de cobertura: elimina su línea
//   dentro de MUNICIPIOS (no rompe nada más, los otros objetos usan el
//   nombre como clave y simplemente no se consultan si el municipio no
//   está seleccionable).
// - Para quitar barrios de una localidad de Barranquilla: elimina
//   entradas del array correspondiente en BARRIOS_POR_LOCALIDAD.
// - Para quitar una localidad completa de Barranquilla: elimina su clave
//   en BARRIOS_POR_LOCALIDAD (y su nombre en LOCALIDADES_BARRANQUILLA).
// - Para quitar el listado detallado de un municipio con sectores propios
//   (que vuelve a campo de texto libre automáticamente): elimina su clave
//   en SECTORES_POR_MUNICIPIO.

export const MUNICIPIOS = {
  'Área Metropolitana': ['Barranquilla', 'Soledad', 'Galapa', 'Puerto Colombia'],
};

export const LOCALIDADES_BARRANQUILLA = [
  'Riomar',
  'Norte-Centro Histórico',
  'Metropolitana',
  'Suroriente',
  'Suroccidente',
];

export const BARRIOS_POR_LOCALIDAD = {
  Riomar: ['Adela de Char','Altos de Riomar','Altos del Limón','Altos del Prado','Andalucía','Buenavista','El Castillo','El Limoncito','El Poblado','La Castellana','La Floresta','Las Flores','Las Tres Avemarías','San Marino','San Salvador','San Vicente','Santa Mónica','Villa Campestre','Villa Carolina','Villa del Este','Villa Santos'],
  'Norte-Centro Histórico': ['Barrio Abajo','Bellavista','Boston','Campo Alegre','Centro','Ciudad Jardín','El Boliche','El Golf','El Porvenir','El Recreo','El Rosario','Granadillo','La Bendición de Dios','La Campiña','La Concepción','La Felicidad','Las Colinas','Las Delicias','Las Mercedes','Los Nogales','Lucero','Montecristo','Nuevo Horizonte','Parque Rosado','San Francisco','Villa Country','Villa Tarel','Villanueva','Zona Industrial Vía 40'],
  Metropolitana: ['7 de Abril','Buenos Aires','Carrizal','Cevillar','Ciudadela 20 de Julio','El Santuario','La Sierrita','La Victoria','Las Américas','Las Cayenas','Las Gardenias','Las Granjas','Los Continentes','Los Girasoles','Santa María','Santo Domingo de Guzmán','Villa San Carlos'],
  Suroriente: ['Atlántico','Bella Arena','Chiquinquirá','El Campito','El Milagro','El Valle','José Antonio Galán','La Alboraya','La Chinita','La Magdalena','La Victoria','Las Nieves','Las Palmas','Las Palmeras','Los Laureles','Los Trupillos','Primero de Mayo','Rebolo','San Nicolás','Santa Elena','Simón Bolívar','Universal I','Universal II','Villa Blanca','Villa del Carmen','Zona Franca'],
  Suroccidente: ['Alfonso López','Boyacá','California','Ciudad Modesto','El Carmen','El Pueblo','El Romance','Evaristo Sourdis','Hipódromo','Kennedy','La Ceiba','La Cordialidad','La Cuchilla de Villate','La Libertad','La Manga','La Pradera','Las Estrellas','Las Malvinas','Las Terrazas','Lipaya','Loma Fresca','Los Andes','Los Olivos I','Los Olivos II','Los Pinos','Los Rosales','Me Quejo','Montes','Nueva Colombia','Nueva Granada','Olaya Herrera','Pasadena','Por Fin','San Felipe','San Isidro','San José','San Roque','Santa Elena','Siape','Tayrona','Villa Kennedy','Villa Rosario'],
};

// Municipios (distintos de Barranquilla) que tienen lista propia de
// sectores/barrios conocidos. Si un municipio de MUNICIPIOS no aparece
// aquí, el formulario cae automáticamente a un campo de texto libre.
export const SECTORES_POR_MUNICIPIO = {
  Soledad: ['Centro','Villa Estadio','La Paz','Los Robles','El Oasis','Ciudadela Metropolitana','Las Gardenias','Ciudad Caribe','Los Almendros','Los Pinos','Villa Marbella','Ferrocarril','Las Margaritas','San José','San Miguel','Villa del Rey'],
  'Puerto Colombia': ['Centro','El Pueblito','Pradomar','Sabanilla','Salgar','Los Uvos','Barrio Nuevo'],
  Galapa: ['Centro','La Manga','Los Olivos','La Esperanza'],
};

/** Lista plana de todos los municipios, en el mismo orden que MUNICIPIOS. */
export function listarMunicipios() {
  return Object.values(MUNICIPIOS).flat();
}

/**
 * Determina qué "modo" de barrio/sector aplica para un municipio dado.
 * - 'localidad': el municipio es Barranquilla, usa LOCALIDADES + BARRIOS_POR_LOCALIDAD.
 * - 'sector': el municipio tiene lista propia en SECTORES_POR_MUNICIPIO.
 * - 'libre': no hay lista conocida, el formulario debe pedir texto libre.
 * - 'ninguno': no se seleccionó municipio todavía.
 */
export function modoBarrioParaMunicipio(municipio) {
  if (!municipio) return 'ninguno';
  if (municipio === 'Barranquilla') return 'localidad';
  if (SECTORES_POR_MUNICIPIO[municipio]) return 'sector';
  return 'libre';
}

/**
 * ÍNDICE DE DIRECCIONES BUSCABLES (ver userREADME.md — buscador general
 * de dirección en el formulario de pedido de picadeditos.lundelimo.store).
 *
 * Aplana TODA la geografía cubierta en una sola lista de entradas
 * buscables, cada una con su etiqueta visible ("Municipio-Barrio" o
 * "Municipio-Localidad-Barrio", según el modo del municipio — nunca se
 * muestra la palabra "localidad"/"barrio"/"sector" en sí, solo los
 * valores) y los campos ya resueltos para autocompletar el formulario al
 * elegirla.
 *
 * - Barranquilla (modo 'localidad'): una entrada por cada combinación
 *   localidad+barrio -> "Barranquilla-<Localidad>-<Barrio>".
 * - Municipios con lista propia (modo 'sector', ej. Soledad): una
 *   entrada por sector/barrio -> "<Municipio>-<Sector>".
 * - Municipios sin lista conocida (modo 'libre'): una sola entrada para
 *   el municipio solo -> "<Municipio>" (no hay barrio que buscar; el
 *   formulario sigue pidiendo el campo de texto libre tal como ya hace).
 *
 * No incluye nada de tarifas de flete (ver fletes.js) — es solo un
 * índice de direcciones, para no mezclar dos responsabilidades.
 */
export function listarDireccionesIndexables() {
  const entradas = [];

  for (const municipio of listarMunicipios()) {
    const modo = modoBarrioParaMunicipio(municipio);

    if (modo === 'localidad') {
      for (const localidad of LOCALIDADES_BARRANQUILLA) {
        for (const barrio of BARRIOS_POR_LOCALIDAD[localidad] ?? []) {
          entradas.push({
            etiqueta: `${municipio}-${localidad}-${barrio}`,
            municipio,
            localidad,
            barrio,
          });
        }
      }
    } else if (modo === 'sector') {
      for (const sector of SECTORES_POR_MUNICIPIO[municipio] ?? []) {
        entradas.push({
          etiqueta: `${municipio}-${sector}`,
          municipio,
          localidad: '',
          barrio: sector,
        });
      }
    } else {
      // 'libre': no hay barrio/sector conocido, solo el municipio.
      entradas.push({ etiqueta: municipio, municipio, localidad: '', barrio: '' });
    }
  }

  return entradas;
}
