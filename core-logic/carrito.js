// src/lib/carrito.js
//
// Estado del carrito de compras. Este módulo NO toca el DOM — solo
// gestiona datos y persistencia (localStorage, igual que el prototipo
// original; ver AgentesMaestro.md, respuesta del propietario a la Fase 2,
// punto 6: localStorage se mantiene por ahora). La manipulación del DOM
// vive en los componentes/scripts que consumen este módulo, para no
// mezclar estado con presentación.
//
// NOTA IMPORTANTE sobre requiere_cotizacion (ver AgentesMaestro.md
// sección 2): un producto que requiere cotización NUNCA debe agregarse
// al carrito con un total calculado — esa regla de negocio se aplica en
// la UI (el botón "Agregar al carrito" no debe existir para esos
// productos; ver ProductCard.astro), no aquí. Este módulo asume que solo
// llegan productos sin requiere_cotizacion. Si en el futuro se permite
// agregar productos de cotización al carrito, esta función debe revisar
// ese campo explícitamente antes de sumar al total.

import { calcularDetalleCarrito } from './pricing.js';
import { variantesDesdeTexto } from './variantes.js';

const CLAVE_STORAGE = 'ldl_carrito';

/**
 * @typedef {object} ItemCarrito
 * @property {string} productoId
 * @property {number} cantidad
 * @property {string} [variante] - descripción legible de la variante elegida, si aplica
 */

/** Lee el carrito actual desde localStorage. Devuelve [] si no hay nada o si falla. */
export function leerCarrito() {
  try {
    const raw = localStorage.getItem(CLAVE_STORAGE);
    if (!raw) return [];
    const datos = JSON.parse(raw);
    if (!Array.isArray(datos)) return [];
    // Lo guardado en el navegador puede venir dañado o de otra versión.
    return datos.filter(
      (item) =>
        typeof item?.productoId === 'string' &&
        Number.isInteger(item.cantidad) &&
        item.cantidad > 0 &&
        (item.variante === undefined || typeof item.variante === 'string')
    );
  } catch (error) {
    console.error('No se pudo leer el carrito de localStorage:', error);
    return [];
  }
}

/** Persiste el carrito completo en localStorage. */
export function guardarCarrito(items) {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(items));
    return true;
  } catch (error) {
    console.error('No se pudo guardar el carrito en localStorage:', error);
    return false;
  }
}

/**
 * Quita lo que ya no se puede pedir: productos borrados o agotados, y
 * opciones que cambiaron, se agotaron o nunca se eligieron. El servidor
 * rechazaría el pedido completo si llegaran, y sin esto quedaban en el
 * contador sin poder quitarse.
 */
export function depurarCarrito(items, productos) {
  return items.filter((item) => {
    const producto = productos.find((p) => p.id === item.productoId);
    if (!producto || producto.disponible === false) return false;
    if (item.variante) {
      const elegidas = variantesDesdeTexto(producto, item.variante);
      return elegidas !== null && !elegidas.some((v) => v.stock === 0);
    }
    return producto.requiere_cotizacion || !(producto.variantes ?? []).length;
  });
}

/** Agrega una unidad de un producto (o lo crea con cantidad 1 si no existía). */
export function agregarAlCarrito(items, productoId, variante = undefined) {
  const existente = items.find(
    (item) => item.productoId === productoId && item.variante === variante
  );
  if (existente) {
    return items.map((item) =>
      item === existente ? { ...item, cantidad: item.cantidad + 1 } : item
    );
  }
  return [...items, { productoId, cantidad: 1, variante }];
}

/** Cambia la cantidad de un ítem; lo elimina si la cantidad resultante es <= 0. */
export function cambiarCantidad(items, productoId, variante, delta) {
  return items
    .map((item) => {
      if (item.productoId !== productoId || item.variante !== variante) return item;
      return { ...item, cantidad: item.cantidad + delta };
    })
    .filter((item) => item.cantidad > 0);
}

/** Elimina un ítem del carrito. */
export function eliminarDelCarrito(items, productoId, variante) {
  return items.filter(
    (item) => !(item.productoId === productoId && item.variante === variante)
  );
}

/** Suma de cantidades (para el badge del carrito). */
export function contarItems(items) {
  return items.reduce((total, item) => total + item.cantidad, 0);
}

/**
 * Calcula el total en COP dado el carrito y el catálogo completo de
 * productos (para resolver precio_base/precio_mayorista + precio_ajuste
 * de variantes). Productos con requiere_cotizacion=true no deberían
 * estar en el carrito, pero por seguridad se excluyen del total si
 * aparecieran.
 *
 * DESDE EL AJUSTE DE PRECIO DE MAYORISTA (ver userREADME.md): el cálculo
 * real de precio por ítem (incluida la regla de mayoreo — 12+ piezas del
 * MISMO producto, sin importar la variante) vive ahora en pricing.js;
 * esta función es un envoltorio fino que conserva su firma original para
 * no romper a quien ya la use.
 */
export function calcularTotal(items, productos) {
  return calcularDetalleCarrito(items, productos).total;
}

export function formatoCOP(numero) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(numero);
}

// ─── Borrador del formulario de pedido ───
//
// Persistencia local (en el navegador del propio cliente) de los datos
// de contacto/entrega que el cliente escribe, para no obligarlo a
// re-escribir todo cada vez que reabre el modal. Esto NO es una
// recolección nueva de datos por parte del negocio (sección 1.2 del
// AgentesMaestro.md) — el dato nunca sale del navegador del cliente ni
// se envía a ningún servidor propio; es equivalente a que el navegador
// recuerde lo que el propio usuario escribió.
//
// El checkbox de autorización de tratamiento de datos NUNCA se
// precarga / persiste marcado: cada envío debe confirmarse de forma
// consciente en el momento, no heredarse de una sesión anterior.

const CLAVE_BORRADOR = 'ldl_borrador_pedido';

/**
 * Campos del formulario que sí se persisten. Deliberadamente no incluye
 * autorizaTratamientoDatos (ver nota arriba).
 */
const CAMPOS_BORRADOR = [
  'nombreCliente',
  'telefonoCliente',
  'municipio',
  'localidad',
  'barrioSelect',
  'barrioTexto',
  'direccion',
  'apto',
  'referencia',
  'metodoEntregaPago',
  'horarioPreferido',
];

/** Lee el borrador guardado. Devuelve {} si no hay nada o si falla. */
export function leerBorradorPedido() {
  try {
    const raw = localStorage.getItem(CLAVE_BORRADOR);
    if (!raw) return {};
    const datos = JSON.parse(raw);
    if (typeof datos !== 'object' || datos === null) return {};
    return datos;
  } catch (error) {
    console.error('No se pudo leer el borrador del pedido:', error);
    return {};
  }
}

/** Guarda el borrador, filtrando solo los campos permitidos. */
export function guardarBorradorPedido(datos) {
  try {
    const filtrado = {};
    CAMPOS_BORRADOR.forEach((campo) => {
      if (datos[campo] !== undefined) filtrado[campo] = datos[campo];
    });
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(filtrado));
    return true;
  } catch (error) {
    console.error('No se pudo guardar el borrador del pedido:', error);
    return false;
  }
}
