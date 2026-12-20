// src/scripts/filtros-catalogo-ui.js
//
// Filtrado combinable de catálogo (ver AgentesMaestro.md, ajuste post-
// Fase 6): subcategoría + búsqueda de texto libre + filtro avanzado,
// todos combinables a la vez (decisión explícita del propietario). Los
// filtros avanzados de un mismo grupo de valores (ej. dos tallas
// activas) no tienen sentido combinar como AND entre sí en la práctica —
// pero SÍ se decidió AND entre CAMPOS distintos (ej. talla Y color).
// Esto opera sobre tarjetas ya renderizadas en HTML (data-* attributes
// puestos por ProductCard.astro) — no vuelve a pedir datos al servidor,
// coherente con que este es un sitio 100% estático.

function normalizarTexto(texto) {
  return (texto ?? '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // quita tildes para comparar sin acentos
}

function inicializarFiltros(contenedor) {
  const tarjetas = Array.from(document.querySelectorAll('[data-tarjeta-producto]'));
  if (tarjetas.length === 0) return;

  const estado = {
    subcategoria: null, // string | null
    texto: '', // ya normalizado
    avanzado: new Map(), // campo -> Set(valores activos para ese campo)
  };

  function aplicarFiltros() {
    let algunaVisible = false;

    tarjetas.forEach((tarjeta) => {
      let visible = true;

      if (estado.subcategoria && tarjeta.dataset.subcategoria !== estado.subcategoria) {
        visible = false;
      }

      if (visible && estado.texto) {
        const nombre = normalizarTexto(tarjeta.dataset.nombreBusqueda);
        const descripcion = normalizarTexto(tarjeta.dataset.descripcionBusqueda);
        if (!nombre.includes(estado.texto) && !descripcion.includes(estado.texto)) {
          visible = false;
        }
      }

      // AND entre campos distintos: la tarjeta debe cumplir CADA campo
      // que tenga al menos un valor activo (ver decisión del
      // propietario: filtro exclusivo/AND).
      // Se usa getAttribute (no .dataset) porque los nombres de campo de
      // metadata_categoria pueden traer guion bajo (ej.
      // tallas_disponibles), y la conversión automática de data-* a
      // dataset solo mapea guiones '-' a camelCase, no guiones bajos —
      // depender de esa conversión sería frágil y confuso de leer.
      if (visible) {
        for (const [campo, valoresActivos] of estado.avanzado) {
          if (valoresActivos.size === 0) continue;
          const valorTarjeta = tarjeta.getAttribute(`data-meta-${campo}`);
          const valoresTarjeta = (valorTarjeta ?? '').split(',');
          const cumple = [...valoresActivos].some((v) => valoresTarjeta.includes(v));
          if (!cumple) {
            visible = false;
            break;
          }
        }
      }

      tarjeta.hidden = !visible;
      if (visible) algunaVisible = true;
    });

    // Agrupamiento visual por subcategoría (ver picadeditos.lundelimo.store,
    // /mayorista y /minorista): si TODAS las tarjetas de un grupo quedan
    // ocultas por el filtro, se oculta también su encabezado divisorio —
    // si no, quedaría un título de subcategoría "vacío" colgando sin
    // ningún producto debajo. No hace nada si la página no usa grupos
    // (querySelectorAll simplemente no encuentra ninguno).
    document.querySelectorAll('[data-grupo-subcategoria]').forEach((grupo) => {
      const tieneVisible = Array.from(grupo.querySelectorAll('[data-tarjeta-producto]')).some(
        (tarjeta) => !tarjeta.hidden
      );
      grupo.hidden = !tieneVisible;
    });

    const avisoSinResultados = contenedor.querySelector('[data-sin-resultados]');
    if (avisoSinResultados) {
      avisoSinResultados.hidden = algunaVisible;
    }
  }

  // ─── Toggle subcategoría (abrir/cerrar lista) ───
  const botonSubcategorias = contenedor.querySelector('[data-toggle-subcategorias]');
  const listaSubcategorias = contenedor.querySelector('[data-lista-subcategorias]');
  botonSubcategorias?.addEventListener('click', () => {
    if (listaSubcategorias) listaSubcategorias.hidden = !listaSubcategorias.hidden;
  });

  // ─── Selección de subcategoría (un solo valor activo a la vez) ───
  contenedor.querySelectorAll('[data-filtro-subcategoria]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const valor = boton.getAttribute('data-filtro-subcategoria');
      const yaActiva = estado.subcategoria === valor;
      estado.subcategoria = yaActiva ? null : valor;

      contenedor.querySelectorAll('[data-filtro-subcategoria]').forEach((b) => {
        b.classList.toggle('activo', !yaActiva && b === boton);
      });

      if (listaSubcategorias) listaSubcategorias.hidden = true;
      aplicarFiltros();
    });
  });

  // ─── Búsqueda de texto libre ───
  const inputBusqueda = contenedor.querySelector('[data-busqueda-texto]');
  inputBusqueda?.addEventListener('input', () => {
    estado.texto = normalizarTexto(inputBusqueda.value.trim());
    aplicarFiltros();
  });

  // ─── Toggle búsqueda avanzada (abrir/cerrar panel) ───
  const botonAvanzada = contenedor.querySelector('[data-toggle-avanzada]');
  const panelAvanzada = contenedor.querySelector('[data-panel-avanzada]');
  botonAvanzada?.addEventListener('click', () => {
    if (panelAvanzada) panelAvanzada.hidden = !panelAvanzada.hidden;
  });

  // ─── Botones de filtro avanzado (multi-selección dentro del mismo
  // campo, AND entre campos distintos — ver estado.avanzado arriba) ───
  contenedor.querySelectorAll('[data-filtro-avanzado-campo]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const campo = boton.getAttribute('data-filtro-avanzado-campo');
      const valor = boton.getAttribute('data-filtro-avanzado-valor');

      if (!estado.avanzado.has(campo)) estado.avanzado.set(campo, new Set());
      const set = estado.avanzado.get(campo);

      if (set.has(valor)) {
        set.delete(valor);
        boton.classList.remove('activo');
      } else {
        set.add(valor);
        boton.classList.add('activo');
      }

      aplicarFiltros();
    });
  });

  // Cerrar los desplegables al hacer clic fuera del componente.
  document.addEventListener('click', (evento) => {
    if (!contenedor.contains(evento.target)) {
      if (listaSubcategorias) listaSubcategorias.hidden = true;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-filtros-catalogo]').forEach((contenedor) => {
    inicializarFiltros(contenedor);
  });
});
