// src/lib/filtros-catalogo.js
//
// Configuración de subcategorías y filtro avanzado por categoría (ver
// AgentesMaestro.md, conversación de ajuste post-Fase 6: "Agregar
// subcategoría"). Mismo espíritu que src/lib/geografia.js: los VALORES
// concretos de filtro (qué talla, qué material existe) se generan
// siempre desde los productos reales — nunca se mantienen a mano — pero
// QUÉ está disponible como subcategoría, y QUÉ campos de
// metadata_categoria son filtrables, sí se declara aquí explícitamente,
// para evitar:
//   (a) que un typo en un producto cree una subcategoría fantasma
//       (subcategoria se valida contra esta lista en content.config.ts)
//   (b) tener que escribir lógica genérica que "adivine" qué campos de
//       metadata_categoria son listas de filtro válidas
//
// CÓMO EDITAR:
// - Para agregar una subcategoría nueva a una categoría existente:
//   agrega el string a su array en SUBCATEGORIAS_POR_CATEGORIA.
// - Para agregar/quitar qué campos de metadata_categoria aparecen en
//   "Búsqueda avanzada": edita el array de esa categoría en
//   FILTROS_AVANZADOS_POR_CATEGORIA. El nombre debe coincidir EXACTO
//   con la clave usada en metadata_categoria de esa categoría (ver
//   src/content.config.ts para los campos válidos de cada una).
// - Ninguno de estos cambios requiere tocar componentes ni páginas.

/**
 * Tipos de variante válidos en todo el catálogo (ej. "talla", "color",
 * "tamaño_porcion"). Un producto con un tipo fuera de esta lista hace
 * fallar el build — mismo mecanismo anti-typo que SUBCATEGORIAS_POR_CATEGORIA,
 * aplicado aquí a src/content.config.ts (varianteSchema).
 *
 * A diferencia de las subcategorías, los tipos de variante NO se separan
 * por categoría — un tipo como "color" puede aplicar tanto a ropa como a
 * (en el futuro) otra categoría, sin necesidad de declararlo dos veces.
 * Si en algún momento un tipo debe existir SOLO para una categoría
 * específica, se puede migrar a un objeto por categoría, igual que
 * SUBCATEGORIAS_POR_CATEGORIA — no hace falta hoy.
 */
export const TIPOS_VARIANTE_VALIDOS = ['talla', 'color', 'sabor'];

/**
 * Subcategorías permitidas por categoría. Un producto cuyo campo
 * `subcategoria` no esté en esta lista para su categoría hace fallar el
 * build (ver src/content.config.ts) — evita subcategorías fantasma por
 * error de tipeo.
 */
// DECISIÓN DOCUMENTADA (ver userREADME.md): la categoría que antes se
// llamaba "comida" pasa a llamarse "picadas" en todo el sistema —
// decisión explícita del propietario, para que un futuro negocio de
// comida adicional no quede forzado a un nombre ambiguo tipo "comida 2".
// El subdominio de esta marca es picadeditos.lundelimo.store.
//
// 'ropa' y 'closets' quedan declarados aquí (listos para cuando se
// retomen) pero esas apps NO se construyen en esta entrega — ver
// userREADME.md, "Ropa y closets: descartados temporalmente".
export const SUBCATEGORIAS_POR_CATEGORIA = {
  picadas: ['fritos', 'congelados', 'no_fritos', 'platos_fuertes', 'bebidas'],
  closets: ['Closet de 2 puertas', 'Closet de 3 puertas','Closet de 4 puertas'],
  ropa: ['camisas', 'pantalones', 'vestidos', 'chaquetas', 'accesorios'],
};

/**
 * Campos de metadata_categoria que deben aparecer como botones en
 * "Búsqueda avanzada", por categoría. El campo puede ser un array
 * (ej. tallas_disponibles) o un valor simple (ej. material) — ambos se
 * tratan igual al recolectar los valores únicos presentes en productos
 * disponibles (ver src/lib/catalogo.js, obtenerValoresFiltroAvanzado).
 * Campos numéricos (ej. tiempo_entrega_estimado_dias) no deben listarse
 * aquí — no tiene sentido un botón de filtro por cada número posible.
 */
export const FILTROS_AVANZADOS_POR_CATEGORIA = {
  picadas: [],
  closets: ['materiales_disponibles'],
  ropa: ['tallas_disponibles', 'material'],
};

/** Cantidad mínima de piezas DEL MISMO PRODUCTO (sumando todas sus
 * variantes) para que aplique el precio de mayoreo. Ver
 * userREADME.md / pricing.js — "el conteo es individual por producto". */
export const UMBRAL_MAYOREO = 12;

/** Etiquetas legibles para los nombres de subcategoría, opcional — si una
 * subcategoría no tiene entrada aquí, se muestra su valor crudo (ej.
 * "closet_empotrado" tal cual) como respaldo simple.
 * @type {Record<string, string>} */
export const ETIQUETAS_SUBCATEGORIA = {
  fritos: 'Fritos',
  no_fritos: 'No fritos',
  congelados: 'Congelados',
  platos_fuertes: 'Platos fuertes',
  bebidas: 'Bebidas',
  closet_3Puertas: 'Closet 3 puertas',
  closet_2Puertas: 'Closet 2 puertas',
  vestidor: 'Vestidor',
  camisas: 'Camisas',
  pantalones: 'Pantalones',
  vestidos: 'Vestidos',
  chaquetas: 'Chaquetas',
  accesorios: 'Accesorios',
};

/** Etiquetas legibles para los nombres de campo de metadata_categoria,
 * usadas como título de cada grupo de botones en Búsqueda avanzada.
 * @type {Record<string, string>} */
export const ETIQUETAS_CAMPO_METADATA = {
  tallas_disponibles: 'Talla',
  material: 'Material',
  materiales_disponibles: 'Material',
};
