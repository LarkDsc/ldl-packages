// src/scripts/panel-variantes.js
//
// Panel de selección de variantes al agregar desde tarjetas (catálogo,
// carrusel, home). Ver AgentesMaestro.md: el carrito NO debe recibir
// nada si el usuario cierra el panel sin confirmar.
//
// Intercepta clicks en [data-agregar-carrito] en fase de CAPTURA (mismo
// patrón que producto/[id].astro) para decidir, antes que
// product-card.js, si el producto necesita selección de variantes. Si
// no las necesita, deja pasar el evento sin tocarlo (product-card.js lo
// agrega directo, comportamiento sin cambios). Si las necesita, detiene
// el evento y abre este panel en su lugar.
//
// El contenido del panel se construye con document.createElement +
// textContent (ver AgentesMaestro.md sección 1.4) porque depende de
// datos de producto que cambian en runtime — nunca innerHTML con
// interpolación de strings.

import {
  agruparVariantesPorTipo,
  requiereSeleccionDeVariantes,
  seleccionCompleta,
  construirTextoVariante,
} from 'ldl-packages/core-logic/variantes.js';

let catalogo = [];
let productoActual = null;
let seleccionActual = new Map();

function cargarCatalogoEmbebido() {
  const script = document.getElementById('catalogo-datos');
  if (!script) return [];
  try {
    return JSON.parse(script.textContent ?? '[]');
  } catch {
    return [];
  }
}

function crearBotonOpcion(tipo, opcion) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'selector-variante__opcion';
  boton.dataset.tipoVariante = tipo;
  boton.dataset.valorVariante = opcion.valor;

  let texto = opcion.valor;
  if (opcion.precio_ajuste !== 0) {
    const signo = opcion.precio_ajuste > 0 ? '+' : '';
    texto += ` (${signo}${new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(opcion.precio_ajuste)})`;
  }
  boton.textContent = texto;

  const agotado = opcion.stock === 0;
  if (agotado) {
    boton.disabled = true;
    boton.classList.add('selector-variante__opcion--agotado');
  }

  boton.addEventListener('click', () => {
    if (boton.disabled) return;
    seleccionActual.set(tipo, opcion.valor);

    const cuerpo = document.getElementById('panelVariantesCuerpo');
    cuerpo?.querySelectorAll(`[data-tipo-variante="${tipo}"]`).forEach((b) => {
      b.classList.toggle('activo', b === boton);
    });

    const error = document.getElementById('panelVariantesError');
    if (error) error.hidden = true;
  });

  return boton;
}

function renderizarPanel(producto) {
  const cuerpo = document.getElementById('panelVariantesCuerpo');
  const titulo = document.getElementById('panelVariantesTitulo');
  if (!cuerpo) return;

  cuerpo.textContent = '';
  if (titulo) titulo.textContent = `Elige las opciones de ${producto.nombre}`;

  const grupos = agruparVariantesPorTipo(producto.variantes);
  grupos.forEach((grupo) => {
    const contenedorGrupo = document.createElement('div');
    contenedorGrupo.className = 'selector-variante';

    const etiqueta = document.createElement('p');
    etiqueta.className = 'selector-variante__etiqueta';
    etiqueta.textContent = grupo.tipo;

    const opciones = document.createElement('div');
    opciones.className = 'selector-variante__opciones';
    grupo.opciones.forEach((opcion) => {
      opciones.append(crearBotonOpcion(grupo.tipo, opcion));
    });

    contenedorGrupo.append(etiqueta, opciones);
    cuerpo.append(contenedorGrupo);
  });
}

function abrirPanel(producto) {
  productoActual = producto;
  seleccionActual = new Map();
  renderizarPanel(producto);

  const error = document.getElementById('panelVariantesError');
  if (error) error.hidden = true;

  document.getElementById('panelVariantesOverlay')?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function cerrarPanel() {
  // Cerrar sin confirmar no agrega nada al carrito (ver AgentesMaestro.md:
  // "el carrito no va a recibir nada si el usuario sale de la ventana
  // sin confirmar") — simplemente se descarta el estado en memoria.
  document.getElementById('panelVariantesOverlay')?.classList.remove('open');
  document.body.style.overflow = '';
  productoActual = null;
  seleccionActual = new Map();
}

function confirmarSeleccion() {
  if (!productoActual) return;

  if (!seleccionCompleta(productoActual, seleccionActual)) {
    const error = document.getElementById('panelVariantesError');
    if (error) error.hidden = false;
    return;
  }

  const textoVariante = construirTextoVariante(productoActual, seleccionActual);
  if (window.ldlCarrito) {
    window.ldlCarrito.agregar(productoActual.id, textoVariante);
  }
  cerrarPanel();
}

document.addEventListener('DOMContentLoaded', () => {
  catalogo = cargarCatalogoEmbebido();

  document.getElementById('panelVariantesCerrar')?.addEventListener('click', cerrarPanel);
  document.getElementById('panelVariantesConfirmar')?.addEventListener('click', confirmarSeleccion);
  document.getElementById('panelVariantesOverlay')?.addEventListener('click', (evento) => {
    if (evento.target === document.getElementById('panelVariantesOverlay')) cerrarPanel();
  });

  // Fase de CAPTURA: decide antes que product-card.js si el producto
  // necesita selección de variantes. La página de producto individual
  // ya maneja su propio caso (tiene [data-selector-variantes] en la
  // página), así que este listener solo actúa sobre tarjetas que NO
  // están dentro de ese selector — es decir, cualquier
  // [data-agregar-carrito] fuera de una página de producto individual.
  document.addEventListener(
    'click',
    (evento) => {
      const boton = evento.target instanceof Element ? evento.target.closest('[data-agregar-carrito]') : null;
      if (!boton) return;

      // Si el botón vive dentro del selector de variantes de la página
      // de producto individual, ese script ya lo maneja — no interferir.
      if (boton.closest('[data-selector-variantes]')) return;

      const productoId = boton.getAttribute('data-producto-id');
      const producto = catalogo.find((p) => p.id === productoId);
      if (!producto) return;

      if (requiereSeleccionDeVariantes(producto)) {
        evento.stopImmediatePropagation();
        abrirPanel(producto);
      }
      // Si no requiere variantes, se deja pasar el evento sin tocar:
      // product-card.js lo agrega directo, comportamiento sin cambios.
    },
    { capture: true }
  );
});
