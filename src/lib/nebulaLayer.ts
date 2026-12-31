/**
 * 夜空の地、天の川、星雲、銀河を、1枚の面へGPUでまとめて描く。
 * 1回目は粗い面へ小数のまま計算し、2回目で全画素へ滑らかに広げてから8bitへ丸める。
 * 丸めは最後の1回だけなので、縞や格子の模様が出ない。
 * 色の式は Canvas 2D の radial gradient（非乗算で補間）と screen 合成に合わせている。
 * WebGL2 が使えない環境では null を返し、呼び出し側が Canvas 2D で描く。
 */
export interface Blob {
  x: number;
  y: number;
  radius: number;
  /** 0 = 中心の雲（4段の色）、1 = 周りの小さな雲（3段の色） */
  kind: 0 | 1;
  r: number;
  g: number;
  b: number;
  alpha: number;
}

const MAX = 48;
/** 1回目の面の縮小率。いちばん小さい雲でも半径100px以上あるので、補間しても形は変わらない */
const SCALE = 4;

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uGrid;
uniform int uCount;
uniform vec4 uShape[${MAX}];
uniform vec4 uColor[${MAX}];
out vec4 outColor;

vec4 seg(vec4 a, vec4 b, float t) { return mix(a, b, clamp(t, 0.0, 1.0)); }

void main() {
  vec2 p = gl_FragCoord.xy / uGrid * uSize;
  p.y = uSize.y - p.y;
  vec3 rest = vec3(1.0);
  for (int i = 0; i < uCount; i++) {
    vec4 s = uShape[i];
    float t = distance(p, s.xy) / s.z;
    if (t >= 1.0) continue;
    vec3 c = uColor[i].rgb;
    float a = uColor[i].a;
    vec4 q;
    if (s.w < 0.5) {
      if (t < 0.3) q = seg(vec4(c, a * 1.8), vec4(c, a), t / 0.3);
      else if (t < 0.7) q = seg(vec4(c, a), vec4(c, a * 0.3), (t - 0.3) / 0.4);
      else q = seg(vec4(c, a * 0.3), vec4(0.0), (t - 0.7) / 0.3);
    } else {
      vec3 hi = min(c + vec3(30.0, 20.0, 20.0) / 255.0, 1.0);
      if (t < 0.5) q = seg(vec4(hi, a * 1.2), vec4(c, a * 0.5), t / 0.5);
      else q = seg(vec4(c, a * 0.5), vec4(0.0), (t - 0.5) / 0.5);
    }
    rest *= 1.0 - q.rgb * q.a;
  }
  outColor = vec4(1.0 - rest, 1.0);
}`;

const FINISH = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uMilky;
uniform vec2 uSize;
uniform vec2 uDrift;
out vec4 outColor;

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  // 8bitへ丸めるときの段差を、1段階より小さい模様で散らす
  vec3 cloud = texture(uTex, gl_FragCoord.xy / uSize).rgb;
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) - uDrift;
  vec4 milky = vec4(0.0);
  if (p.x >= 0.0 && p.y >= 0.0 && p.x < uSize.x && p.y < uSize.y) milky = texture(uMilky, p / uSize) * 0.85;
  vec3 sky = vec3(10.0, 14.0, 39.0) / 255.0 * (1.0 - milky.a) + milky.rgb;
  outColor = vec4(1.0 - (1.0 - sky) * (1.0 - cloud) + (bayer8(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

const SPRITE_VERT = `#version 300 es
uniform vec2 uSize;
uniform vec4 uSprite; // x, y, 一辺, 角度
out vec2 vUv;
void main() {
  vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 q = (vUv - 0.5) * uSprite.z;
  float c = cos(uSprite.w), s = sin(uSprite.w);
  vec2 p = uSprite.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
}`;

const SPRITE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAlpha;
in vec2 vUv;
out vec4 outColor;
void main() { outColor = texture(uTex, vUv) * uAlpha; }`;

export interface Sprite {
  x: number;
  y: number;
  size: number;
  angle: number;
  alpha: number;
}

export interface NebulaLayer {
  resize: (w: number, h: number) => void;
  /** 描けたときだけ true */
  draw: (blobs: Blob[], drift: [number, number], sprites: Sprite[]) => boolean;
  /** 天の川と銀河の絵を、作り直したときに1回だけ送る */
  setTextures: (milky: HTMLCanvasElement | null, sprites: HTMLCanvasElement[]) => void;
  dispose: () => void;
}

export function createNebulaLayer(canvas: HTMLCanvasElement): NebulaLayer | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;

  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    return shader;
  };
  const link = (frag: string, vert = VERT) => {
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  };
  const cloud = link(FRAG);
  const finish = link(FINISH);
  const sprite = link(SPRITE_FRAG, SPRITE_VERT);
  if (!cloud || !finish || !sprite) return null;

  const loc = {
    size: gl.getUniformLocation(cloud, 'uSize'),
    grid: gl.getUniformLocation(cloud, 'uGrid'),
    count: gl.getUniformLocation(cloud, 'uCount'),
    shape: gl.getUniformLocation(cloud, 'uShape'),
    color: gl.getUniformLocation(cloud, 'uColor'),
    finishSize: gl.getUniformLocation(finish, 'uSize'),
    drift: gl.getUniformLocation(finish, 'uDrift'),
    spriteSize: gl.getUniformLocation(sprite, 'uSize'),
    sprite: gl.getUniformLocation(sprite, 'uSprite'),
    alpha: gl.getUniformLocation(sprite, 'uAlpha'),
  };
  gl.bindVertexArray(gl.createVertexArray());
  gl.useProgram(finish);
  gl.uniform1i(gl.getUniformLocation(finish, 'uMilky'), 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); // screen 合成
  const makeTexture = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const milkyTex = makeTexture();
  const tex = makeTexture();
  let spriteTex: (WebGLTexture | null)[] = [];
  const fbo = gl.createFramebuffer();
  const shape = new Float32Array(MAX * 4);
  const color = new Float32Array(MAX * 4);
  let gw = 1;
  let gh = 1;
  let ready = false;

  return {
    resize: (w, h) => {
      canvas.width = w;
      canvas.height = h;
      gw = Math.ceil(w / SCALE);
      gh = Math.ceil(h / SCALE);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gw, gh, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.useProgram(cloud);
      gl.uniform2f(loc.size, w, h);
      gl.uniform2f(loc.grid, gw, gh);
      gl.useProgram(finish);
      gl.uniform2f(loc.finishSize, w, h);
      gl.useProgram(sprite);
      gl.uniform2f(loc.spriteSize, w, h);
    },
    setTextures: (milky, sprites) => {
      const send = (t: WebGLTexture | null, src: HTMLCanvasElement | null) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      };
      send(milkyTex, milky);
      spriteTex.forEach((t) => gl.deleteTexture(t));
      spriteTex = sprites.map((c) => {
        const t = makeTexture();
        send(t, c);
        return t;
      });
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, milkyTex);
      gl.activeTexture(gl.TEXTURE0);
    },
    draw: (blobs, drift, sprites) => {
      if (!ready || gl.isContextLost() || blobs.length > MAX) return false;
      blobs.forEach((b, i) => {
        shape.set([b.x, b.y, b.radius, b.kind], i * 4);
        color.set([b.r / 255, b.g / 255, b.b / 255, b.alpha], i * 4);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, gw, gh);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.useProgram(cloud);
      gl.uniform1i(loc.count, blobs.length);
      gl.uniform4fv(loc.shape, shape);
      gl.uniform4fv(loc.color, color);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.useProgram(finish);
      gl.uniform2f(loc.drift, drift[0], drift[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.useProgram(sprite);
      sprites.forEach((q, i) => {
        gl.bindTexture(gl.TEXTURE_2D, spriteTex[i]);
        gl.uniform4f(loc.sprite, q.x, q.y, q.size, q.angle);
        gl.uniform1f(loc.alpha, q.alpha);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      gl.disable(gl.BLEND);
      return true;
    },
    dispose: () => {
      [tex, milkyTex, ...spriteTex].forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(fbo);
      gl.deleteProgram(cloud);
      gl.deleteProgram(finish);
      gl.deleteProgram(sprite);
    },
  };
}
