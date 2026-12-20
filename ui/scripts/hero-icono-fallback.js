// src/scripts/hero-icono-fallback.js
//
// Respaldo a emoji si la imagen de categoría del hero (Cloudinary) falla
// al cargar. Sin onerror inline (ver AgentesMaestro.md sección 1.4) —
// se usa addEventListener sobre el evento 'error' de cada <img> que
// declare data-icono-respaldo, mismo patrón ya usado para el logo del
// header.

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('img[data-icono-respaldo]').forEach((img) => {
    img.addEventListener('error', () => {
      const emoji = img.getAttribute('data-icono-respaldo') ?? '📦';
      const respaldo = document.createElement('div');
      respaldo.className = 'hero-card-icon';
      respaldo.textContent = emoji;
      img.closest('.hero-card-icon--imagen')?.replaceWith(respaldo);
    });
  });
});
