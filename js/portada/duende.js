'use strict';

/* =========================================================
   PORTADA · DUENDE
   52 dibujos (img/duende) y el paso suave de uno a otro.
   Salen de material/duende3d.html; CAJAS_DUENDE dice dónde va cada uno.
   ========================================================= */

class Duende {
  static #ULTIMO = CAJAS_DUENDE.length - 1;

  /* Dormido casi no se mueve: hasta el 18 basta un dibujo de cada tres */
  static #USADOS = CAJAS_DUENDE.map((_, numero) => numero).filter((numero) => numero > 18 || numero % 3 === 0);

  /* Los primeros dibujos con el cristal ya roto del todo. Al parar de
     bajar, nunca se queda a medio romper. */
  static #PRIMERO_LIBRE = 29;

  /* Dos dibujos con más diferencia de altura que esta no se funden */
  static #SALTO_MAXIMO = 70;

  static #PASOS_DE_FUNDIDO = 20;
  static #DESCARGAS_A_LA_VEZ = 4;
  static #LIENZO_PEQUENO = 1120;

  #lienzo;
  #dibujos;
  #postura = null;
  #mezcla = document.createElement('canvas');
  #pincel = this.#mezcla.getContext('2d');

  constructor(lienzo) {
    this.#lienzo = lienzo;
    this.#dibujos = [Imagenes.pedir('duende/00')];
  }

  /* El dormido, lo único que hace falta para empezar */
  get dormido() {
    return this.#dibujos[0];
  }

  /* Cambia cuando cambia la postura: sirve para no repintar sin motivo */
  get clave() {
    return this.#postura ? this.#postura.clave : -1;
  }


  /* ---------- Traer los dibujos ---------- */

  /* Primero uno de cada ocho y luego los huecos: si se baja muy pronto,
     ya hay movimiento. Avisa cada vez que llega uno. */
  async traerDibujos(alLlegar) {
    const enPequeno = this.#lienzo.width <= Duende.#LIENZO_PEQUENO && !Imagenes.esDobleClic;
    const carpeta = enPequeno ? 'duende/m/' : 'duende/'; // los pequeños pesan la mitad

    const orden = new Set();
    for (const salto of [8, 4, 2, 1]) {
      for (let i = salto; i < Duende.#USADOS.length; i += salto) orden.add(i);
    }
    const cola = [...orden];

    const traer = async () => {
      while (cola.length) {
        const i = cola.shift();
        const numero = String(Duende.#USADOS[i]).padStart(2, '0');
        this.#dibujos[i] = await Duende.#preparar(Imagenes.pedir(carpeta + numero));
        alLlegar();
      }
    };
    await Promise.all(Array.from({ length: Duende.#DESCARGAS_A_LA_VEZ }, traer));
  }

  /* Se deja listo antes de usarlo, para que no haya tirones */
  static async #preparar(imagen) {
    try {
      await imagen.decode();
      return await createImageBitmap(imagen);
    } catch {
      return imagen;
    }
  }


  /* ---------- Postura ---------- */

  /* Entre dos dibujos se funde uno con otro, llevando los dos al mismo
     sitio y tamaño: así el movimiento es continuo. */
  colocar(avance) {
    const { desde, hasta, fundido } = this.#elegirDibujos(avance);
    if (!Imagenes.estaLista(this.#dibujos[desde])) {
      this.#postura = null;
      return;
    }

    const clave = fundido === 1 ? hasta : desde + fundido;
    if (this.#sirveLaPostura(clave, desde)) return;

    const comun = { clave, origen: this.#dibujos[desde], anchoLienzo: this.#lienzo.width };
    if (fundido === 0 || fundido === 1) {
      const elegido = fundido ? hasta : desde;
      const imagen = this.#dibujos[elegido];
      this.#postura = { ...comun, imagen, caja: Duende.#cajaDe(elegido), ancho: imagen.width, alto: imagen.height };
      return;
    }
    this.#postura = { ...comun, ...this.#fundir(desde, hasta, fundido) };
  }

  #elegirDibujos(avance) {
    const usados = Duende.#USADOS;
    const buscado = avance * Duende.#ULTIMO;

    let desde = usados.length - 1;
    while (desde > 0 && usados[desde] > buscado) desde--;
    const hasta = Math.min(desde + 1, usados.length - 1);

    let fundido = hasta > desde ? (buscado - usados[desde]) / (usados[hasta] - usados[desde]) : 0;
    if (!Imagenes.estaLista(this.#dibujos[hasta])) fundido = 0;

    // si ese aún no ha llegado, vale el anterior que sí esté
    if (!Imagenes.estaLista(this.#dibujos[desde])) {
      while (desde > 0 && !Imagenes.estaLista(this.#dibujos[desde])) desde--;
      fundido = 0;
    }

    const cambioDeAltura = Math.abs(Duende.#cajaDe(desde)[3] - Duende.#cajaDe(hasta)[3]);
    if (cambioDeAltura > Duende.#SALTO_MAXIMO) fundido = fundido < .5 ? 0 : 1;

    fundido = Math.round(fundido * Duende.#PASOS_DE_FUNDIDO) / Duende.#PASOS_DE_FUNDIDO;
    return { desde, hasta, fundido };
  }

  #sirveLaPostura(clave, desde) {
    const postura = this.#postura;
    return postura !== null
      && postura.clave === clave
      && postura.origen === this.#dibujos[desde]
      && postura.anchoLienzo === this.#lienzo.width;
  }

  #fundir(desde, hasta, fundido) {
    const cajaA = Duende.#cajaDe(desde);
    const cajaB = Duende.#cajaDe(hasta);
    const caja = cajaA.map((medida, i) => medida + (cajaB[i] - medida) * fundido);

    const escala = Math.min(1.3, this.#lienzo.width / ESCENA.ANCHO);
    const ancho = Math.ceil(caja[2] * escala);
    const alto = Math.ceil(caja[3] * escala);
    const mezcla = this.#mezcla;
    if (mezcla.width < ancho || mezcla.height < alto) {
      mezcla.width = Math.max(mezcla.width, ancho);
      mezcla.height = Math.max(mezcla.height, alto);
    }

    const pincel = this.#pincel;
    pincel.globalCompositeOperation = 'source-over';
    pincel.clearRect(0, 0, mezcla.width, mezcla.height);
    pincel.globalAlpha = 1 - fundido;
    pincel.drawImage(this.#dibujos[desde], 0, 0, ancho, alto);
    pincel.globalCompositeOperation = 'lighter';
    pincel.globalAlpha = fundido;
    pincel.drawImage(this.#dibujos[hasta], 0, 0, ancho, alto);
    pincel.globalAlpha = 1;

    return { imagen: mezcla, caja, ancho, alto };
  }

  static #cajaDe(i) {
    return CAJAS_DUENDE[Duende.#USADOS[i]];
  }


  /* ---------- Pintar ---------- */

  pintar(pincel, avance, flote) {
    if (!this.#postura) return;
    const { imagen, ancho, alto, caja: [x, y, anchoCaja, altoCaja] } = this.#postura;

    // ya fuera, un paso más atrás para que se vean los pies
    const retirada = Cuentas.suavizar(.76, .95, avance);
    const escala = 1 - .06 * retirada;

    pincel.drawImage(
      imagen,
      0, 0, ancho, alto,
      x + anchoCaja * (1 - escala) / 2,
      y + flote + altoCaja * (1 - escala) - 34 * retirada,
      anchoCaja * escala,
      altoCaja * escala,
    );
  }

  /* Sube y baja en el agua mientras duerme */
  static flote(avance, segundos) {
    return Math.sin(segundos * .9) * 5 * (1 - Cuentas.suavizar(.1, .28, avance));
  }

  /* Al parar de bajar: el dibujo entero más cercano, sin fundir */
  static paradaMasCercana(avance) {
    const libre = Duende.#PRIMERO_LIBRE / Duende.#ULTIMO;
    if (avance > ESCENA.ROTURA && avance < libre) return libre;

    const buscado = avance * Duende.#ULTIMO;
    const cercano = Duende.#USADOS.reduce((mejor, numero) => (
      Math.abs(numero - buscado) < Math.abs(mejor - buscado) ? numero : mejor
    ));
    return cercano / Duende.#ULTIMO;
  }
}
