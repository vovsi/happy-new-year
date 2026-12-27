(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});

  const VERT = `
attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;

  /**
   * Draws pre-painted textures through a fragment shader that bends them in the wind.
   * `body` must define `vec4 shade(vec2 uv)`; textures are available as t0, t1, ...
   * Returns null when WebGL is unavailable, callers then show the static painting.
   */
  NY.windLayer = function (canvas, textures, body) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return null;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (textures.some(t => t.width > max || t.height > max)) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float; varying vec2 uv; uniform float t;
${textures.map((_, i) => `uniform sampler2D t${i};`).join('\n')}
${body}
void main() { gl_FragColor = shade(uv); }`));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    textures.forEach((src, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform1i(gl.getUniformLocation(pr, 't' + i), i);
    });
    const ut = gl.getUniformLocation(pr, 't');
    return {
      draw(t) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(ut, t);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      dispose() {
        const x = gl.getExtension('WEBGL_lose_context');
        if (x) x.loseContext();
      },
    };
  };

  // Slowly changing wind strength shared by the trees, mist and snowfall
  NY.gust = t => 0.62 + 0.26 * Math.sin(t * 0.31) + 0.2 * Math.sin(t * 0.83 + 1.7);
  NY.GUST_GLSL = 'float gust(float t) { return .62 + .26 * sin(t * .31) + .2 * sin(t * .83 + 1.7); }';
})();
