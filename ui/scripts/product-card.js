// src/scripts/product-card.js
//
// Delegación de eventos para los botones "+ Agregar" de ProductCard.
// Se usa delegación (un solo listener en document) en vez de un listener
// por tarjeta, porque este script se importa una vez por cada instancia
// del componente en la página — con delegación no importa cuántas
// tarjetas haya ni si se agregan más adelante dinámicamente.

document.addEventListener('click', (evento) => {
  const boton = evento.target.closest('[data-agregar-carrito]');
  if (!boton) return;

  const productoId = boton.getAttribute('data-producto-id');
  if (!productoId) return;

  if (window.ldlCarrito) {
    window.ldlCarrito.agregar(productoId);
  } else {
    console.error('window.ldlCarrito no está disponible todavía.');
  }
});
