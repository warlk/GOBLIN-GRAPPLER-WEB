'use strict';

/* =========================================================
   PORTADA · RECURSOS
   Traer imágenes y preparar la tarjeta gráfica.
   ========================================================= */


/* ---------- Imágenes ---------- */

const Imagenes = {
  /* Abierta con doble clic, el navegador no deja leer las imágenes sueltas:
     van todas dentro de img/local.js. En internet no se carga. */
  async prepararDobleClic() {
    if (location.protocol !== 'file:') return;
    await new Promise((resolver) => {
      const copia = document.createElement('script');
      copia.src = 'img/local.js';
      copia.onload = resolver;
      copia.onerror = resolver;
      document.head.append(copia);
    });
  },

  get esDobleClic() {
    return Boolean(window.LOCAL);
  },

  /* 'lab-vacia' -> img/lab-vacia.webp */
  pedir(nombre) {
    const imagen = new Image();
    imagen.decoding = 'async';
    imagen.src = window.LOCAL?.[nombre] ?? `img/${nombre}.webp`;
    return imagen;
  },

  /* Espera a que estén todas. Si alguna falla, sigue. */
  esperar(imagenes) {
    return Promise.allSettled(imagenes.map((imagen) => imagen.decode()));
  },

  estaLista(imagen) {
    if (!imagen) return false;
    if (imagen instanceof HTMLImageElement) return imagen.complete && imagen.naturalWidth > 0;
    return imagen.width > 0; // ya preparada (ImageBitmap)
  },
};



/* ---------- Tarjeta gráfica ---------- */

class ProgramaGrafico {
  /* Devuelve el programa ya en uso, o null si la tarjeta no puede con él */
  static async crear(gl, vertices, pixeles) {
    const enParalelo = gl.getExtension('KHR_parallel_shader_compile');
    const programa = gl.createProgram();

    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, pixeles]]) {
      const pieza = gl.createShader(tipo);
      gl.shaderSource(pieza, codigo);
      gl.compileShader(pieza);
      gl.attachShader(programa, pieza);
    }
    gl.linkProgram(programa);

    // la tarjeta lo prepara por su cuenta: se espera sin parar la página
    if (enParalelo) {
      while (!gl.getProgramParameter(programa, enParalelo.COMPLETION_STATUS_KHR)) {
        await new Promise((resolver) => setTimeout(resolver, 16));
      }
    }
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(programa));
      return null;
    }

    gl.useProgram(programa);
    return programa;
  }

  /* { nombre: sitio donde se escribe su valor } */
  static variables(gl, programa, nombres) {
    return Object.fromEntries(nombres.map((nombre) => [nombre, gl.getUniformLocation(programa, nombre)]));
  }

  /* Reparte los números de una lista entre las variables de cada vértice */
  static repartir(gl, programa, datos, campos) {
    const BYTES = Float32Array.BYTES_PER_ELEMENT;
    const total = campos.reduce((suma, [, cuantos]) => suma + cuantos, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(datos), gl.STATIC_DRAW);

    let inicio = 0;
    for (const [nombre, cuantos] of campos) {
      const sitio = gl.getAttribLocation(programa, nombre);
      gl.enableVertexAttribArray(sitio);
      gl.vertexAttribPointer(sitio, cuantos, gl.FLOAT, false, total * BYTES, inicio * BYTES);
      inicio += cuantos;
    }
    return datos.length / total;
  }
}
