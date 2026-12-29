'use strict';

/* =========================================================
   PORTADA · PINTOR
   Pinta un cuadro de la cápsula, capa sobre capa, para un avance dado.
   Aquí se decide qué va delante de qué.
   ========================================================= */

class Pintor {
  #lienzo;
  #pincel;
  #capsula;       // el metal, que va por delante
  #vacia;         // la cápsula por dentro, sin nadie
  #aguaDibujada = null;
  #duende;
  #cristal;
  #derrame;

  /* Llegan más tarde, y sin tarjeta gráfica no llegan nunca */
  liquido = null;
  esquirlas = null;

  constructor({ lienzo, capsula, vacia, duende, cristal, derrame }) {
    this.#lienzo = lienzo;
    this.#pincel = lienzo.getContext('2d');
    this.#capsula = capsula;
    this.#vacia = vacia;
    this.#duende = duende;
    this.#cristal = cristal;
    this.#derrame = derrame;
  }

  /* El agua dibujada: solo hace falta cuando no hay tarjeta gráfica */
  pedirAguaDibujada() {
    this.#aguaDibujada ??= Imagenes.pedir('lab-agua');
    return this.#aguaDibujada;
  }

  pintar(avance, segundos) {
    const pincel = this.#pincel;
    const escala = this.#lienzo.width / ESCENA.ANCHO;
    pincel.setTransform(escala, 0, 0, escala, 0, 0);
    pincel.imageSmoothingQuality = 'medium';
    pincel.clearRect(0, 0, ESCENA.ANCHO, ESCENA.ALTO);
    if (![this.#capsula, this.#vacia].every(Imagenes.estaLista)) return;

    this.liquido?.ajustarTamano(Math.min(1.15, escala));
    this.#duende.colocar(avance);

    const momento = (avance - ESCENA.ROTURA) / (1 - ESCENA.ROTURA);
    const cuadro = { avance, momento, segundos, flote: Duende.flote(avance, segundos) };
    if (avance < ESCENA.ROTURA) this.#pintarEntera(cuadro);
    else this.#pintarRota(cuadro);

    this.esquirlas?.pintar(momento);
    this.#pintarFogonazo(avance);
  }


  /* ---------- Antes y después de romperse ---------- */

  #pintarEntera(cuadro) {
    const { avance, flote } = cuadro;
    const agua = this.#calcularAgua(cuadro, { nivel: Liquido.LLENA, espuma: 0 });
    const conDibujo = !agua && Imagenes.estaLista(this.#aguaDibujada);

    this.#ponerCapsula(conDibujo ? this.#aguaDibujada : this.#vacia);
    this.#duende.pintar(this.#pincel, avance, flote);
    if (agua) this.#ponerAgua(agua);
    this.#cristal.pintarGrietas(this.#pincel, avance);
    this.#ponerCapsula(this.#capsula);
  }

  #pintarRota(cuadro) {
    const { avance, momento, segundos, flote } = cuadro;
    const pincel = this.#pincel;
    const estaFuera = avance > ESCENA.DUENDE_FUERA;

    this.#ponerCapsula(this.#vacia);
    this.#derrame.pintarCharco(pincel, momento);

    if (!estaFuera) {
      this.#duende.pintar(pincel, avance, flote);
      this.#pintarAguaQueBaja(cuadro);
      this.#ponerCapsula(this.#capsula);
    }

    this.#derrame.pintarCortina(pincel, momento, segundos);
    this.#cristal.preparar(this.#lienzo.width);
    this.#cristal.pintarRestos(pincel);
    this.#derrame.pintarRebose(pincel, momento);

    if (estaFuera) {
      this.#pintarSombra(momento);
      this.#duende.pintar(pincel, avance, flote);
    }
  }


  /* ---------- Capas sueltas ---------- */

  #ponerCapsula(imagen) {
    const { x, y, ancho, alto } = ESCENA.CAPSULA;
    this.#pincel.drawImage(imagen, x, y, ancho, alto);
  }

  #ponerAgua(agua) {
    const { x, y, ancho, alto } = ESCENA.TUBO;
    this.#pincel.drawImage(agua, x, y, ancho, alto);
  }

  #calcularAgua({ avance, segundos, flote }, { nivel, espuma }) {
    return this.liquido?.pintar({
      segundos,
      nivel,
      espuma,
      flote,
      claveDuende: this.#duende.clave,
      dibujarDuende: (pincel) => this.#duende.pintar(pincel, avance, 0),
    });
  }

  #pintarAguaQueBaja(cuadro) {
    const vaciada = Cuentas.suavizar(0, .24, cuadro.momento);
    if (vaciada === 1) return;
    const agua = this.#calcularAgua(cuadro, {
      nivel: Liquido.LLENA - 2.3 * vaciada,
      espuma: .25 + .75 * Cuentas.suavizar(0, .1, cuadro.momento),
    });
    if (agua) this.#ponerAgua(agua);
  }

  /* La sombra a los pies del duende */
  #pintarSombra(momento) {
    const pincel = this.#pincel;
    const fuerza = Cuentas.suavizar(.6, .95, momento);
    pincel.fillStyle = `rgba(0, 6, 6, ${.62 * fuerza})`;
    pincel.beginPath();
    pincel.ellipse(1096, 938, 60 + 95 * fuerza, 9 + 11 * fuerza, 0, 0, VUELTA);
    pincel.fill();
  }

  /* La luz del instante en que se rompe */
  #pintarFogonazo(avance) {
    const fuerza = Cuentas.pico(ESCENA.ROTURA + .004, .014, avance);
    if (fuerza <= .02) return;

    const pincel = this.#pincel;
    const { x, y } = ESCENA.GOLPE;
    const luz = pincel.createRadialGradient(x, y, 0, x, y, 620);
    luz.addColorStop(0, `rgba(240, 255, 236, ${.95 * fuerza})`);
    luz.addColorStop(.35, `rgba(150, 240, 170, ${.45 * fuerza})`);
    luz.addColorStop(1, 'rgba(90, 220, 190, 0)');
    pincel.fillStyle = luz;
    pincel.fillRect(0, 0, ESCENA.ANCHO, ESCENA.ALTO);
  }
}
