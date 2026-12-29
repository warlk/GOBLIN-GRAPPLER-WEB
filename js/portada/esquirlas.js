'use strict';

/* =========================================================
   PORTADA · ESQUIRLAS
   Lo que sale volando al romperse: trozos de cristal, gotas y polvo.
   Va en su propio lienzo y en una sola orden: la tarjeta gráfica
   calcula el giro de cada trozo. Dibujado a mano costaba 15 ms por cuadro.
   ========================================================= */


/* ---------- Gotas y polvo ---------- */

class Particulas {
  gotas;
  polvo;

  constructor() {
    const azar = new Azar(Azar.ESQUIRLAS);

    this.gotas = Array.from({ length: 150 }, () => ({
      x: 880 + azar.numero() * 420,
      y: 200 + azar.numero() * 560,
      velocidad: [azar.centrado() * 900, -120 - azar.numero() * 420],
      radio: 1.2 + azar.numero() ** 2 * 6,
    }));

    this.polvo = Array.from({ length: 110 }, () => {
      const angulo = azar.numero() * VUELTA;
      const fuerza = 120 + azar.numero() * 760;
      return {
        velocidad: [Math.cos(angulo) * fuerza, Math.sin(angulo) * fuerza * .8 - 160],
        radio: 1 + azar.numero() * 3.4,
        giro: azar.numero() * 6,
      };
    });
  }
}


/* ---------- Programas de la tarjeta ---------- */

/* Qué es cada triángulo. Los mismos números, en ESQUIRLAS_VERTICES. */
const PIEZA = { CARA_DE_ATRAS: 0, CANTO: 1, CARA_DE_DELANTE: 2, DESTELLO: 3, GOTA: 4, POLVO: 5 };

const ESQUIRLAS_VERTICES = `
attribute vec4 punto;     // x, y, z y que pieza es
attribute vec4 salida;    // de donde sale (x, y) y con que velocidad (x, y)
attribute vec4 rotacion;  // eje (x, y, z) y vueltas
attribute vec4 aspecto;   // cercania o radio, nada, luz, distancia al borde
attribute vec2 lado;      // direccion del canto
uniform float momento;    // 0 al romperse, 1 al final

varying vec4 color;
varying vec3 dibujo;      // lo que necesita ESQUIRLAS_PIXELES segun la pieza

float suavizar(float a, float b, float v) {
  v = clamp((v - a) / (b - a), 0., 1.);
  return v * v * (3. - 2. * v);
}

mat3 girar(vec3 e, float angulo) {
  float s = sin(angulo), c = cos(angulo), w = 1. - c;
  return mat3(
    c + e.x * e.x * w,       e.y * e.x * w + e.z * s, e.z * e.x * w - e.y * s,
    e.x * e.y * w - e.z * s, c + e.y * e.y * w,       e.z * e.y * w + e.x * s,
    e.x * e.z * w + e.y * s, e.y * e.z * w - e.x * s, c + e.z * e.z * w);
}

void main() {
  float pieza = punto.w;
  vec2 sitio;
  dibujo = vec3(0);

  if (pieza < 3.5) {
    // un trozo de cristal: sale despacio, gira y cae
    float impulso = pow(momento, .8);
    sitio = vec2(
      salida.x + salida.z * impulso,
      salida.y + salida.w * impulso - 90. * impulso + 1500. * momento * momento);
    float opacidad = (1. - suavizar(.36, .64, momento)) * suavizar(590., 790., sitio.x);

    mat3 giro = girar(rotacion.xyz, rotacion.w * momento);
    vec3 cara = giro[2];
    float brillo = pow(max(0., dot(vec3(cara.xy, abs(cara.z)), vec3(-.42, -.62, .66))), 14.);

    if (pieza > 2.5) { // destello
      sitio += punto.xy * 34. * brillo * step(.55, brillo);
      dibujo = vec3(punto.xy, 3.);
      color = vec4(1., 1., 1., opacidad * brillo);
    } else {
      vec3 girado = giro * punto.xyz;
      sitio += girado.xy * 1500. / max(320., 1500. - aspecto.x * impulso * 620. - girado.z);
      if (pieza < .5) { // cara de atras
        color = vec4(.157, .588, .5, .16 + .1 * aspecto.z);
      } else if (pieza < 1.5) { // canto
        color = giro[1].y * lado.x - giro[0].y * lado.y > 0.
          ? vec4(.765, .96, .87, .82)
          : vec4(.345, .8, .667, .82);
      } else { // cara de delante
        color = vec4(
          vec3(.51, .882, .804) + brillo * vec3(.45, .118, .176),
          clamp(.12 + .16 * (1. - abs(cara.z)) + .1 * aspecto.z + .75 * brillo, 0., 1.));
        dibujo = vec3(aspecto.w, .55 + .4 * brillo, 2.);
      }
      color.a *= opacidad;
    }
  } else {
    float opacidad = 1. - suavizar(.3, .5, momento);
    if (pieza < 4.5) { // gota: se alarga al caer
      sitio = vec2(
        salida.x + salida.z * momento,
        salida.y + salida.w * momento * 1.6 + 1900. * momento * momento);
      opacidad *= step(sitio.y, 975.) * step(620., sitio.x);
      sitio += punto.xy * aspecto.x * vec2(1., 1. + 3. * momento);
      dibujo = vec3(punto.xy, 4.);
      color = vec4(.43, .843, .753, .6 * opacidad);
    } else { // polvo
      sitio = vec2(
        salida.x + salida.z * momento * 1.5,
        salida.y + salida.w * momento * 1.5 + 1500. * momento * momento);
      opacidad *= step(sitio.y, 975.) * step(620., sitio.x);
      float angulo = punto.x + rotacion.w + momento * 20.;
      sitio += vec2(cos(angulo), sin(angulo)) * punto.y;
      color = vec4(.925, 1., .98, .85 * opacidad);
    }
  }

  gl_Position = vec4(sitio.x / ${ESCENA.ANCHO / 2}. - 1., 1. - sitio.y / ${ESCENA.ALTO / 2}., 0., 1.);
}`;

const ESQUIRLAS_PIXELES = `
precision mediump float;
varying vec4 color;
varying vec3 dibujo;

void main() {
  vec4 c = color;

  if (dibujo.z > 3.5) { // gota redonda, con su brillo
    c.a *= smoothstep(1., .86, length(dibujo.xy));
    float brillo = smoothstep(.36, .26, length(dibujo.xy - vec2(-.3, -.4)));
    c = mix(c, vec4(.96, 1., .99, min(1., color.a * 1.5)), brillo);
  } else if (dibujo.z > 2.5) { // destello en cruz
    vec2 d = abs(dibujo.xy);
    float lejos = max(d.x, d.y);
    c.a *= smoothstep(.05, .0, min(d.x, d.y) * (1. + 3. * lejos)) * smoothstep(1., .2, lejos);
  } else if (dibujo.z > 1.5) { // cara de delante, con el filo iluminado
    float filo = smoothstep(1.7, .7, dibujo.x);
    c = vec4(
      mix(c.rgb, vec3(.94, 1., .985), filo),
      mix(c.a, max(c.a, dibujo.y * min(1., c.a * 8.)), filo));
  }

  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;


/* ---------- El vuelo ---------- */

class Esquirlas {
  static #GROSOR = 4.5;    // la mitad de lo que mide el vidrio
  static #DURACION = .64;  // a partir de aquí ya no se ve nada
  static #CUADRADO = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  static #CAMPOS = [['punto', 4], ['salida', 4], ['rotacion', 4], ['aspecto', 4], ['lado', 2]];

  #lienzo;
  #gl;
  #lienzoPrincipal;
  #momento;
  #vertices;
  #visible = false;
  #perdido = false;

  /* Devuelve null si no hay tarjeta gráfica: el cristal se rompe igual,
     pero sin trozos volando. alVolver: la tarjeta se ha recuperado. */
  static async crear({ lienzoPrincipal, trozos, particulas, alVolver }) {
    const lienzo = document.createElement('canvas');
    const gl = lienzo.getContext('webgl', { premultipliedAlpha: true, antialias: true });
    if (!gl) return null;

    const programa = await ProgramaGrafico.crear(gl, ESQUIRLAS_VERTICES, ESQUIRLAS_PIXELES);
    if (!programa) return null;

    const esquirlas = new Esquirlas(lienzo, gl, programa, lienzoPrincipal, trozos, particulas);
    lienzo.addEventListener('webglcontextlost', (evento) => {
      evento.preventDefault();
      esquirlas.#perdido = true;
      lienzo.remove();
    });
    lienzo.addEventListener('webglcontextrestored', alVolver);
    return esquirlas;
  }

  constructor(lienzo, gl, programa, lienzoPrincipal, trozos, particulas) {
    this.#lienzo = lienzo;
    this.#gl = gl;
    this.#lienzoPrincipal = lienzoPrincipal;

    const datos = [
      ...trozos.filter((trozo) => !trozo.seQueda).flatMap(Esquirlas.#verticesDeTrozo),
      ...particulas.gotas.flatMap(Esquirlas.#verticesDeGota),
      ...particulas.polvo.flatMap(Esquirlas.#verticesDePolvo),
    ].flat();
    this.#vertices = ProgramaGrafico.repartir(gl, programa, datos, Esquirlas.#CAMPOS);
    this.#momento = gl.getUniformLocation(programa, 'momento');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    lienzo.setAttribute('aria-hidden', 'true');
    lienzo.style.visibility = 'hidden';
    lienzoPrincipal.after(lienzo);
  }


  /* ---------- Vértices: 18 números cada uno, en el orden de #CAMPOS ---------- */

  static #verticesDeTrozo({ puntos, centro, direccion, eje, fuerza, giro, cercania, luz }) {
    const G = Esquirlas.#GROSOR;
    const empuje = [
      direccion[0] * fuerza * (direccion[0] < 0 ? .55 : 1), // hacia el texto, menos
      direccion[1] * fuerza * .7,
    ];
    const vertice = (x, y, z, pieza, distanciaAlBorde = 0, lado = [0, 0]) => (
      [x, y, z, pieza, ...centro, ...empuje, ...eje, giro, cercania, 0, luz, distanciaAlBorde, ...lado]
    );
    const bordes = puntos.map((punto, i) => [punto, puntos[(i + 1) % puntos.length]]);

    const cara = (z, pieza) => bordes.flatMap(([a, b]) => {
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const distancia = Math.abs(a[0] * b[1] - a[1] * b[0]) / largo;
      return [vertice(0, 0, z, pieza, distancia), vertice(...a, z, pieza), vertice(...b, z, pieza)];
    });
    const canto = ([a, b]) => {
      const lado = [b[0] - a[0], b[1] - a[1]];
      return [[a, G], [b, G], [b, -G], [a, G], [b, -G], [a, -G]]
        .map(([punto, z]) => vertice(...punto, z, PIEZA.CANTO, 0, lado));
    };

    // de atrás hacia delante
    return [
      ...cara(-G, PIEZA.CARA_DE_ATRAS),
      ...bordes.flatMap(canto),
      ...cara(G, PIEZA.CARA_DE_DELANTE),
      ...Esquirlas.#CUADRADO.map((esquina) => vertice(...esquina, 0, PIEZA.DESTELLO)),
    ];
  }

  static #verticesDeGota({ x, y, velocidad, radio }) {
    return Esquirlas.#CUADRADO.map((esquina) => (
      [...esquina, 0, PIEZA.GOTA, x, y, ...velocidad, 0, 0, 0, 0, radio, 0, 0, 0, 0, 0]
    ));
  }

  /* Un triángulo de tres puntas desiguales */
  static #verticesDePolvo({ velocidad, radio, giro }) {
    const { GOLPE } = ESCENA;
    return [[0, 1], [2.2, 1], [4, 1.5]].map(([angulo, largo]) => (
      [angulo, radio * largo, 0, PIEZA.POLVO, GOLPE.x, GOLPE.y, ...velocidad, 0, 0, 0, giro, 0, 0, 0, 0, 0, 0]
    ));
  }


  /* ---------- Pintar ---------- */

  pintar(momento) {
    const hayAlgo = momento > 0 && momento < Esquirlas.#DURACION;
    if (this.#perdido || (!hayAlgo && !this.#visible)) return;

    if (hayAlgo !== this.#visible) {
      this.#visible = hayAlgo;
      this.#lienzo.style.visibility = hayAlgo ? 'visible' : 'hidden';
    }
    if (!hayAlgo) return;

    const gl = this.#gl;
    this.#ajustarTamano();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(this.#momento, momento);
    gl.drawArrays(gl.TRIANGLES, 0, this.#vertices);
  }

  #ajustarTamano() {
    const { width, height } = this.#lienzoPrincipal;
    if (this.#lienzo.width === width) return;
    this.#lienzo.width = width;
    this.#lienzo.height = height;
    this.#gl.viewport(0, 0, width, height);
  }
}
