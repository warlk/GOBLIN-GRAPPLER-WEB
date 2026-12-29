'use strict';

/* =========================================================
   PORTADA · LÍQUIDO
   El agua de la cápsula, calculada en vivo por la tarjeta gráfica:
   luz, burbujas, el duende visto a través y el grosor del vidrio.
   Si no hay tarjeta, se usa el dibujo img/lab-agua.webp.
   ========================================================= */

const BURBUJAS = 22;

const LIQUIDO_VERTICES = `
attribute vec2 esquina;
varying vec2 sitio;

void main() {
  sitio = esquina * .5 + .5;
  gl_Position = vec4(esquina, 0, 1);
}`;

const LIQUIDO_PIXELES = `
precision highp float;

varying vec2 sitio;
uniform sampler2D duende, fondo;
uniform float tiempo;      // segundos
uniform float nivel;       // 2.68 llena, .38 casi sin agua
uniform float espuma;      // 0 en calma, 1 al romperse
uniform float flote;       // lo que sube o baja el duende
uniform vec4 burbujas[${BURBUJAS}];  // x, y, radio

const vec2 ESQUINA = vec2(${ESCENA.TUBO.x}., ${ESCENA.TUBO.y}.);
const vec2 TAMANO = vec2(${ESCENA.TUBO.ancho}., ${ESCENA.TUBO.alto}.);
const float CENTRO = 1092.;
const float RADIO = 246.;


/* ----- ruido ----- */

float azar(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(azar(i), azar(i + vec2(1, 0)), f.x),
    mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x),
    f.y);
}

float nube(vec2 p) {
  return ruido(p) * .55 + ruido(p * 2.1 + 7.) * .3 + ruido(p * 4.3 + 3.) * .15;
}

// la red de luz que hace el agua en el fondo de una piscina
float reflejos(vec2 p) {
  float t = tiempo * .45, c = 1.;
  vec2 i = p;
  for (int n = 1; n < 4; n++) {
    float k = t * (1. - 3.5 / float(n));
    i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + k) / .006), p.y / (cos(i.y + k) / .006)));
  }
  c = 1.17 - pow(c / 4., 1.4);
  return clamp(pow(abs(c), 8.), 0., 1.6);
}


/* ----- lo que hay dentro ----- */

vec4 verDuende(vec2 p) {
  return texture2D(duende, (p - ESQUINA) / TAMANO);
}

vec3 verFondo(vec2 p) {
  return texture2D(fondo, clamp((p - ESQUINA) / TAMANO, .01, .99)).rgb;
}

// lado: de -1 a 1 en lo ancho. grosor: el agua que hay delante. arriba: la superficie
vec3 agua(vec2 p, float lado, float grosor, float arriba) {
  vec2 onda = vec2(
    ruido(p * .011 + vec2(0., -tiempo * .35)) - .5,
    ruido(p * .013 + vec2(tiempo * .25, 9.)) - .5);
  float hondo = clamp((p.y - arriba) / 600., 0., 1.);
  float distancia = 2. * grosor;
  vec3 absorbe = exp(-distancia * vec3(1.5, .34, .42)); // el agua se come antes el rojo

  // el fondo, deformado como por una lente
  float abajo = smoothstep(560., 680., p.y);
  vec2 detras = vec2(CENTRO + RADIO * lado * mix(-.78, .9, abajo), p.y + (p.y - 464.) * .04);
  vec3 color = verFondo(detras + onda * mix(26., 9., abajo)) * absorbe * 1.1;

  // la luz que entra por arriba, en rayos
  float luz = .2 + 1.15 * exp(-hondo * 2.7);
  float q = lado * 2.6 + hondo * lado * .8;
  float rayos = pow(nube(vec2(q * 2.4 + tiempo * .05, tiempo * .09)), 2.6) * 2.6
              + pow(nube(vec2(q * 6. - tiempo * .07, tiempo * .13 + 4.)), 3.) * 1.5;
  color += vec3(.012, .25, .235) * luz * (1. - exp(-distancia * .75));
  color += vec3(.12, .6, .5) * rayos * exp(-hondo * 2.2) * grosor * .62;
  color += vec3(.25, .75, .62) * reflejos(vec2(asin(clamp(lado, -.99, .99)) * 5., p.y * .022))
         * .1 * (1. - hondo * .7) * grosor;

  // el duende, con la luz del agua encima
  vec4 d = verDuende(p + onda * 7. - vec2(0., flote));
  float brillo = reflejos(p * .021 + vec2(0., tiempo * .1)) * (1. - hondo * .55);
  vec3 mojado = d.rgb * mix(vec3(.8, .93, .92), vec3(.56, .74, .76), hondo) * (.72 + .26 * luz)
              + d.rgb * vec3(.8, 1.05, .9) * brillo * .34;
  mojado = mix(mojado, vec3(.02, .24, .22) * (.6 + luz * .6) * d.a, .15);
  color = color * (1. - d.a) + mojado;

  // motas flotando
  vec2 m = p * .028 + vec2(sin(tiempo * .15 + p.y * .004) * .6, -tiempo * .05);
  vec2 celda = floor(m);
  float suerte = azar(celda);
  vec2 desvio = .32 * vec2(azar(celda + 3.) - .5, azar(celda + 8.) - .5);
  float mota = smoothstep(.09 * suerte, .0, length(fract(m) - .5 - desvio)) * step(.62, suerte);
  return color + mota * vec3(.35, .7, .6) * .5 * luz;
}


/* ----- la imagen ----- */

void main() {
  vec2 p = ESQUINA + vec2(sitio.x, 1. - sitio.y) * TAMANO;
  float lado = (p.x - CENTRO) / RADIO, borde = abs(lado);
  if (borde > 1.) { gl_FragColor = vec4(0); return; }

  float grosor = sqrt(1. - lado * lado);
  float suelo = 752. + 42. * grosor;
  if (p.y > suelo) { gl_FragColor = vec4(0); return; }

  // la superficie es una elipse: sus dos bordes, el cercano y el lejano
  float centro = 464. - 250. * (nivel - 1.6);
  float curva = (centro - 464.) * .119 * grosor;
  float ola = sin(p.x * .021 + tiempo * 1.3) * 1.6 + sin(p.x * .047 - tiempo * 1.9) * .9
            + espuma * (nube(vec2(p.x * .03, tiempo * 3.)) - .5) * 60.;
  float delante = centro + curva + ola;
  float detras = centro - curva + ola * .6;
  float arriba = min(delante, detras), abajo = max(delante, detras);
  if (p.y < arriba) { gl_FragColor = vec4(0); return; }

  vec3 color;
  if (p.y < abajo) {
    // la superficie, vista por debajo o por encima
    float k = (p.y - arriba) / max(abajo - arriba, 1.);
    vec2 q = vec2(lado * 7., k * 3.);
    float brillo = reflejos(q * 1.3 + tiempo * .12) + .6 * pow(ruido(q * vec2(1., 3.) + tiempo * .5), 3.);
    if (delante < detras) color = mix(vec3(.02, .3, .27), vec3(.22, .66, .57), k * .6) + brillo * vec3(.4, .7, .62) * .26;
    else color = mix(vec3(.1, .5, .44), vec3(.03, .28, .26), k) + brillo * vec3(.4, .8, .7) * .45;
    color += smoothstep(2.6, .0, abs(p.y - detras)) * vec3(.35, .6, .52);
  } else {
    color = agua(p, lado, grosor, centro);
  }

  for (int i = 0; i < ${BURBUJAS}; i++) {
    vec4 b = burbujas[i];
    vec2 q = (p - b.xy) / b.z;
    float r = length(q);
    if (r < 1. && b.y - b.z > abajo - 4.) {
      vec3 dentro = agua(b.xy - q * b.z * 1.5, lado, grosor, centro); // se ve invertido
      float canto = smoothstep(.62, .98, r);
      float luzDeArriba = mix(-.1, .42, smoothstep(.5, -.7, dot(q, vec2(.5, .85))));
      color = mix(color, dentro * 1.15 + .02, .9)
            + canto * luzDeArriba * vec3(.6, 1., .9) * (1. - smoothstep(.96, 1., r));
      color += smoothstep(.3, .12, length(q - vec2(-.38, -.42))) * .85;
      color += smoothstep(.34, .1, length((q - vec2(.36, .5)) * vec2(1., 1.8))) * .22;
    }
  }

  // el filo de la superficie contra el vidrio, y la espuma
  color += smoothstep(2.2, .4, abs(p.y - delante)) * vec3(.55, .85, .76) * (1. - espuma * .5);
  color += vec3(.75, 1., .93) * espuma * smoothstep(.45, .8, nube(p * vec2(.03, .012) + vec2(0., -tiempo * 4.))) * .7;

  // el vidrio: grosor en los lados y reflejos a lo largo
  color *= 1. - .62 * smoothstep(.66, .95, borde);
  color += vec3(.16, .62, .52) * smoothstep(.022, .0, abs(borde - .962)) * .75
         + vec3(.4, .9, .78) * smoothstep(.012, .0, abs(borde - .99)) * .6;
  float franja = smoothstep(.0, .02, lado + .88) * smoothstep(.0, .05, -.76 - lado) * .5
               + smoothstep(.0, .01, lado + .72) * smoothstep(.0, .015, -.69 - lado) * .28
               + smoothstep(.0, .02, lado - .8) * smoothstep(.0, .03, .87 - lado) * .3;
  franja *= .35 + .65 * smoothstep(760., 230., p.y);
  franja *= .75 + .25 * ruido(vec2(p.y * .02, lado * 3.));
  color += franja * vec3(.72, 1., .92) * .62;

  gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
}`;


class Liquido {
  /* Las primeras suben en columna desde el centro; el resto, repartidas */
  static #EN_COLUMNA = 13;

  static LLENA = 2.68;
  static #VARIABLES = ['duende', 'fondo', 'tiempo', 'nivel', 'espuma', 'flote', 'burbujas'];

  #lienzo;
  #gl;
  #variables;
  #imagenFondo;
  #hoja = document.createElement('canvas'); // donde se dibuja lo que se manda a la tarjeta
  #pincel = this.#hoja.getContext('2d');
  #burbujas = Liquido.#crearBurbujas();
  #sitioBurbujas = new Float32Array(BURBUJAS * 4);
  #fondoPuesto = false;
  #duendePuesto = null;
  #perdido = false;

  /* Devuelve null si no hay tarjeta gráfica.
     alPerderse: la tarjeta se ha reiniciado. alVolver: se puede crear otra vez. */
  static async crear({ fondo, alPerderse, alVolver }) {
    const lienzo = document.createElement('canvas');
    const gl = lienzo.getContext('webgl', {
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;

    const programa = await ProgramaGrafico.crear(gl, LIQUIDO_VERTICES, LIQUIDO_PIXELES);
    if (!programa) return null;

    const liquido = new Liquido(lienzo, gl, programa, fondo);
    lienzo.addEventListener('webglcontextlost', (evento) => {
      evento.preventDefault();
      liquido.#perdido = true;
      alPerderse();
    });
    lienzo.addEventListener('webglcontextrestored', alVolver);
    return liquido;
  }

  constructor(lienzo, gl, programa, fondo) {
    this.#lienzo = lienzo;
    this.#gl = gl;
    this.#imagenFondo = fondo;
    this.#variables = ProgramaGrafico.variables(gl, programa, Liquido.#VARIABLES);

    // un triángulo que tapa todo el lienzo
    ProgramaGrafico.repartir(gl, programa, [-1, -1, 3, -1, -1, 3], [['esquina', 2]]);

    this.#crearTextura(0, this.#variables.duende);
    this.#crearTextura(1, this.#variables.fondo);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  #crearTextura(numero, variable) {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE0 + numero);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(variable, numero);
  }

  static #crearBurbujas() {
    const azar = new Azar(Azar.LIQUIDO);
    return Array.from({ length: BURBUJAS }, (_, i) => {
      const enColumna = i < Liquido.#EN_COLUMNA;
      return {
        enColumna,
        x: enColumna ? 1092 + azar.centrado() * 60 : 890 + azar.numero() * 400,
        radio: enColumna ? 2.5 + azar.numero() * 6 : 2 + azar.numero() ** 2 * 11,
        velocidad: .05 + azar.numero() * .06,
        inicio: azar.numero(),
      };
    });
  }

  ajustarTamano(escala) {
    const ancho = Math.round(ESCENA.TUBO.ancho * escala);
    const alto = Math.round(ESCENA.TUBO.alto * escala);
    if (this.#lienzo.width === ancho && this.#lienzo.height === alto) return;

    this.#lienzo.width = this.#hoja.width = ancho;
    this.#lienzo.height = this.#hoja.height = alto;
    this.#gl.viewport(0, 0, ancho, alto);
    this.#fondoPuesto = false;
    this.#duendePuesto = null;
  }

  /* Pinta un cuadro y devuelve su lienzo, o null si la tarjeta se ha reiniciado.
     claveDuende: el duende solo se vuelve a mandar cuando cambia de postura. */
  pintar({ segundos, nivel, espuma, flote, claveDuende, dibujarDuende }) {
    if (this.#perdido) return null;
    const gl = this.#gl;

    if (!this.#fondoPuesto) {
      this.#mandarHoja(gl.TEXTURE1, (pincel) => this.#dibujarFondo(pincel));
      this.#fondoPuesto = true;
    }
    if (this.#duendePuesto !== claveDuende) {
      this.#mandarHoja(gl.TEXTURE0, dibujarDuende);
      this.#duendePuesto = claveDuende;
    }

    this.#moverBurbujas(segundos);
    gl.uniform1f(this.#variables.tiempo, segundos % 600);
    gl.uniform1f(this.#variables.nivel, nivel);
    gl.uniform1f(this.#variables.espuma, espuma);
    gl.uniform1f(this.#variables.flote, flote);
    gl.uniform4fv(this.#variables.burbujas, this.#sitioBurbujas);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.#lienzo;
  }

  #mandarHoja(textura, dibujar) {
    const { x, y, ancho, alto } = ESCENA.TUBO;
    const escala = this.#lienzo.width / ancho;
    const gl = this.#gl;

    this.#pincel.setTransform(escala, 0, 0, escala, -x * escala, -y * escala);
    this.#pincel.clearRect(x, y, ancho, alto);
    dibujar(this.#pincel);
    gl.activeTexture(textura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.#hoja);
  }

  #dibujarFondo(pincel) {
    const { TUBO, CAPSULA } = ESCENA;
    pincel.fillStyle = '#02100f';
    pincel.fillRect(TUBO.x, TUBO.y, TUBO.ancho, TUBO.alto);
    pincel.drawImage(this.#imagenFondo, CAPSULA.x, CAPSULA.y, CAPSULA.ancho, CAPSULA.alto);
  }

  #moverBurbujas(segundos) {
    this.#burbujas.forEach(({ enColumna, x, radio, velocidad, inicio }, i) => {
      const subida = (segundos * velocidad + inicio) % 1;
      const vaiven = Math.sin(subida * 17 + inicio * 9) * (4 + radio);
      const seAbre = enColumna ? (inicio - .5) * 190 * subida : 0;
      this.#sitioBurbujas.set([x + vaiven + seAbre, 800 - subida * 640, radio * (.75 + subida * .5)], i * 4);
    });
  }
}
