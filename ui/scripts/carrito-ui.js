// src/scripts/carrito-ui.js
//
// Presentación del carrito: lee el catálogo (embebido como JSON en la
// página, ver BaseLayout.astro) y el estado del carrito (src/lib/carrito.js),
// y actualiza el DOM.
//
// IMPORTANTE (ver AgentesMaestro.md sección 1.4): el contenido del
// carrito depende de datos (nombre de producto, cantidad, precio) que
// SÍ pueden cambiar en runtime. Por eso este archivo construye el DOM con
// document.createElement + textContent, nunca con innerHTML +
// interpolación de strings. La única razón por la que otros componentes
// estáticos (Header, CartDrawer) sí usan un <script> con HTML fijo
// escrito por el desarrollador es que ese HTML no incorpora datos
// externos — aquí sí los incorpora, así que la regla aplica de lleno.

import {
  leerCarrito,
  guardarCarrito,
  agregarAlCarrito,
  cambiarCantidad,
  eliminarDelCarrito,
  contarItems,
  depurarCarrito,
  formatoCOP,
} from 'ldl-packages/core-logic/carrito.js';
// Precio de mayorista (ver userREADME.md): el precio unitario de cada
// fila del carrito y el total ya consideran la regla de mayoreo (12+
// piezas del mismo producto, sumando variantes) — toda la cuenta vive en
// pricing.js, única fuente de verdad de precios del lado del cliente.
import { calcularDetalleCarrito } from 'ldl-packages/core-logic/pricing.js';

/** @type {Array<any>} */
let productos = [];

function cargarCatalogoEmbebido() {
  const script = document.getElementById('catalogo-datos');
  if (!script) {
    console.error('No se encontró el catálogo embebido (#catalogo-datos).');
    return [];
  }
  try {
    return JSON.parse(script.textContent ?? '[]');
  } catch (error) {
    console.error('Catálogo embebido inválido:', error);
    return [];
  }
}

function obtenerProducto(productoId) {
  return productos.find((p) => p.id === productoId);
}

function crearElementoItem(item, fila) {
  const producto = obtenerProducto(item.productoId);
  if (!producto) return null;

  const li = document.createElement('div');
  li.className = 'cart-item';

  const icono = document.createElement('div');
  icono.className = `cart-item-icon bg-${producto.categoria}`;
  icono.textContent = producto.categoria === 'closets' ? '🛋️' : '🍽️';

  const info = document.createElement('div');
  info.className = 'cart-item-info';

  const nombre = document.createElement('div');
  nombre.className = 'cart-item-name';
  nombre.textContent = item.variante ? `${producto.nombre} (${item.variante})` : producto.nombre;

  const precio = document.createElement('div');
  precio.className = 'cart-item-price';
  precio.textContent = fila ? formatoCOP(fila.precioUnitario) : '';

  // Precio de mayorista (ver userREADME.md): aviso corto cuando esta
  // fila ya está siendo cobrada al precio de mayoreo, para que el
  // cliente entienda por qué el precio unitario cambió al agregar más
  // piezas del mismo producto. null si no aplica (no se agrega nada).
  const etiquetaMayoreo = fila?.enMayoreo ? document.createElement('span') : null;
  if (etiquetaMayoreo) {
    etiquetaMayoreo.className = 'cart-item-mayoreo';
    etiquetaMayoreo.textContent = 'Precio de mayoreo';
  }

  const controles = document.createElement('div');
  controles.className = 'cart-item-controls';

  const btnMenos = document.createElement('button');
  btnMenos.className = 'qty-btn';
  btnMenos.textContent = '−';
  btnMenos.setAttribute('aria-label', `Quitar una unidad de ${producto.nombre}`);
  btnMenos.addEventListener('click', () => {
    actualizarCarrito(cambiarCantidad(leerCarrito(), item.productoId, item.variante, -1));
  });

  const cantidad = document.createElement('span');
  cantidad.className = 'qty-val';
  cantidad.textContent = String(item.cantidad);

  const btnMas = document.createElement('button');
  btnMas.className = 'qty-btn';
  btnMas.textContent = '+';
  btnMas.setAttribute('aria-label', `Agregar una unidad de ${producto.nombre}`);
  btnMas.addEventListener('click', () => {
    actualizarCarrito(cambiarCantidad(leerCarrito(), item.productoId, item.variante, 1));
  });

  controles.append(btnMenos, cantidad, btnMas);
  info.append(nombre, precio);
  if (etiquetaMayoreo) info.append(etiquetaMayoreo);
  info.append(controles);

  const btnEliminar = document.createElement('button');
  btnEliminar.className = 'cart-item-remove';
  btnEliminar.textContent = '✕';
  btnEliminar.setAttribute('aria-label', `Eliminar ${producto.nombre} del carrito`);
  btnEliminar.addEventListener('click', () => {
    actualizarCarrito(eliminarDelCarrito(leerCarrito(), item.productoId, item.variante));
  });

  li.append(icono, info, btnEliminar);
  return li;
}

function renderizarCarrito() {
  const items = leerCarrito();
  const itemsEl = document.getElementById('cartItems');
  const footerEl = document.getElementById('cartFooter');
  const badge = document.getElementById('cartCount');

  const cantidadTotalItems = contarItems(items);
  if (badge) {
    badge.textContent = String(cantidadTotalItems);
    badge.classList.toggle('visible', cantidadTotalItems > 0);
  }

  if (!itemsEl || !footerEl) return;

  // Limpiar contenido previo antes de reconstruir.
  itemsEl.textContent = '';
  footerEl.textContent = '';

  if (items.length === 0) {
    const vacio = document.createElement('div');
    vacio.className = 'cart-empty';

    const icono = document.createElement('div');
    icono.className = 'cart-empty-icon';
    icono.textContent = '🛒';

    const texto = document.createElement('p');
    texto.textContent = 'Tu carrito está vacío';

    vacio.append(icono, texto);
    itemsEl.append(vacio);
    return;
  }

  const { filas, total } = calcularDetalleCarrito(items, productos);
  items.forEach((item) => {
    const fila = filas.find((f) => f.item === item);
    const el = crearElementoItem(item, fila);
    if (el) itemsEl.append(el);
  });

  const hayCotizacion = items.some((item) => obtenerProducto(item.productoId)?.requiere_cotizacion);

  if (hayCotizacion) {
    const aviso = document.createElement('p');
    aviso.className = 'cart-note';
    aviso.textContent = 'Uno o más productos requieren cotización; el total final se confirma por WhatsApp.';
    itemsEl.append(aviso);
  }

  const totalRow = document.createElement('div');
  totalRow.className = 'cart-total-row';

  const totalLabel = document.createElement('span');
  totalLabel.className = 'cart-total-label';
  totalLabel.textContent = hayCotizacion ? 'Total estimado (sin cotización)' : 'Total estimado';

  const totalVal = document.createElement('span');
  totalVal.className = 'cart-total-val';
  totalVal.textContent = formatoCOP(total);

  totalRow.append(totalLabel, totalVal);

  const btnCheckout = document.createElement('button');
  btnCheckout.className = 'btn-checkout';
  btnCheckout.textContent = 'Finalizar pedido →';
  btnCheckout.addEventListener('click', () => {
    cerrarCarrito();
    document.dispatchEvent(new CustomEvent('ldl:abrir-modal-pedido'));
  });

  const nota = document.createElement('p');
  nota.className = 'cart-note';
  nota.textContent = 'Confirmaremos precio final por WhatsApp';

  footerEl.append(totalRow, btnCheckout, nota);
}

function actualizarCarrito(nuevosItems) {
  guardarCarrito(nuevosItems);
  renderizarCarrito();
}

function abrirCarrito() {
  document.getElementById('cartDrawer')?.classList.add('open');
  document.getElementById('cartOverlay')?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function cerrarCarrito() {
  document.getElementById('cartDrawer')?.classList.remove('open');
  document.getElementById('cartOverlay')?.classList.remove('open');
  document.body.style.overflow = '';
}

// API pública mínima para que otros scripts (páginas de producto) puedan
// agregar ítems sin importar este módulo dos veces.
window.ldlCarrito = {
  agregar(productoId, variante = undefined) {
    actualizarCarrito(agregarAlCarrito(leerCarrito(), productoId, variante));
    mostrarToast('Producto agregado al carrito');
  },
  abrir: abrirCarrito,
};

function mostrarToast(mensaje) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.append(toast);
  }
  toast.textContent = mensaje;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

document.addEventListener('DOMContentLoaded', () => {
  productos = cargarCatalogoEmbebido();

  // Sin catálogo (no cargó) no se toca el carrito.
  const guardados = leerCarrito();
  const vigentes = productos.length ? depurarCarrito(guardados, productos) : guardados;
  if (vigentes.length !== guardados.length) {
    guardarCarrito(vigentes);
    mostrarToast('Quitamos del carrito productos que cambiaron. Agrégalos de nuevo.');
  }
  renderizarCarrito();

  document.getElementById('cartBtn')?.addEventListener('click', abrirCarrito);
  document.getElementById('cartClose')?.addEventListener('click', cerrarCarrito);
  document.getElementById('cartOverlay')?.addEventListener('click', cerrarCarrito);

  // Otros scripts (ej. modal-pedido.js al vaciar el carrito tras un
  // envío exitoso) modifican el carrito directamente en localStorage y
  // avisan con este evento, en vez de importar y duplicar la lógica de
  // renderizado de este archivo.
  document.addEventListener('ldl:carrito-actualizado', renderizarCarrito);
});
