'use strict';

/* =========================================================
   PORTADA · ESCENA
   Las medidas y las herramientas que usan los demás archivos.

   Orden de carga (index.html). Cada uno usa solo los de encima
   y js/componentes.js, que va el primero:
     escena.js        medidas, cuentas y números al azar
     recursos.js      imágenes y tarjeta gráfica
     cajas-duende.js  dónde va cada dibujo del duende
     duende.js        el duende y sus posturas
     liquido.js       el líquido de la cápsula
     cristal.js       las grietas y los trozos
     esquirlas.js     lo que sale volando
     derrame.js       el agua que cae al suelo
     pintor.js        junta las capas en un cuadro
     camara.js        el movimiento de la escena y la fluidez
     portada.js       el arranque y el paso de un cuadro a otro

   Todo se mide sobre una escena de 1600 x 1000. El "avance" va de 0
   (dormido) a 1 (de pie, fuera de la cápsula).
   ========================================================= */

const ESCENA = {
  ANCHO: 1600,
  ALTO: 1000,

  /* La misma condición que en css/portada.css: aquí la cápsula no se rompe */
  TACTIL: '(max-width: 760px), (pointer: coarse)',

  /* Sitio de cada cosa */
  CAPSULA: { x: 740, y: 0, ancho: 760, alto: 1000 },
  TUBO: { x: 830, y: 90, ancho: 524, alto: 740 },
  CRISTAL: { x: 840, y: 90, ancho: 504, alto: 750 },
  GOLPE: { x: 1183, y: 392 },
  CENTRO_X: 1090,
  SUELO: 940,

  /* En qué avance pasa cada cosa */
  ROTURA: .5,
  DUENDE_FUERA: .765,
  DUENDE_QUIETO: .78,
};

const VUELTA = Math.PI * 2;


/* ---------- Cuentas ---------- */

const Cuentas = {
  limitar(valor, minimo = 0, maximo = 1) {
    return Math.min(maximo, Math.max(minimo, valor));
  },

  /* De 0 a 1 entre dos valores, con principio y final suaves */
  suavizar(desde, hasta, valor) {
    const t = Cuentas.limitar((valor - desde) / (hasta - desde));
    return t * t * (3 - 2 * t);
  },

  /* Un pico que sube y baja alrededor de un valor */
  pico(centro, ancho, valor) {
    return Math.exp(-(((valor - centro) / ancho) ** 2));
  },
};


/* ---------- Azar con semilla ----------
   Siempre da los mismos números en el mismo orden: el cristal se rompe
   igual cada vez. Si se cambia el orden en que se piden, cambia el dibujo. */

class Azar {
  /* Una semilla para cada cosa */
  static LIQUIDO = 7;
  static CRISTAL = 167254593;
  static ESQUIRLAS = 660514695;

  #estado;

  constructor(semilla) {
    this.#estado = semilla;
  }

  /* De 0 a 1 */
  numero() {
    this.#estado = this.#estado * 16807 % 2147483647;
    return this.#estado / 2147483647;
  }

  /* De -0,5 a 0,5 */
  centrado() {
    return this.numero() - .5;
  }
}
