'use strict';

/* =========================================================
   PORTADA
   Junta todas las piezas y las mueve según lo que se baja.

   En el ordenador, al bajar, el duende despierta, el cristal se agrieta,
   se rompe y sale. En móvil y tableta duerme en su cápsula, con el agua
   moviéndose.

   Al entrar se ve una imagen fija con el duende ya dentro. Esto se prepara
   detrás, por partes, y la releva cuando está listo. Si algo falla, se
   queda la imagen fija.
   ========================================================= */

class Portada {
  /* [lo bajado, avance del duende]: despierta enseguida, rompe el cristal
     antes de la mitad y sale */
  static #MARCHA = [[0, 0], [.12, .3], [.4, .5], [.94, 1], [1, 1]];

  static #FRENADA = .065;        // segundos que tarda en alcanzar lo bajado
  static #CASI_IGUAL = .0008;

  static #ETIQUETA_TACTIL = 'Un duende dormido en una cápsula de laboratorio, con el agua en movimiento';

  #zona;
  #laboratorio;
  #lienzo;
  #etiqueta;
  #tactil = matchMedia(ESCENA.TACTIL);

  #capsula = Imagenes.pedir('lab-capsula');
  #vacia = Imagenes.pedir('lab-vacia');
  #particulas = new Particulas();
  #cristal = new Cristal();
  #duende;
  #pintor;
  #camara;
  #ritmo = new Ritmo(() => this.#ajustarTamano());

  #avance = 0;
  #avanceIntermedio = 0;
  #avancePintado = -1;
  #hayQueRepintar = true;
  #seVe = true;
  #parada = false;       // un móvil que no puede: el agua se queda quieta
  #cuadroAnterior = 0;

  constructor(zona) {
    this.#zona = zona;
    this.#laboratorio = zona.querySelector('.laboratorio');
    this.#lienzo = zona.querySelector('canvas');
    this.#etiqueta = this.#lienzo.getAttribute('aria-label');
    this.#duende = new Duende(this.#lienzo);
    this.#camara = new Camara(zona);
    this.#pintor = new Pintor({
      lienzo: this.#lienzo,
      capsula: this.#capsula,
      vacia: this.#vacia,
      duende: this.#duende,
      cristal: this.#cristal,
      derrame: new Derrame(this.#particulas.polvo),
    });
  }

  static avisarLista() {
    dispatchEvent(new Event('portada:lista')); // la espera FotosAdelantadas, en js/componentes.js
  }


  /* ---------- Arranque ---------- */

  async iniciar() {
    await this.#relevarImagenFija();
    this.#escuchar();
    this.#pedirCuadro();

    if (this.#tactil.matches) {
      await this.#quedarseDormido();
    }
    await this.#prepararRotura();
  }

  /* Lo justo para sustituir a la imagen fija */
  async #relevarImagenFija() {
    this.#ajustarTamano();
    this.#avance = this.#avanceIntermedio = this.#avanceDeseado();
    await Imagenes.esperar([this.#capsula, this.#vacia, this.#duende.dormido]);

    await this.#crearLiquido();
    if (!this.#pintor.liquido) await Imagenes.esperar([this.#pintor.pedirAguaDibujada()]);

    if (this.#tactil.matches) {
      this.#lienzo.setAttribute('aria-label', Portada.#ETIQUETA_TACTIL);
    } else {
      await Portada.#respiro();
      this.#cristal.preparar(this.#lienzo.width);
      await Portada.#respiro();
    }

    this.#pintor.pintar(this.#avance, 0);
    this.#zona.classList.add('esta-lista');
  }

  /* Móvil y tableta: no hace falta nada de la rotura. Solo sigue si es una
     ventana de ordenador que se agranda. */
  async #quedarseDormido() {
    this.#ritmo.empezarAMedir();
    if (!Conexion.esLenta) await this.#moverCientificos();

    if (this.#tactil.matches) {
      await new Promise((resolver) => {
        this.#tactil.addEventListener('change', resolver, { once: true });
      });
    }

    if (this.#parada) {
      this.#parada = false;
      this.#pedirCuadro();
    }
    this.#ritmo.volverAProbar();
    this.#lienzo.setAttribute('aria-label', this.#etiqueta);
  }

  /* Lo que hará falta al bajar */
  async #prepararRotura() {
    const dibujos = this.#duende.traerDibujos(() => { this.#hayQueRepintar = true; });
    await this.#crearEsquirlas();
    await dibujos;
    this.#ritmo.empezarAMedir();
    await this.#moverCientificos();
  }

  async #crearLiquido() {
    const nuevo = await Liquido.crear({
      fondo: this.#vacia,
      alPerderse: () => this.#pintor.pedirAguaDibujada(),
      alVolver: () => this.#crearLiquido(),
    });
    this.#pintor.liquido = nuevo ?? this.#pintor.liquido;
    this.#hayQueRepintar = true;
  }

  async #crearEsquirlas() {
    this.#pintor.esquirlas = await Esquirlas.crear({
      lienzoPrincipal: this.#lienzo,
      trozos: this.#cristal.trozos,
      particulas: this.#particulas,
      alVolver: () => this.#crearEsquirlas(),
    });
  }

  /* Los mueven los estilos (css/portada.css) cuando sus dibujos ya están */
  async #moverCientificos() {
    const talla = innerWidth <= 760 ? '-movil' : '';
    await Imagenes.esperar([
      `lab-doca-mueve${talla}`,
      `lab-docb-mueve${talla}`,
      'lab-doca-cuerpo',
      'lab-docb-cuerpo',
    ].map(Imagenes.pedir));
    this.#zona.classList.add('esta-viva');
    Portada.avisarLista();
  }

  #escuchar() {
    addEventListener('resize', () => this.#ajustarTamano());

    new IntersectionObserver((entradas) => {
      const seVeia = this.#seVe;
      this.#seVe = entradas[entradas.length - 1].isIntersecting;
      this.#zona.classList.toggle('esta-fuera', !this.#seVe || this.#parada);
      if (this.#seVe && !seVeia) this.#pedirCuadro();
    }).observe(this.#zona);
  }

  /* Deja respirar a la página entre dos trabajos pesados */
  static #respiro() {
    return new Promise((resolver) => setTimeout(resolver));
  }


  /* ---------- Cuánto se ha bajado ---------- */

  #avanceDeseado() {
    if (this.#tactil.matches) return 0;
    const { top, height } = this.#zona.getBoundingClientRect();
    const recorrido = Math.max(1, height - document.documentElement.clientHeight);
    return Duende.paradaMasCercana(Portada.#segunLoBajado(Cuentas.limitar(-top / recorrido)));
  }

  static #segunLoBajado(bajado) {
    const marcha = Portada.#MARCHA;
    let i = 1;
    while (i < marcha.length - 1 && bajado > marcha[i][0]) i++;
    const [desde, avanceDesde] = marcha[i - 1];
    const [hasta, avanceHasta] = marcha[i];
    return Cuentas.limitar(avanceDesde + (avanceHasta - avanceDesde) * (bajado - desde) / (hasta - desde));
  }

  #ajustarTamano() {
    const maxima = innerWidth <= 760 ? 1.75 : 1.15;
    const nitidez = Math.min(devicePixelRatio || 1, maxima) * this.#ritmo.nitidez;
    const ancho = Math.round(this.#laboratorio.offsetWidth * nitidez);
    if (!ancho || this.#lienzo.width === ancho) return;

    this.#lienzo.width = ancho;
    this.#lienzo.height = Math.round(ancho * ESCENA.ALTO / ESCENA.ANCHO);
    this.#hayQueRepintar = true;
  }


  /* ---------- Cada cuadro ---------- */

  #pedirCuadro() {
    requestAnimationFrame((ahora) => this.#cuadro(ahora));
  }

  #cuadro(ahora) {
    if (!this.#seVe || this.#parada) return;

    const segundos = ahora / 1000;
    const milisegundos = ahora - this.#cuadroAnterior;
    const pasado = Cuentas.limitar(milisegundos / 1000, .001, .05);
    this.#cuadroAnterior = ahora;

    this.#ritmo.anotar(milisegundos);
    if (this.#tactil.matches && this.#ritmo.noPuede) {
      this.#parada = true;
      this.#zona.classList.add('esta-fuera');
      return;
    }

    this.#acercarse(this.#avanceDeseado(), pasado);
    this.#pintar(segundos);
    this.#camara.mover(this.#avance, segundos, pasado);
    this.#pedirCuadro();
  }

  /* Dos frenos seguidos: arranca y para suave, igual en pantallas de 60 y
     de 120 cuadros por segundo */
  #acercarse(deseado, pasado) {
    const parte = 1 - Math.exp(-pasado / Portada.#FRENADA);
    this.#avanceIntermedio += (deseado - this.#avanceIntermedio) * parte;
    this.#avance += (this.#avanceIntermedio - this.#avance) * parte;

    const falta = Math.max(Math.abs(deseado - this.#avance), Math.abs(deseado - this.#avanceIntermedio));
    if (falta < Portada.#CASI_IGUAL) this.#avance = this.#avanceIntermedio = deseado;
  }

  #pintar(segundos) {
    // ya fuera y quieto, no hay nada que repintar
    const seMueve = this.#avance !== this.#avancePintado || this.#avance < ESCENA.DUENDE_QUIETO;
    if (!this.#hayQueRepintar && !seMueve) return;

    if (this.#hayQueRepintar && !this.#tactil.matches) this.#cristal.preparar(this.#lienzo.width);
    this.#hayQueRepintar = false;
    this.#avancePintado = this.#avance;
    this.#pintor.pintar(this.#avance, segundos);
  }
}


/* ---------- Arranque ---------- */

(async () => {
  const zona = document.querySelector('.portada');

  // con las animaciones apagadas basta la imagen fija
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    zona.classList.add('esta-quieta');
    Portada.avisarLista();
    return;
  }

  try {
    await Imagenes.prepararDobleClic();
    await new Portada(zona).iniciar();
  } catch (error) {
    console.error(error);
    Portada.avisarLista(); // las fotos de abajo se cargan igual
  }
})();
