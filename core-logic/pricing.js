// packages/core-logic/src/pricing.js
//
// Cálculo del precio unitario efectivo de cada ítem del carrito,
// incluyendo la regla de "precio de mayorista" (ver userREADME.md,
// sección de decisiones de picadeditos.lundelimo.store):
//
// Un producto pasa a su precio_mayorista cuando la SUMA de unidades de
// ESE MISMO producto (sumando TODAS sus variantes — talla, sabor, etc.,
// sin distinguir) en el carrito llega a UMBRAL_MAYOREO (12) o más. El
// conteo es individual por producto: tener 12 piezas de un producto no
// afecta el precio de ningún otro producto en el mismo carrito.
//
// Esta es la ÚNICA función de precio del lado del cliente — carrito.js,
// carrito-ui.js, modal-pedido.js y la página de producto la consumen en
// vez de repetir la cuenta cada uno por su lado.
//
// IMPORTANTE: esta misma regla se reimplementa en el backend (Rust) al
// calcular el precio real de un pedido — el precio final nunca se confía
// desde el cliente (ver Arquitectura_maestra sección 4). Si esta regla
// cambia aquí, debe cambiar también en backend/src/pricing.rs.

import { calcularAjusteDesdeTextoVariante } from './variantes.js';
import { UMBRAL_MAYOREO } from './filtros-catalogo.js';

export { UMBRAL_MAYOREO };

/**
 * Suma de cantidades por productoId, sin importar la variante.
 * @returns {Map<string, number>}
 */
export function cantidadPorProducto(items) {
  const mapa = new Map();
  for (const item of items ?? []) {
    mapa.set(item.productoId, (mapa.get(item.productoId) ?? 0) + item.cantidad);
  }
  return mapa;
}

/** ¿Esta cantidad (ya sumada entre variantes de un mismo producto) activa el mayoreo? */
export function cumpleMayoreo(cantidadTotalProducto) {
  return cantidadTotalProducto >= UMBRAL_MAYOREO;
}

/**
 * Precio unitario efectivo de un ítem ya en el carrito.
 * - `textoVariante`: el texto guardado en el ítem (ej. "sabor: fresa"), o undefined.
 * - `cantidadTotalProducto`: cantidad total de ESE producto en el carrito (todas sus variantes sumadas).
 *
 * Si el producto no tiene precio_mayorista configurado (null/undefined),
 * nunca se activa el mayoreo para él así se cumpla la cantidad — evita
 * vender más barato por un dato incompleto en vez de un precio real 0.
 */
export function precioUnitarioEfectivo(producto, textoVariante, cantidadTotalProducto) {
  const ajuste = calcularAjusteDesdeTextoVariante(producto, textoVariante);
  const activaMayoreo = cumpleMayoreo(cantidadTotalProducto) && producto.precio_mayorista != null;
  const base = activaMayoreo ? producto.precio_mayorista : producto.precio_base ?? 0;
  return { precioUnitario: base + ajuste, enMayoreo: activaMayoreo };
}

/**
 * Detalle completo del carrito: una fila enriquecida por ítem (producto,
 * cantidad, precio unitario ya resuelto, subtotal, si esa fila está en
 * mayoreo) y el total general en COP. Productos con requiere_cotizacion
 * se excluyen del total (no deberían estar en el carrito, pero por
 * seguridad se excluyen si aparecieran — misma regla que carrito.js).
 */
export function calcularDetalleCarrito(items, productos) {
  const cantidades = cantidadPorProducto(items);
  let total = 0;
  const filas = [];

  for (const item of items ?? []) {
    const producto = productos.find((p) => p.id === item.productoId);
    if (!producto || producto.requiere_cotizacion) continue;

    const cantidadTotalProducto = cantidades.get(item.productoId) ?? item.cantidad;
    const { precioUnitario, enMayoreo } = precioUnitarioEfectivo(
      producto,
      item.variante,
      cantidadTotalProducto
    );
    const subtotal = precioUnitario * item.cantidad;
    total += subtotal;

    filas.push({ item, producto, precioUnitario, subtotal, enMayoreo });
  }

  return { filas, total };
}

/**
 * ¿Este producto está actualmente en mayoreo, considerando lo que YA hay
 * en el carrito? Para la página de producto (mostrar precio de mayoreo /
 * insignia dorada antes de agregar una nueva unidad) — ver userREADME.md.
 */
export function productoEstaEnMayoreoSegunCarrito(items, productoId) {
  const cantidad = cantidadPorProducto(items).get(productoId) ?? 0;
  return cumpleMayoreo(cantidad);
}
