// src/scripts/carrusel.js
//
// Auto-scroll infinito + drag (mouse/touch) + inercia, migrado del
// prototipo original casi sin cambios de lógica (ver AgentesMaestro.md,
// Fase 2). Se inicializa sobre cada [data-carrusel] presente en la
// página — puede haber más de uno (uno por categoría de destacados).
//
// INERCIA (ajuste posterior, ver AgentesMaestro.md): al soltar el
// arrastre, en vez de un salto único proporcional a la velocidad (lo que
// se sentía como un "golpe seco" y detención instantánea), la velocidad
// del gesto se aplica como impulso continuo que decae exponencialmente
// cuadro a cuadro (fricción), como cualquier scroll con momentum nativo
// (iOS, Instagram). La duración NO es un número fijo — surge de la
// física: un arrastre típico se apaga en ~1s con el factor de fricción
// elegido, pero un arrastre muy rápido (más velocidad inicial) tarda
// naturalmente más en decaer a cero, sin necesitar casos especiales.

function iniciarCarrusel(wrapper) {
  const track = wrapper.querySelector('.carousel-track');
  if (!track) return;

  let halfWidth = 0;
  let pos = 0;
  const speed = 1.1;
  let paused = false;
  let resumeTimer = null;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartPos = 0;
  let lastX = 0;
  let velocity = 0;

  // Distancia total recorrida durante el gesto actual (mousedown/touchstart
  // -> mouseup/touchend), para distinguir un toque real de un intento de
  // arrastre/swipe que apenas rozó una tarjeta — ver UMBRAL_TOQUE abajo.
  let distanciaGesto = 0;
  const UMBRAL_TOQUE = 6; // px — por debajo de esto, se considera un toque (no un arrastre)

  // Inercia post-arrastre: velocidad remanente que se aplica cuadro a
  // cuadro en loop(), decayendo por FRICCION en cada frame. 0.95 de
  // retención por frame (a ~60fps) apaga un impulso típico de arrastre
  // en aproximadamente 1 segundo — más rápido si el gesto fue lento,
  // más lento si el gesto fue muy rápido, sin necesitar lógica aparte
  // para "gestos rápidos": es consecuencia natural de la fricción
  // constante aplicada a una velocidad inicial mayor.
  let inercia = 0;
  const FRICCION = 0.95;
  const UMBRAL_DETENER_INERCIA = 0.1; // por debajo de esto, se considera "detenida"

  const RESUME_MS = 30000;

  function initDimensions() {
    halfWidth = track.scrollWidth / 2;
  }

  // Ver userREADME.md — picadeditos.lundelimo.store: "los elementos del
  // carrusel también permiten entrar al producto, pero para evitar
  // toques accidentales, esto solo sucede si el carrusel está detenido".
  // "Detenido" = exactamente la rama de abajo donde ni la inercia ni el
  // auto-scroll mueven `pos` (paused === true y la inercia ya decayó
  // por debajo del umbral). Se expone como data-attribute en el propio
  // wrapper para que el listener de click (más abajo) lo consulte sin
  // depender de variables internas de este closure.
  function actualizarDetenido() {
    const detenido = paused && Math.abs(inercia) <= UMBRAL_DETENER_INERCIA;
    wrapper.dataset.detenido = detenido ? 'true' : 'false';
  }

  function loop() {
    actualizarDetenido();
    if (Math.abs(inercia) > UMBRAL_DETENER_INERCIA) {
      // Mientras haya inercia corriendo, el auto-scroll de fondo espera
      // (ver decisión del propietario) — no se sobreescribe `paused`
      // directamente para no pisar una pausa manual de 30s ya en curso;
      // en cambio, la inercia se mueve independientemente y solo cuando
      // decae del todo se retoma el flujo normal de pausa/auto-scroll.
      pos += inercia;
      inercia *= FRICCION;
      if (pos > 0) pos -= halfWidth;
      if (Math.abs(pos) >= halfWidth) pos += halfWidth;
    } else if (!paused) {
      inercia = 0;
      pos -= speed;
      if (Math.abs(pos) >= halfWidth) pos += halfWidth;
    }
    track.style.transform = `translateX(${pos}px)`;
    requestAnimationFrame(loop);
  }

  function pauseCarousel() {
    paused = true;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      paused = false;
    }, RESUME_MS);
  }

  // Se llama al soltar (mouseup/touchend): arranca la inercia con la
  // velocidad del gesto y programa la pausa de 30s normal — como esta
  // función solo se llama una vez ya decidido que hay velocidad
  // suficiente, el temporizador de 30s ya cuenta desde el momento de
  // soltar, y mientras tanto la inercia decae de forma independiente en
  // loop() antes de que el auto-scroll normal retome el control.
  function iniciarInerciaYPausa() {
    if (Math.abs(velocity) > 1) {
      inercia = velocity;
    }
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      paused = false;
    }, RESUME_MS);
  }

  wrapper.addEventListener('mousedown', (e) => {
    if (e.target.closest('button, a')) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartPos = pos;
    lastX = e.clientX;
    velocity = 0;
    distanciaGesto = 0;
    inercia = 0; // un nuevo arrastre cancela cualquier inercia previa en curso
    pauseCarousel();
    wrapper.style.cursor = 'grabbing';
    e.preventDefault();
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    velocity = e.clientX - lastX;
    distanciaGesto += Math.abs(velocity);
    lastX = e.clientX;
    const delta = e.clientX - dragStartX;
    pos = dragStartPos + delta;
    if (pos > 0) pos -= halfWidth;
    if (Math.abs(pos) >= halfWidth) pos += halfWidth;
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    wrapper.style.cursor = '';
    iniciarInerciaYPausa();
  });

  wrapper.addEventListener(
    'touchstart',
    (e) => {
      if (e.target.closest('button, a')) return;
      isDragging = true;
      dragStartX = e.touches[0].clientX;
      dragStartPos = pos;
      lastX = e.touches[0].clientX;
      velocity = 0;
      distanciaGesto = 0;
      inercia = 0; // un nuevo arrastre cancela cualquier inercia previa en curso
      pauseCarousel();
    },
    { passive: true }
  );

  wrapper.addEventListener(
    'touchmove',
    (e) => {
      if (!isDragging) return;
      velocity = e.touches[0].clientX - lastX;
      distanciaGesto += Math.abs(velocity);
      lastX = e.touches[0].clientX;
      const delta = e.touches[0].clientX - dragStartX;
      pos = dragStartPos + delta;
      if (pos > 0) pos -= halfWidth;
      if (Math.abs(pos) >= halfWidth) pos += halfWidth;
    },
    { passive: true }
  );

  wrapper.addEventListener('touchend', () => {
    if (!isDragging) return;
    isDragging = false;
    iniciarInerciaYPausa();
  });

  // Abrir el producto al tocar una tarjeta — ver userREADME.md. Dos
  // condiciones deben cumplirse a la vez:
  // 1) el carrusel está "detenido" en este instante (wrapper.dataset.detenido),
  // 2) el gesto que originó este click casi no tuvo movimiento (evita que
  //    un swipe/arrastre que empezó sobre una tarjeta y terminó quieto se
  //    interprete como un toque deliberado).
  // Los botones "+ Agregar"/"Cotizar" ya están exentos del drag (ver
  // mousedown arriba: `if (e.target.closest('button, a')) return;`) y
  // siguen funcionando exactamente igual que antes — este listener no
  // los toca.
  wrapper.addEventListener('click', (e) => {
    if (e.target.closest('button, a')) return;
    if (distanciaGesto > UMBRAL_TOQUE) return;
    if (wrapper.dataset.detenido !== 'true') return;

    const tarjeta = e.target.closest('[data-carrusel-producto-id]');
    if (!tarjeta) return;
    const id = tarjeta.getAttribute('data-carrusel-producto-id');
    if (id) window.location.href = `/producto/${id}`;
  });

  requestAnimationFrame(() => {
    initDimensions();
    loop();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-carrusel]').forEach((wrapper) => {
    iniciarCarrusel(wrapper);
  });
});
