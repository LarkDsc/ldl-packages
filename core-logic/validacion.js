// src/lib/validacion.js
//
// Validación de datos del formulario de pedido.
//
// Regla de AgentesMaestro.md sección 1.5: nunca confiar solo en validación
// del navegador (atributos `required`, `pattern`, etc.) para nada con
// consecuencia real. Estas funciones se llaman de forma explícita en el
// JS del formulario ANTES de construir el mensaje de WhatsApp, para que
// exista una capa de validación real en JS, no solo HTML declarativo.
// Cuando exista una función serverless o backend, esta MISMA lógica debe
// repetirse ahí — no es válido asumir que, porque ya se valida aquí en el
// cliente, un futuro backend puede confiar en los datos recibidos.

import { modoBarrioParaMunicipio } from './geografia.js';

const REGEX_TELEFONO_CO = /^3\d{9}$/; // celular colombiano: empieza en 3, 10 dígitos

/**
 * Valida los datos de entrega/contacto del formulario de pedido.
 * Devuelve { valido: boolean, errores: Record<string,string> }.
 * No lanza excepciones: el llamador decide cómo mostrar los errores.
 */
export function validarDatosPedido(datos) {
  const errores = {};

  if (!datos.nombreCliente || datos.nombreCliente.trim().length < 3) {
    errores.nombreCliente = 'Ingresa un nombre válido (mínimo 3 caracteres).';
  }

  const telefonoLimpio = (datos.telefonoCliente ?? '').replace(/\s|-/g, '');
  if (!REGEX_TELEFONO_CO.test(telefonoLimpio)) {
    errores.telefonoCliente = 'Ingresa un número de celular colombiano válido (10 dígitos, inicia en 3).';
  }

  if (!datos.municipio) {
    errores.municipio = 'Selecciona un municipio del Atlántico.';
  }

  // Localidad y barrio son obligatorios u opcionales según el modo
  // geográfico del municipio elegido (ver src/lib/geografia.js):
  // - 'localidad' (solo Barranquilla): requiere localidad Y barrio.
  // - 'sector' (municipios con lista propia, ej. Soledad): requiere
  //   barrio, pero no hay campo de localidad para ese municipio.
  // - 'libre' (municipios sin lista conocida): el barrio/sector es
  //   opcional, tal como el formulario ya lo etiqueta explícitamente
  //   ("Barrio / Sector (opcional)") — exigirlo aquí sería contradecir
  //   lo que el propio HTML le dice al usuario.
  // - 'ninguno' (no se ha elegido municipio todavía): no se valida
  //   nada de esto por separado, ya se reporta el error de municipio.
  const modoBarrio = modoBarrioParaMunicipio(datos.municipio);

  if (modoBarrio === 'localidad' && !datos.localidad) {
    errores.localidad = 'Selecciona una localidad.';
  }

  if (
    (modoBarrio === 'localidad' || modoBarrio === 'sector') &&
    (!datos.barrio || datos.barrio.trim().length < 2)
  ) {
    errores.barrio = 'Selecciona un barrio.';
  }

  if (!datos.direccion || datos.direccion.trim().length < 5) {
    errores.direccion = 'Ingresa una dirección con suficiente detalle.';
  }

  if (!datos.metodoEntregaPago) {
    errores.metodoEntregaPago = 'Selecciona un método de entrega/pago.';
  }

  // Ley 1581 de 2012 (habeas data) — ver AgentesMaestro.md sección 1.2.
  // El checkbox de autorización es obligatorio y no puede venir marcado
  // por defecto desde el HTML; esta validación es la línea de defensa
  // real, no el atributo `required` del checkbox.
  if (datos.autorizaTratamientoDatos !== true) {
    errores.autorizaTratamientoDatos =
      'Debes autorizar el tratamiento de tus datos personales para continuar.';
  }

  if (!Array.isArray(datos.items) || datos.items.length === 0) {
    errores.items = 'El pedido debe tener al menos un producto.';
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
  };
}
