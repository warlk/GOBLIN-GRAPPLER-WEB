'use strict';

/* =========================================================
   PORTADA · DERRAME
   El agua que sale de la cápsula rota: la cortina que cae de golpe,
   la que rebosa y resbala por el metal, y el charco del suelo.
   En cada función, "momento" va de 0 (se rompe) a 1 (el final).
   ========================================================= */

class Derrame {
  /* x, medio ancho y largo de cada chorro. Los tres más largos tocan el suelo. */
  static #CHORROS = [
    [866, 5, 24], [889, 7, 70], [915, 4, 22], [948, 8, 144], [982, 5, 40],
    [1012, 7, 84], [1046, 4, 26], [1078, 6, 142], [1118, 5, 34], [1152, 6, 42],
    [1190, 4, 24], [1226, 8, 143], [1262, 5, 46], [1294, 7, 88], [1326, 4, 28],
  ].map(([x, ancho, largo]) => ({ x, ancho, largo }));

  static #LARGO_HASTA_EL_SUELO = 140;
  static #HILOS_DE_CORTINA = 46;

  #polvo;

  constructor(polvo) {
    this.#polvo = polvo;
  }

  /* La curva del disco de arriba, medida sobre el dibujo */
  static #alturaDelBorde(x) {
    return 797 - 21.7 * ((x - 1120) / 270) ** 2;
  }


  /* ---------- Charco ---------- */

  pintarCharco(pincel, momento) {
    const extension = Cuentas.suavizar(.04, .4, momento);
    if (!extension) return;

    const { CENTRO_X, SUELO } = ESCENA;
    const radio = 480 * extension;
    const agua = pincel.createRadialGradient(CENTRO_X, SUELO, 20, CENTRO_X, SUELO, radio);
    agua.addColorStop(0, 'rgba(120, 235, 205, .34)');
    agua.addColorStop(.75, 'rgba(35, 140, 122, .26)');
    agua.addColorStop(.97, 'rgba(150, 245, 220, .3)');
    agua.addColorStop(1, 'rgba(60, 200, 170, 0)');

    // un círculo aplastado contra el suelo
    pincel.save();
    pincel.translate(0, SUELO);
    pincel.scale(1, .11);
    pincel.translate(0, -SUELO);
    pincel.fillStyle = agua;
    pincel.beginPath();
    pincel.arc(CENTRO_X, SUELO, radio, 0, VUELTA);
    pincel.fill();
    pincel.restore();
  }


  /* ---------- Cortina ---------- */

  pintarCortina(pincel, momento, segundos) {
    const fuerza = Cuentas.suavizar(0, .06, momento) * (1 - Cuentas.suavizar(.14, .34, momento));
    if (!fuerza) return;

    const agua = pincel.createLinearGradient(0, 690, 0, 960);
    agua.addColorStop(0, `rgba(170, 250, 228, ${.12 * fuerza})`);
    agua.addColorStop(.5, `rgba(90, 205, 180, ${.5 * fuerza})`);
    agua.addColorStop(1, `rgba(215, 255, 246, ${.3 * fuerza})`);
    pincel.fillStyle = agua;
    pincel.beginPath();
    pincel.moveTo(850, 730);
    pincel.quadraticCurveTo(1090, 800, 1336, 730);
    pincel.lineTo(1400, 945);
    pincel.quadraticCurveTo(1090, 985, 790, 945);
    pincel.fill();

    this.#pintarHilos(pincel, fuerza, segundos);
  }

  #pintarHilos(pincel, fuerza, segundos) {
    pincel.strokeStyle = `rgba(230, 255, 249, ${.5 * fuerza})`;
    this.#polvo.slice(0, Derrame.#HILOS_DE_CORTINA).forEach(({ radio, giro }, i) => {
      const x = 850 + i * 10.6;
      const y = 760 + (segundos * 520 + giro * 90) % 190;
      const apertura = (x - ESCENA.CENTRO_X) * .001; // se abren al caer

      pincel.lineWidth = radio * .9;
      pincel.beginPath();
      pincel.moveTo(x + apertura * (y - 740), y - 34 - radio * 8);
      pincel.lineTo(x + apertura * (y - 700), y);
      pincel.stroke();
    });
  }


  /* ---------- Rebose: del borde de la cápsula al charco ---------- */

  pintarRebose(pincel, momento) {
    const opacidad = Cuentas.suavizar(.06, .16, momento);
    if (!opacidad) return;

    // cada chorro empieza y acaba a su ritmo
    const chorros = Derrame.#CHORROS.map((chorro, i) => {
      const empieza = .08 + i * 7 % 5 * .02;
      const acaba = .34 + i * 4 % 7 * .035;
      return {
        ...chorro,
        arriba: Derrame.#alturaDelBorde(chorro.x),
        caido: Math.max(12, chorro.largo * Cuentas.suavizar(empieza, acaba, momento)),
      };
    });

    pincel.save();
    pincel.globalAlpha = opacidad;
    this.#pintarSalpicaduras(pincel, chorros);
    this.#pintarAgua(pincel, chorros);
    this.#pintarBrillos(pincel, chorros);
    pincel.restore();
  }

  /* Donde los chorros largos tocan el suelo */
  #pintarSalpicaduras(pincel, chorros) {
    for (const { x, largo, arriba, caido } of chorros) {
      if (largo < Derrame.#LARGO_HASTA_EL_SUELO) continue;
      const tamano = Cuentas.limitar((caido / largo - .9) * 10);
      if (!tamano) continue;
      pincel.fillStyle = `rgba(150, 245, 220, ${.4 * tamano})`;
      pincel.beginPath();
      pincel.ellipse(x, arriba + largo + 3, 27 * tamano, 5 * tamano, 0, 0, VUELTA);
      pincel.fill();
    }
  }

  #pintarAgua(pincel, chorros) {
    const agua = pincel.createLinearGradient(0, 772, 0, 940);
    agua.addColorStop(0, 'rgba(158, 246, 222, .94)');
    agua.addColorStop(.22, 'rgba(66, 190, 164, .93)');
    agua.addColorStop(1, 'rgba(38, 146, 128, .9)');

    const contorno = Derrame.#contornoDelAgua(chorros);
    pincel.lineJoin = 'round';
    pincel.strokeStyle = 'rgba(2, 34, 31, .75)';
    pincel.lineWidth = 3;
    pincel.stroke(contorno);
    pincel.fillStyle = agua;
    pincel.fill(contorno);
  }

  /* Por arriba, el borde del disco; por abajo, los chorros de vuelta */
  static #contornoDelAgua(chorros) {
    const borde = Derrame.#alturaDelBorde;
    const contorno = new Path2D();

    contorno.moveTo(846, borde(846) - 3);
    for (let x = 866; x <= 1346; x += 20) {
      contorno.lineTo(x, borde(x) - 4 - 1.6 * Math.sin(x * .071));
    }
    contorno.quadraticCurveTo(1354, borde(1350) + 1, 1346, borde(1346) + 5);

    for (const { x, ancho, arriba, caido } of [...chorros].reverse()) {
      const abajo = arriba + caido;
      const cuello = Math.min(arriba + 17, abajo - ancho);
      const derecha = x + ancho + 7;
      const izquierda = x - ancho - 7;

      contorno.lineTo(derecha, borde(derecha) + 6);
      contorno.quadraticCurveTo(x + ancho * .8, arriba + 7, x + ancho * .72, cuello);
      contorno.lineTo(x + ancho * .8, abajo - ancho * 1.3);
      contorno.bezierCurveTo(
        x + ancho * 1.35, abajo + ancho * .3,
        x - ancho * 1.35, abajo + ancho * .3,
        x - ancho * .8, abajo - ancho * 1.3,
      );
      contorno.lineTo(x - ancho * .72, cuello);
      contorno.quadraticCurveTo(x - ancho * .8, arriba + 7, izquierda, borde(izquierda) + 6);
    }

    contorno.quadraticCurveTo(840, borde(846) + 4, 846, borde(846) - 3);
    contorno.closePath();
    return contorno;
  }

  #pintarBrillos(pincel, chorros) {
    pincel.lineCap = 'round';
    pincel.strokeStyle = 'rgba(236, 255, 250, .8)';
    pincel.lineWidth = 1.7;
    pincel.beginPath();
    for (const { x, ancho, arriba, caido } of chorros) {
      if (caido <= 32) continue;
      pincel.moveTo(x - ancho * .3, arriba + 13);
      pincel.lineTo(x - ancho * .3, arriba + caido * .62);
    }
    pincel.stroke();
  }
}
