'use strict';

/* =========================================================
   COMPONENTES
   Lo que se mueve o se toca en todas las páginas. Si este archivo
   no carga, la web se lee entera igual.

   Cómo funciona: en el HTML, una pieza se marca con
   data-componente="nombre". Al final de este archivo, COMPONENTES
   dice qué clase corresponde a cada nombre, y se crea una por pieza.

   Para añadir una pieza nueva:
     1. Escribe aquí su clase. Recibe su elemento en el constructor.
     2. Apúntala en COMPONENTES.
     3. Pon data-componente en el HTML.
   ========================================================= */

const RAIZ = document.documentElement;


/* ---------- Conexión ---------- */

const Conexion = {
  /* Con ahorro de datos o mala señal, no se pide nada que no haga falta */
  get esLenta() {
    const red = navigator.connection;
    return Boolean(red && (red.saveData || /2g|3g/.test(red.effectiveType)));
  },
};


/* ---------- Al verse ----------
   Añade .esta-visto una sola vez, cuando la pieza entra en pantalla.
   El movimiento está en los estilos.

   data-visible="entero": espera a que esté bien dentro de la pantalla.
   Lo usan las huellas, para que se vea cada paso. */

class AlVerse {
  static #OPCIONES = {
    normal: { threshold: .35 },
    entero: { threshold: .5, rootMargin: '0px 0px -25% 0px' },
  };

  constructor(elemento) {
    const opciones = AlVerse.#OPCIONES[elemento.dataset.visible ?? 'normal'];

    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      elemento.classList.add('esta-visto');
      observador.disconnect();
    }, opciones);

    observador.observe(elemento);
  }
}


/* ---------- Barra de lectura ----------
   La mueve el navegador solo (css/componentes.css). Esto es para los que
   aún no saben hacerlo. */

class BarraLectura {
  #cabecera;

  constructor(cabecera) {
    if (window.CSS?.supports('animation-timeline: scroll()')) return;

    this.#cabecera = cabecera;
    for (const evento of ['scroll', 'resize', 'load', 'pageshow']) {
      addEventListener(evento, () => this.#actualizar(), { passive: true });
    }
  }

  #actualizar() {
    const recorrido = Math.max(1, RAIZ.scrollHeight - RAIZ.clientHeight);
    const leido = Math.min(1, Math.max(0, scrollY / recorrido));
    this.#cabecera.style.setProperty('--leido', leido.toFixed(4));
  }
}


/* ---------- Menú que marca por dónde vas ----------
   Solo en el inicio, donde los enlaces llevan a apartados de la misma
   página. Siempre hay uno marcado como mucho, también al subir.
   Los apartados sin enlace propio (el equipo, el camino, Instagram)
   cuentan como parte del anterior. */

class MenuActivo {
  static #ESPERA_TRAS_PULSAR = 500;
  static #ESPERA_TRAS_BAJAR = 150;

  #enlaces;                       // id del apartado -> enlace
  #enlaceDeSeccion = new Map();   // sección -> enlace que le toca
  #seccionesEnMedio = new Set();  // las que cruzan el centro de la pantalla
  #marcado = null;
  #viajando = false;              // se ha pulsado un enlace y aún no se ha llegado
  #reloj = 0;

  constructor(menu) {
    const internos = [...menu.querySelectorAll('a[href^="#"]')];
    if (!internos.length) return;

    this.#enlaces = new Map(internos.map((enlace) => [enlace.hash.slice(1), enlace]));
    this.#observarSecciones();
    this.#escucharViajes();
  }

  #observarSecciones() {
    const observador = new IntersectionObserver((entradas) => {
      for (const { target, isIntersecting } of entradas) {
        this.#seccionesEnMedio.delete(target);
        if (isIntersecting) this.#seccionesEnMedio.add(target);
      }
      this.#situar();
    }, { rootMargin: '-45% 0px -55% 0px' });

    let ultimo = null;
    for (const seccion of document.querySelectorAll('main > section')) {
      ultimo = this.#enlaces.get(seccion.id) ?? ultimo;
      this.#enlaceDeSeccion.set(seccion, ultimo);
      observador.observe(seccion);
    }
  }

  /* Al pulsar se marca el destino de golpe. Lo que se cruza por el camino
     no cuenta hasta llegar. */
  #escucharViajes() {
    document.addEventListener('click', (evento) => {
      const enlace = evento.target.closest('a[href^="#"]');
      if (!enlace) return;
      this.#viajando = true;
      this.#marcar(this.#enlaces.get(enlace.hash.slice(1)) ?? null);
      this.#llegarEn(MenuActivo.#ESPERA_TRAS_PULSAR);
    });

    addEventListener('scroll', () => {
      if (this.#viajando) this.#llegarEn(MenuActivo.#ESPERA_TRAS_BAJAR);
    }, { passive: true });

    for (const evento of ['wheel', 'touchmove']) {
      addEventListener(evento, () => this.#llegar(), { passive: true });
    }
  }

  #llegarEn(milisegundos) {
    clearTimeout(this.#reloj);
    this.#reloj = setTimeout(() => this.#llegar(), milisegundos);
  }

  #llegar() {
    if (!this.#viajando) return;
    this.#viajando = false;
    clearTimeout(this.#reloj);
    this.#situar();
  }

  #situar() {
    if (this.#viajando || !this.#seccionesEnMedio.size) return;
    const seccion = [...this.#seccionesEnMedio].pop();
    this.#marcar(this.#enlaceDeSeccion.get(seccion));
  }

  #marcar(enlace) {
    if (enlace === this.#marcado) return;
    this.#marcado?.removeAttribute('aria-current');
    enlace?.setAttribute('aria-current', 'true');
    this.#marcado = enlace;
  }
}


/* ---------- Clip de una finalización ----------
   Parado con su foto. Al pulsar se ve una vez y vuelve la foto.
   Nunca hay dos en marcha. */

class Clip {
  static #abierto = null;

  #caja;
  #video;
  #boton;
  #etiqueta;

  constructor(caja) {
    this.#caja = caja;
    this.#video = caja.querySelector('video');
    this.#boton = caja.querySelector('button');
    this.#etiqueta = this.#boton.getAttribute('aria-label');

    this.#video.muted = true;
    this.#video.addEventListener('playing', () => {
      caja.classList.add('esta-abierto');
      this.#anunciar(true);
    });
    this.#video.addEventListener('pause', () => this.#anunciar(false));
    this.#video.addEventListener('ended', () => this.#volverALaFoto());
    this.#boton.addEventListener('click', () => this.#alternar());

    // si sale de la pantalla, se para
    new IntersectionObserver(([entrada]) => {
      if (!entrada.isIntersecting) this.#volverALaFoto();
    }).observe(caja);
  }

  #alternar() {
    if (!this.#video.paused) {
      this.#video.pause();
      return;
    }
    if (Clip.#abierto !== this) Clip.#abierto?.#volverALaFoto();
    Clip.#abierto = this;
    this.#video.play().catch(() => this.#anunciar(false));
  }

  #volverALaFoto() {
    this.#video.pause();
    this.#caja.classList.remove('esta-abierto');
    if (this.#video.currentTime) this.#video.currentTime = 0;
  }

  #anunciar(enMarcha) {
    this.#caja.classList.toggle('esta-en-marcha', enMarcha);
    this.#boton.setAttribute('aria-label', enMarcha ? 'Parar el vídeo' : this.#etiqueta);
  }
}


/* ---------- Ingrediente secreto ----------
   Se destapa al tocarlo. Vale toda la línea, también "Toca para destaparlo". */

class Secreto {
  constructor(boton) {
    boton.closest('.secreto').addEventListener('click', () => {
      boton.classList.add('esta-abierto');
      boton.removeAttribute('aria-label');
    }, { once: true });
  }
}


/* ---------- Golpazo ----------
   Un golpe de manga a pantalla completa, que se va solo. No es una pieza
   de la página: lo lanzan los frascos y la palabra secreta. */

class Golpazo {
  static DURACION = 1300;
  static #ocupado = false;

  static lanzar() {
    if (this.#ocupado || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.#ocupado = true;

    const capa = this.#dibujar();
    document.body.append(capa);
    setTimeout(() => {
      capa.remove();
      this.#ocupado = false;
    }, this.DURACION);
  }

  static #dibujar() {
    const capa = document.createElement('div');
    capa.className = 'golpazo';
    capa.setAttribute('aria-hidden', 'true');

    const cara = new Image();
    cara.className = 'golpazo__cara';
    cara.src = 'img/cara.webp';
    cara.alt = '';

    const grito = document.createElement('span');
    grito.className = 'golpazo__grito';
    grito.textContent = 'ゴゴゴ';

    capa.append(cara, grito);
    return capa;
  }
}


/* ---------- Frasco de la marca ----------
   Aguanta dos golpes y al tercero se rompe. Roto no cuenta más golpes. */

class Frasco {
  static #RESISTENCIA = 3;

  #frasco;

  constructor(frasco) {
    this.#frasco = frasco;
    frasco.addEventListener('click', () => this.#golpear());
    frasco.addEventListener('animationend', () => frasco.classList.remove('esta-temblando'));
  }

  #golpear() {
    const golpes = Number(this.#frasco.dataset.golpes ?? 0) + 1;
    if (golpes > Frasco.#RESISTENCIA) return;
    this.#frasco.dataset.golpes = golpes;
    this.#frasco.classList.add('esta-temblando');

    if (golpes === Frasco.#RESISTENCIA) {
      Golpazo.lanzar();
      setTimeout(() => delete this.#frasco.dataset.golpes, Golpazo.DURACION);
    }
  }
}


/* ---------- Palabra secreta: quien escriba "goblin" lo despierta ---------- */

class PalabraSecreta {
  static #PALABRA = 'goblin';

  #escrito = '';

  constructor() {
    addEventListener('keydown', (evento) => this.#leer(evento));
  }

  #leer({ key, ctrlKey, metaKey, altKey }) {
    if (key.length !== 1 || ctrlKey || metaKey || altKey) return;
    this.#escrito = (this.#escrito + key.toLowerCase()).slice(-PalabraSecreta.#PALABRA.length);
    if (this.#escrito !== PalabraSecreta.#PALABRA) return;
    this.#escrito = '';
    Golpazo.lanzar();
  }
}


/* ---------- Fotos adelantadas ----------
   Cuando lo de arriba ya está, las fotos de más abajo se piden de dos en
   dos: al llegar ya están. Con ahorro de datos o mala conexión, no. */

class FotosAdelantadas {
  static #A_LA_VEZ = 2;

  #pendientes = [];

  constructor() {
    // en el inicio, primero la escena de la portada (js/portada/portada.js)
    const aviso = document.querySelector('.portada') ? 'portada:lista' : 'load';
    addEventListener(aviso, () => this.#empezar(), { once: true });
  }

  #empezar() {
    if (Conexion.esLenta) return;

    this.#pendientes = [...document.querySelectorAll('img[loading="lazy"]')];
    for (let i = 0; i < FotosAdelantadas.#A_LA_VEZ; i++) this.#siguiente();
  }

  #siguiente() {
    const foto = this.#pendientes.shift();
    if (!foto) return;

    foto.loading = 'eager';
    if (foto.complete) {
      this.#siguiente();
      return;
    }
    foto.addEventListener('load', () => this.#siguiente(), { once: true });
    foto.addEventListener('error', () => this.#siguiente(), { once: true });
  }
}


/* ---------- Arranque ---------- */

const COMPONENTES = {
  'al-verse': AlVerse,
  'barra-lectura': BarraLectura,
  'menu-activo': MenuActivo,
  clip: Clip,
  secreto: Secreto,
  frasco: Frasco,
};

RAIZ.classList.add('con-js');
addEventListener('load', () => setTimeout(() => RAIZ.classList.add('con-bajada-suave'), 300));

for (const elemento of document.querySelectorAll('[data-componente]')) {
  new COMPONENTES[elemento.dataset.componente](elemento);
}

new FotosAdelantadas();
new PalabraSecreta();
