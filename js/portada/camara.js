'use strict';

/* =========================================================
   PORTADA · CÁMARA Y RITMO
   El movimiento de la escena entera y la vigilancia de la fluidez.
   ========================================================= */


/* ---------- Cámara ----------
   Un acercamiento lento al bajar y algo de profundidad con el ratón.

   En el HTML, cada capa dice:
     data-profundidad   cuánto se mueve con el ratón (más, más cerca)
     data-aparta        hacia dónde se aparta cuando sale el duende */

class Camara {
  #laboratorio;
  #pista;
  #capas;
  #raton = 0;       // de -0,5 (izquierda) a 0,5 (derecha)
  #ratonSuave = 0;

  constructor(zona) {
    this.#laboratorio = zona.querySelector('.laboratorio');
    this.#pista = zona.querySelector('.portada__pista');
    this.#capas = [...zona.querySelectorAll('[data-profundidad]')].map((elemento) => ({
      elemento,
      profundidad: Number(elemento.dataset.profundidad),
      aparta: Number(elemento.dataset.aparta ?? 0),
    }));

    if (matchMedia('(hover: hover)').matches) {
      addEventListener('pointermove', (evento) => {
        this.#raton = evento.clientX / innerWidth - .5;
      }, { passive: true });
    }
  }

  mover(avance, segundos, pasado) {
    this.#ratonSuave += (this.#raton - this.#ratonSuave) * (1 - Math.exp(-pasado / .25));
    const mirada = this.#ratonSuave + Math.sin(segundos * .3) * .12;
    const temblor = Cuentas.pico(.515, .02, avance) * Math.sin(segundos * 70) * 5;
    const susto = Cuentas.suavizar(.5, .75, avance);

    this.#laboratorio.style.transform = `translate(${temblor}px, ${temblor * .6}px) scale(${1 + .07 * Cuentas.suavizar(0, 1, avance)})`;
    this.#pista.style.opacity = 1 - Cuentas.suavizar(.3, .5, avance);
    for (const { elemento, profundidad, aparta } of this.#capas) {
      elemento.style.transform = `translate3d(${-mirada * profundidad * 16 + aparta * susto * 26}px, 0, 0)`;
    }
  }
}


/* ---------- Ritmo ----------
   Si no llega a unos 45 cuadros por segundo, prueba a pintar algo más
   pequeño. Si así no mejora (el móvil ahorra batería), vuelve a la
   nitidez de siempre. */

class Ritmo {
  static #LENTO = 22;             // milisegundos por cuadro
  static #MUY_LENTO = 45;
  static #NITIDEZ_REDUCIDA = .75;

  nitidez = 1;

  #alCambiarNitidez;
  #media = 16;
  #cuadros = 0;
  #mediaAntesDeProbar = 0;
  #fase = 'midiendo';             // midiendo, probando o decidido
  #todoCargado = false;

  constructor(alCambiarNitidez) {
    this.#alCambiarNitidez = alCambiarNitidez;
  }

  /* Hasta que no ha llegado todo, un tirón no cuenta */
  empezarAMedir() {
    this.#cuadros = 0;
    this.#todoCargado = true;
  }

  volverAProbar() {
    this.#fase = 'midiendo';
  }

  /* Ni pintando más pequeño puede */
  get noPuede() {
    return this.#fase === 'decidido' && this.#cuadros > 200 && this.#media > Ritmo.#MUY_LENTO;
  }

  anotar(milisegundos) {
    if (milisegundos >= 250) return; // la pestaña estaba parada
    this.#cuadros++;
    if (this.#cuadros <= 20) return;
    this.#media += (milisegundos - this.#media) * .06;

    if (this.#fase === 'midiendo' && this.#todoCargado && this.#cuadros > 90 && this.#media > Ritmo.#LENTO) {
      this.#mediaAntesDeProbar = this.#media;
      this.#fase = 'probando';
      this.#cuadros = -20;
      this.#cambiarNitidez(Ritmo.#NITIDEZ_REDUCIDA);
    } else if (this.#fase === 'probando' && this.#cuadros > 80) {
      const apenasMejora = this.#media > this.#mediaAntesDeProbar * .85;
      this.#fase = 'decidido';
      if (apenasMejora) this.#cambiarNitidez(1);
    }
  }

  #cambiarNitidez(nitidez) {
    this.nitidez = nitidez;
    this.#alCambiarNitidez();
  }
}
