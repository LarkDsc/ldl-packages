// src/lib/variantes.js
//
// Manejo de variantes de producto (ver AgentesMaestro.md, ajuste
// posterior a subcategorías: "¿cómo selecciona el cliente estas
// variantes?"). Decisión de arquitectura (Opción A, deuda técnica
// aceptada explícitamente por el propietario):
//
// - Cada `tipo` de variante (talla, color, tamaño_porcion) se trata como
//   un eje INDEPENDIENTE de selección — se asume que todas las
//   combinaciones entre tipos distintos son válidas. Esto es correcto
//   para comida (un solo tipo) pero es una simplificación deliberada
//   para ropa (varios tipos): el modelo actual no puede expresar "talla
//   M en azul sí existe pero talla M en blanco no". Se revisa al migrar
//   a base de datos (Fase 7), donde combinaciones explícitas con su
//   propio stock son más naturales de modelar.
// - DEUDA TÉCNICA ADICIONAL (anotada por el propietario): si un tipo de
//   variante llega a stock 0 en todas sus opciones, o le queda una sola
//   opción disponible, la UI de selección obligatoria puede comportarse
//   de forma confusa (forzar una "elección" trivial o vacía). No
//   resuelto todavía — revisar junto con lo anterior en Fase 7.

/**
 * Agrupa el array plano `variantes` de un producto por su campo `tipo`.
 * Devuelve un array de grupos, en el orden en que cada tipo aparece por
 * primera vez en los datos (no alfabético, para respetar el orden que el
 * propietario dio en el JSON).
 *
 * @returns {Array<{tipo: string, opciones: Array<{valor: string, precio_ajuste: number, stock: number|null}>}>}
 */
export function agruparVariantesPorTipo(variantes) {
  const orden = [];
  const grupos = new Map();

  for (const variante of variantes ?? []) {
    if (!grupos.has(variante.tipo)) {
      grupos.set(variante.tipo, []);
      orden.push(variante.tipo);
    }
    grupos.get(variante.tipo).push({
      valor: variante.valor,
      precio_ajuste: variante.precio_ajuste,
      stock: variante.stock,
    });
  }

  return orden.map((tipo) => ({ tipo, opciones: grupos.get(tipo) }));
}

/**
 * ¿Este producto necesita que el cliente elija variantes antes de
 * agregarlo al carrito? Solo es así si tiene 1 o más tipos de variante
 * — un producto sin `variantes` (o con array vacío) se agrega directo.
 */
export function requiereSeleccionDeVariantes(producto) {
  return agruparVariantesPorTipo(producto.variantes).length > 0;
}

/**
 * ¿La selección actual (Map tipo -> valor elegido) cubre TODOS los tipos
 * de variante del producto? Ver decisión del propietario: se bloquea el
 * agregado hasta elegir un valor de cada tipo presente.
 */
export function seleccionCompleta(producto, seleccionActual) {
  const grupos = agruparVariantesPorTipo(producto.variantes);
  return grupos.every((grupo) => seleccionActual.has(grupo.tipo) && seleccionActual.get(grupo.tipo));
}

/**
 * Texto legible de la combinación elegida, con el nombre del tipo
 * incluido (decisión explícita del propietario: "talla: S, color: azul"
 * en vez de solo "S, azul"). El orden sigue el de agruparVariantesPorTipo
 * (mismo orden del JSON), no el orden de inserción en el Map.
 */
export function construirTextoVariante(producto, seleccionActual) {
  const grupos = agruparVariantesPorTipo(producto.variantes);
  return grupos
    .filter((grupo) => seleccionActual.has(grupo.tipo))
    .map((grupo) => `${grupo.tipo}: ${seleccionActual.get(grupo.tipo)}`)
    .join(', ');
}

/**
 * Suma de precio_ajuste de todos los valores elegidos en la selección
 * actual, para sumar sobre precio_base al mostrar el precio final.
 */
export function calcularAjustePrecioVariantes(producto, seleccionActual) {
  const grupos = agruparVariantesPorTipo(producto.variantes);
  let total = 0;
  for (const grupo of grupos) {
    const valorElegido = seleccionActual.get(grupo.tipo);
    if (!valorElegido) continue;
    const opcion = grupo.opciones.find((o) => o.valor === valorElegido);
    if (opcion) total += opcion.precio_ajuste;
  }
  return total;
}

/**
 * BUG CORREGIDO (ver AgentesMaestro.md, reporte del propietario:
 * "precio_ajuste no afecta el total del carrito"). Una vez un producto
 * entra al carrito, ya no tenemos el Map de selección original — solo
 * el texto ya formateado por construirTextoVariante(), ej.
 * "talla: M, color: blanco". El código de carrito.js/modal-pedido.js/
 * carrito-ui.js intentaba buscar una variante cuyo `valor` fuera IGUAL
 * a ese texto completo, que nunca existe así en el array `variantes`
 * (solo existen "M" y "blanco" por separado) — el ajuste terminaba
 * siempre en 0 para productos con más de un tipo de variante.
 *
 * Esta función recibe el texto ya guardado y encuentra, para cada
 * opción de variante del producto, si su `valor` aparece mencionado en
 * ese texto — sumando su precio_ajuste si es así. No se re-parsea el
 * formato "tipo: valor" con una expresión regular frágil: en cambio, se
 * compara cada valor real conocido contra el texto, que es más robusto
 * ante cambios de formato futuros.
 */
export function calcularAjusteDesdeTextoVariante(producto, textoVariante) {
  if (!textoVariante) return 0;
  const grupos = agruparVariantesPorTipo(producto.variantes);
  let total = 0;
  for (const grupo of grupos) {
    for (const opcion of grupo.opciones) {
      // Se compara como "segmento delimitado" (precedido de ": " y
      // seguido de "," o fin de texto) para evitar falsos positivos si
      // un valor de variante fuera substring de otro (ej. "S" dentro de
      // "S2" si existiera).
      const patron = new RegExp(`:\\s*${escaparRegExp(opcion.valor)}\\s*(,|$)`);
      if (patron.test(textoVariante)) {
        total += opcion.precio_ajuste;
        break; // ya sumado este grupo, no seguir revisando otras opciones del mismo tipo
      }
    }
  }
  return total;
}

function escaparRegExp(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Busca, dentro de las variantes del producto, la opción exacta
 * (tipo + valor) y devuelve su array `imagenes` si lo tiene, o undefined
 * si esa opción no tiene imágenes propias.
 */
function obtenerImagenesDeOpcion(producto, tipo, valor) {
  const opcion = (producto.variantes ?? []).find((v) => v.tipo === tipo && v.valor === valor);
  return opcion?.imagenes?.length > 0 ? opcion.imagenes : undefined;
}

/**
 * Resuelve qué imágenes mostrar dado el producto y el orden en que el
 * cliente fue seleccionando valores de variante (ver ajuste posterior a
 * variantes: "imágenes por variante"). Regla acordada con el
 * propietario: "gana el cambio más reciente CON imagen propia, sin
 * importar de qué tipo de variante venga" — si el valor seleccionado más
 * recientemente no trae imagen propia, se conserva la última que sí la
 * tenía (no se vuelve al defecto solo porque la selección más reciente
 * carezca de imagen).
 *
 * @param {object} producto
 * @param {Array<{tipo: string, valor: string}>} historialSelecciones -
 *   selecciones en el ORDEN en que ocurrieron (la más reciente al final).
 * @returns {string[]} el array de imágenes a mostrar (el del producto,
 *   por defecto, si ninguna selección trae imágenes propias).
 */
export function resolverImagenesSegunSeleccion(producto, historialSelecciones) {
  // Recorremos de más reciente a más antigua; la primera que tenga
  // imágenes propias gana, sin importar su tipo.
  for (let i = historialSelecciones.length - 1; i >= 0; i--) {
    const { tipo, valor } = historialSelecciones[i];
    const imagenes = obtenerImagenesDeOpcion(producto, tipo, valor);
    if (imagenes) return imagenes;
  }
  return producto.imagenes ?? [];
}
