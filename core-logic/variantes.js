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
 * Variantes que nombra el texto guardado en el carrito ("talla: M, color:
 * blanco"), o null si ya no coincide exactamente con las del producto
 * (falta un tipo, sobra uno o alguna opción dejó de existir).
 *
 * Se comparan las variantes reales contra el texto, en vez de cortarlo por
 * comas, porque un valor puede llevar comas ("queso, jamón"). Es la misma
 * regla que aplica backend/src/pricing.rs: si cambia aquí, cambia allá.
 */
export function variantesDesdeTexto(producto, textoVariante) {
  const variantes = producto.variantes ?? [];
  const buscar = (resto, elegidas) => {
    for (const variante of variantes) {
      if (elegidas.some((e) => e.tipo === variante.tipo)) continue;
      const prefijo = `${variante.tipo}: ${variante.valor}`;
      if (!resto.startsWith(prefijo)) continue;
      const sigue = resto.slice(prefijo.length);
      const lista = [...elegidas, variante];
      if (sigue === '') return lista;
      if (sigue.startsWith(', ')) {
        const completa = buscar(sigue.slice(2), lista);
        if (completa) return completa;
      }
    }
    return null;
  };

  const elegidas = buscar(String(textoVariante ?? ''), []);
  const tipos = new Set(variantes.map((v) => v.tipo));
  return elegidas && elegidas.length === tipos.size ? elegidas : null;
}

/** Suma de precio_ajuste de las opciones nombradas en el texto del carrito. */
export function calcularAjusteDesdeTextoVariante(producto, textoVariante) {
  if (!textoVariante) return 0;
  const elegidas = variantesDesdeTexto(producto, textoVariante) ?? [];
  return elegidas.reduce((total, v) => total + v.precio_ajuste, 0);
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
