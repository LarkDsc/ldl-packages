// packages/core-logic/src/index.js
//
// Punto único de re-exportación de toda la lógica de negocio compartida
// entre las 4 apps (comida, ropa, closets, hub) y, donde aplique, el
// backend de Rust (que reimplementa estas mismas reglas — ver
// Arquitectura_maestra sección 2, fila "Subcategorías": SUBCATEGORIAS_POR_CATEGORIA
// vive aquí como única fuente de verdad del lado JS/build-time, y se
// reimplementa en el validador `garde` del Worker para el lado runtime).
//
// Nada de esto toca el DOM ni importa astro:content — eso es trabajo de
// packages/ui y de cada app.

export * from './validacion.js';
export * from './geografia.js';
export * from './variantes.js';
export * from './filtros-catalogo.js';
export * from './carrito.js';
export * from './fletes.js';
export * from './pricing.js';
