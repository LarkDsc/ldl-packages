// src/scripts/navbar.js
//
// Comportamiento del navbar: sombra al hacer scroll y toggle del menú
// hamburguesa en móvil. Sin atributos inline (onclick/onscroll) — ver
// AgentesMaestro.md sección 1.4. La apertura/cierre del carrito vive en
// carrito-ui.js, este archivo solo se encarga del navbar en sí.

const navbar = document.getElementById('navbar');
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('navLinks');

if (navbar) {
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 10);
  });
}

if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    navLinks.classList.toggle('nav-links--abierto');
  });
}
