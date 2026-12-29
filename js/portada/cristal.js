'use strict';

/* =========================================================
   PORTADA · CRISTAL
   Cómo se parte el vidrio: anillos y radios desde el golpe, como una
   telaraña. De ahí salen las grietas, los restos que se quedan en el
   marco y los trozos que vuelan (js/portada/esquirlas.js).
   ========================================================= */

class Cristal {
  static #ANILLOS = [0, 16, 40, 76, 128, 200, 300, 430, 640]; // distancia al golpe
  static #RADIOS = 21;

  /* Las grietas avanzan desde el golpe en este tramo */
  static #GRIETAS_DESDE = .3;
  static #GRIETAS_DURAN = .2;
  static #ALCANCE_INICIAL = 24;
  static #ALCANCE = 670;

  static #CONTORNO = Cristal.#crearContorno();

  #azar = new Azar(Azar.CRISTAL);
  #nudos;      // [anillo][radio]: donde se cruzan
  #radiales;   // [anillo][radio]: quiebro entre un anillo y el siguiente
  #arcos;      // [anillo][radio]: quiebro entre un radio y el siguiente
  #astillas;
  #hojaGrietas = document.createElement('canvas');
  #hojaRestos = document.createElement('canvas');
  #anchoPreparado = 0;

  trozos;

  constructor() {
    this.#crearTelarana();
    this.trozos = this.#crearTrozos();
    this.#astillas = this.#crearAstillas();
  }


  /* ---------- Geometría ---------- */

  #crearTelarana() {
    const { GOLPE } = ESCENA;
    const azar = this.#azar;
    const anillos = Cristal.#ANILLOS;
    const radios = Cristal.#RADIOS;

    const angulos = Array.from({ length: radios }, (_, r) => (r + azar.numero() * .66) / radios * VUELTA);

    this.#nudos = anillos.map((distancia) => angulos.map((angulo) => {
      const a = angulo + azar.centrado() * .17;
      const d = distancia * (.84 + azar.numero() * .32);
      return [GOLPE.x + Math.cos(a) * d, GOLPE.y + Math.sin(a) * d];
    }));

    // cada línea quiebra un poco, y la comparten los dos trozos: así encajan
    const nudos = this.#nudos;
    this.#radiales = anillos.slice(0, -1).map((_, a) => (
      nudos[a].map((nudo, r) => this.#quiebro(nudo, nudos[a + 1][r], .16))
    ));
    this.#arcos = anillos.map((_, a) => (
      nudos[a].map((nudo, r) => this.#quiebro(nudo, nudos[a][(r + 1) % radios], .14))
    ));
  }

  /* Un punto cerca de la mitad, algo salido de la línea */
  #quiebro([x1, y1], [x2, y2], cuanto) {
    const largo = Math.hypot(x2 - x1, y2 - y1);
    const salida = this.#azar.centrado() * largo * cuanto / (largo || 1);
    const parte = .35 + this.#azar.numero() * .3;
    return [
      x1 + (x2 - x1) * parte - (y2 - y1) * salida,
      y1 + (y2 - y1) * parte + (x2 - x1) * salida,
    ];
  }

  #crearTrozos() {
    const trozos = [];
    for (let anillo = 0; anillo < Cristal.#ANILLOS.length - 1; anillo++) {
      for (let radio = 0; radio < Cristal.#RADIOS; radio++) {
        const puntos = this.#puntosDelTrozo(anillo, radio);
        if (puntos.some(Cristal.#estaEnElTubo)) trozos.push(this.#crearTrozo(anillo, radio, puntos));
      }
    }
    return trozos.sort((a, b) => a.cercania - b.cercania); // los de delante, los últimos
  }

  #puntosDelTrozo(anillo, radio) {
    const siguiente = (radio + 1) % Cristal.#RADIOS;
    const puntos = [
      this.#nudos[anillo][radio],
      this.#radiales[anillo][radio],
      this.#nudos[anillo + 1][radio],
      this.#arcos[anillo + 1][radio],
      this.#nudos[anillo + 1][siguiente],
      this.#radiales[anillo][siguiente],
      this.#nudos[anillo][siguiente],
    ];
    if (anillo > 0) puntos.push(this.#arcos[anillo][radio]);
    return puntos;
  }

  #crearTrozo(anillo, radio, puntos) {
    const { GOLPE } = ESCENA;
    const azar = this.#azar;

    const centro = puntos.reduce(([x, y], punto) => (
      [x + punto[0] / puntos.length, y + punto[1] / puntos.length]
    ), [0, 0]);
    const distancia = Math.hypot(centro[0] - GOLPE.x, centro[1] - GOLPE.y) || 1;

    // ojo: el orden en que se piden los números cambia el dibujo
    const eje = [azar.centrado(), azar.centrado(), azar.centrado() * .8];
    const largoEje = Math.hypot(...eje);
    const fuerza = 240 + azar.numero() * 640;
    const giro = 3 + azar.numero() * 9;
    const cercania = azar.numero() ** 1.6;
    const luz = azar.numero();
    const arriba = centro[1] < 190;
    const enElBorde = arriba || centro[1] > 735;
    const seQueda = enElBorde && azar.numero() < .66
      && (arriba || puntos.every(([x]) => x > 870 && x < 1314));
    const conArco = azar.numero() < .66;

    return {
      anillo,
      radio,
      centro,
      puntos: puntos.map(([x, y]) => [x - centro[0], y - centro[1]]), // desde su centro
      direccion: [(centro[0] - GOLPE.x) / distancia, (centro[1] - GOLPE.y) / distancia],
      eje: eje.map((parte) => parte / largoEje),
      fuerza,
      giro,
      cercania,
      luz,
      seQueda,
      conArco,
    };
  }

  /* Rayitas finas alrededor del golpe */
  #crearAstillas() {
    const { GOLPE } = ESCENA;
    const azar = this.#azar;
    return Array.from({ length: 54 }, () => {
      const angulo = azar.numero() * VUELTA;
      const inicio = 4 + azar.numero() * 26;
      const final = inicio + 10 + azar.numero() ** 2 * 90;
      const desvio = angulo + azar.centrado() * .5;
      return [
        [GOLPE.x + Math.cos(angulo) * inicio, GOLPE.y + Math.sin(angulo) * inicio],
        [GOLPE.x + Math.cos(desvio) * final, GOLPE.y + Math.sin(desvio) * final],
      ];
    });
  }

  static #estaEnElTubo([x, y]) {
    return x > 846 && x < 1338 && y > 118 && y < 806;
  }

  static #crearContorno() {
    const contorno = new Path2D();
    contorno.moveTo(847, 158);
    contorno.quadraticCurveTo(1090, 92, 1337, 158);
    contorno.lineTo(1337, 752);
    contorno.quadraticCurveTo(1090, 834, 847, 752);
    contorno.closePath();
    return contorno;
  }


  /* ---------- Pintar ---------- */

  /* Se van descubriendo desde el golpe hacia fuera */
  pintarGrietas(pincel, avance) {
    const { GOLPE, CRISTAL } = ESCENA;
    const parte = Cuentas.limitar((avance - Cristal.#GRIETAS_DESDE) / Cristal.#GRIETAS_DURAN);
    if (!parte) return;

    pincel.save();
    pincel.clip(Cristal.#CONTORNO);
    pincel.beginPath();
    pincel.arc(GOLPE.x, GOLPE.y, Cristal.#ALCANCE_INICIAL + Cristal.#ALCANCE * parte ** 1.9, 0, VUELTA);
    pincel.clip();
    pincel.globalAlpha = Cuentas.limitar(parte * 5);
    pincel.drawImage(this.#hojaGrietas, CRISTAL.x, CRISTAL.y, CRISTAL.ancho, CRISTAL.alto);
    pincel.restore();
  }

  /* Los trozos que se quedan en el marco */
  pintarRestos(pincel) {
    const { CRISTAL } = ESCENA;
    pincel.drawImage(this.#hojaRestos, CRISTAL.x, CRISTAL.y, CRISTAL.ancho, CRISTAL.alto);
  }


  /* ---------- Hojas preparadas ----------
     Las grietas y los restos no cambian: se dibujan una vez para cada
     tamaño de pantalla y luego solo se copian. */

  preparar(anchoLienzo) {
    if (!anchoLienzo || this.#anchoPreparado === anchoLienzo) return;
    this.#anchoPreparado = anchoLienzo;

    const escala = anchoLienzo / ESCENA.ANCHO;
    this.#dibujarGrietas(Cristal.#abrirHoja(this.#hojaGrietas, escala));
    this.#dibujarRestos(Cristal.#abrirHoja(this.#hojaRestos, escala));
  }

  static #abrirHoja(hoja, escala) {
    const { x, y, ancho, alto } = ESCENA.CRISTAL;
    hoja.width = Math.ceil(ancho * escala);
    hoja.height = Math.ceil(alto * escala);
    const pincel = hoja.getContext('2d');
    pincel.setTransform(escala, 0, 0, escala, -x * escala, -y * escala);
    return pincel;
  }

  #dibujarGrietas(pincel) {
    this.#dibujarCarasConLuz(pincel);
    this.#dibujarLineas(pincel);
    this.#dibujarGolpe(pincel);
  }

  /* El vidrio ya no es liso: algunas caras devuelven la luz */
  #dibujarCarasConLuz(pincel) {
    for (const { puntos, centro, luz } of this.trozos) {
      if (luz <= .42) continue;
      const brillo = pincel.createLinearGradient(...puntos[0], ...puntos[2]);
      brillo.addColorStop(0, `rgba(225, 255, 246, ${(luz - .4) * .34})`);
      brillo.addColorStop(1, 'rgba(120, 230, 205, 0)');

      pincel.save();
      pincel.translate(...centro);
      pincel.fillStyle = brillo;
      pincel.fill(Cristal.#figura(puntos));
      pincel.restore();
    }
  }

  #dibujarLineas(pincel) {
    const lineas = new Path2D();
    const trazar = (...puntos) => puntos.forEach((punto, i) => (
      i ? lineas.lineTo(...punto) : lineas.moveTo(...punto)
    ));

    for (let r = 0; r < Cristal.#RADIOS; r++) {
      this.#radiales.forEach((radiales, a) => trazar(this.#nudos[a][r], radiales[r], this.#nudos[a + 1][r]));
    }
    for (const { anillo: a, radio: r, conArco } of this.trozos) {
      if (conArco && a > 0) {
        trazar(this.#nudos[a][r], this.#arcos[a][r], this.#nudos[a][(r + 1) % Cristal.#RADIOS]);
      }
    }

    // cada grieta tiene fondo: sombra, canto verdoso y filo de luz
    const capas = [
      { desvio: 2.6, color: 'rgba(1, 22, 20, .55)', grosor: 3.4 },
      { desvio: 1.2, color: 'rgba(70, 215, 180, .42)', grosor: 3.6 },
      { desvio: 0, color: 'rgba(238, 255, 250, .95)', grosor: 1.25 },
      { desvio: -1.3, color: 'rgba(200, 255, 240, .35)', grosor: .8 },
    ];
    pincel.lineJoin = 'round';
    for (const { desvio, color, grosor } of capas) {
      pincel.save();
      pincel.translate(desvio, desvio);
      pincel.strokeStyle = color;
      pincel.lineWidth = grosor;
      pincel.stroke(lineas);
      pincel.restore();
    }
  }

  /* El punto del golpe, machacado */
  #dibujarGolpe(pincel) {
    const { x, y } = ESCENA.GOLPE;
    const brillo = pincel.createRadialGradient(x, y, 0, x, y, 34);
    brillo.addColorStop(0, 'rgba(245, 255, 252, .8)');
    brillo.addColorStop(.35, 'rgba(205, 255, 240, .34)');
    brillo.addColorStop(1, 'rgba(180, 255, 235, 0)');
    pincel.fillStyle = brillo;
    pincel.fillRect(x - 40, y - 40, 80, 80);

    pincel.strokeStyle = 'rgba(232, 255, 248, .62)';
    pincel.lineWidth = .8;
    pincel.beginPath();
    for (const [desde, hasta] of this.#astillas) {
      pincel.moveTo(...desde);
      pincel.lineTo(...hasta);
    }
    pincel.stroke();
  }

  #dibujarRestos(pincel) {
    pincel.clip(Cristal.#CONTORNO);
    for (const { seQueda, centro, puntos, luz } of this.trozos) {
      if (!seQueda) continue;
      const figura = Cristal.#figura(puntos);

      pincel.save();
      pincel.translate(...centro);
      pincel.fillStyle = `rgba(140, 230, 208, ${.1 + luz * .16})`;
      pincel.fill(figura);
      pincel.strokeStyle = 'rgba(60, 200, 165, .5)';
      pincel.lineWidth = 5;
      pincel.stroke(figura);
      pincel.strokeStyle = 'rgba(238, 255, 250, .85)';
      pincel.lineWidth = 1.4;
      pincel.stroke(figura);
      pincel.restore();
    }
  }

  static #figura(puntos) {
    const figura = new Path2D();
    puntos.forEach((punto, i) => (i ? figura.lineTo(...punto) : figura.moveTo(...punto)));
    figura.closePath();
    return figura;
  }
}
