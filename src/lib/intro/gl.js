// WebGL2 の土台。描画は「仮想の画面」1920×1080 の座標で書き、実際の画面はその一部（窓）を切り取って映す
export const W = 1920;
export const H = 1080;

/** @type {WebGL2RenderingContext} */
export let gl;
/** 画面の窓 [左, 上, 幅, 高さ]（仮想の座標） */
export let VIEW = [0, 0, W, H];
/** 描画の細かさ（仮想の1に対する画素の数） */
export let SCALE = 1;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
export const E = {
  io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  o3: (u) => 1 - Math.pow(1 - u, 3),
  o5: (u) => 1 - Math.pow(1 - u, 5),
  i2: (u) => u * u,
  i3: (u) => u * u * u,
  s: (u) => u * u * (3 - 2 * u),
  back: (u) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2),
};
/** 種を決めた乱数の列 */
export const rnds = (n, k, seed = 9) => {
  let s = seed;
  const r = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s, (s ^ (s >>> 14)) >>> 0) / 4294967296);
  const o = new Float32Array(n * k);
  for (let i = 0; i < o.length; i++) o[i] = r();
  return o;
};

const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
uniform sampler3D uN;uniform float t,uLo;
uniform vec4 uV;uniform vec2 uFs; // 描き先が映す範囲と、その画素の数
vec2 clipP(vec2 p){return (p-uV.xy)/uV.zw*vec2(2.,-2.)+vec2(-1.,1.);}
vec2 pxOf(vec2 c){return uV.xy+(c*vec2(.5,-.5)+.5)*uV.zw;}
vec2 dom(vec2 p){return vec2(p.x/${W}.,1.-p.y/${H}.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*texture(uN,p).r;p=p*2.17+vec3(.31,.17,.53);a*=.5;}return s/.9375;}
float ridge(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*(1.-abs(texture(uN,p).b*2.-1.)*2.2);p=p*2.13+vec3(.71,.37,.11);a*=.5;}return sat(s/.9375);}
`;
const FSVS = `out vec2 uv;out vec2 px;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;px=uV.xy+vec2(p.x,1.-p.y)*uV.zw;gl_Position=vec4(p*2.-1.,0,1);}`;

export const SKY = `
vec3 stars(vec2 p,float sc,float dens,float seed){vec2 g=floor(p/sc),f=p/sc-g;vec3 c=vec3(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=vec2(i,j),r=h22(g+k+seed),q=h22(g+k+seed+37.7);if(q.x>dens)continue;float m=pow(q.y,7.)*9.+.35;vec2 d=(k+r-f)*sc;float s=.62+.55*q.y;float tw=.8+.2*sin(t*(2.+5.*r.x)+r.y*40.);c+=m*tw*exp(-dot(d,d)/(2.*s*s))*mix(vec3(1.,.82,.62),vec3(.68,.82,1.),r.y);}return c;}
vec3 sky(vec2 p){return stars(p,61.,.34,0.)*.42+stars(p,170.,.55,11.)*1.25+stars(p,31.,.30,5.)*.10;}
`;

let parallel = null;
let programs = [];
let loads = [];
let targets = [];
let cur = null;
let noise = null;
let vao0 = null;
let post = null;
/** どの描画にも渡す値 */
export const shared = { uLo: 0 };

/** シェーダーは一斉に渡して、できあがりは ready() でまとめて待つ */
export function prog(fs, vs) {
  const p = gl.createProgram();
  const src = [
    [gl.VERTEX_SHADER, COMMON + (vs || FSVS)],
    [gl.FRAGMENT_SHADER, COMMON + (vs ? '' : 'in vec2 uv;in vec2 px;out vec4 o;\n') + fs],
  ];
  const sh = src.map(([ty, s]) => {
    const o = gl.createShader(ty);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    gl.attachShader(p, o);
    return o;
  });
  gl.linkProgram(p);
  const P = { p, sh, u: null };
  programs.push(P);
  return P;
}
function resolve(P) {
  if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
    throw Error(P.sh.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(P.p));
  }
  P.u = {};
  const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(P.p, i);
    P.u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(P.p, a.name), t: a.type, s: a.size };
  }
}
export function setProgram(P, un = {}) {
  if (!P.u) resolve(P);
  gl.useProgram(P.p);
  let unit = 0;
  const all = { uN: noise, uV: cur.V || VIEW, uFs: [cur.w, cur.h], ...shared, ...un };
  for (const k in all) {
    const q = P.u[k];
    if (!q) continue;
    const v = all[k];
    switch (q.t) {
      case gl.FLOAT: if (q.s > 1) gl.uniform1fv(q.l, v); else gl.uniform1f(q.l, v); break;
      case gl.INT: case gl.BOOL: gl.uniform1i(q.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(q.l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(q.l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(q.l, v); break;
      default:
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(v.d3 ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.tex);
        gl.uniform1i(q.l, unit++);
    }
  }
}

function params(min, mag, wrap) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
}
function allocate(F) {
  const [w, h] = F.size().map((x) => Math.max(1, Math.round(x)));
  if (F.w === w && F.h === h) return;
  if (F.tex) gl.deleteTexture(F.tex);
  if (F.rb) gl.deleteRenderbuffer(F.rb);
  if (!F.f) F.f = gl.createFramebuffer();
  F.w = w;
  F.h = h;
  gl.bindFramebuffer(gl.FRAMEBUFFER, F.f);
  if (F.samples) {
    F.rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, F.rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, F.samples, gl.RGBA16F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, F.rb);
    return;
  }
  F.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, F.tex);
  gl.texStorage2D(gl.TEXTURE_2D, F.mip ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, gl.RGBA16F, w, h);
  params(F.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, F.tex, 0);
}
const DOMAIN = [0, 0, W, H];
/**
 * 描き先を作る。size は画素の数を返す関数で、細かさを変えたときに作り直す。
 * whole なら仮想の画面全体、そうでなければ窓だけを映す
 */
export function target(size, { whole = false, mip = false, samples = 0 } = {}) {
  const F = { size, mip, samples, V: whole ? DOMAIN : null };
  allocate(F);
  targets.push(F);
  return F;
}
export const view = (k = 1, o) => target(() => [VIEW[2] * SCALE * k, VIEW[3] * SCALE * k], o);
export function setScale(s) {
  if (s === SCALE) return;
  SCALE = s;
  gl.canvas.width = Math.round(VIEW[2] * s);
  gl.canvas.height = Math.round(VIEW[3] * s);
  targets.forEach(allocate);
}

export function to(F) {
  cur = F || { w: gl.canvas.width, h: gl.canvas.height, V: null };
  gl.bindFramebuffer(gl.FRAMEBUFFER, F ? F.f : null);
  gl.viewport(0, 0, cur.w, cur.h);
}
export function wipe(F) {
  to(F);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
}
export function mips(F) {
  gl.bindTexture(gl.TEXTURE_2D, F.tex);
  gl.generateMipmap(gl.TEXTURE_2D);
}
/** 描く範囲を、仮想の座標の四角 [左, 上, 右, 下] に絞る */
export function clip(F, box) {
  if (!box) { gl.disable(gl.SCISSOR_TEST); return; }
  const V = F.V || VIEW;
  const kx = F.w / V[2];
  const ky = F.h / V[3];
  const x0 = clamp(Math.floor((box[0] - V[0]) * kx), 0, F.w);
  const x1 = clamp(Math.ceil((box[2] - V[0]) * kx), 0, F.w);
  const y0 = clamp(Math.floor((V[1] + V[3] - box[3]) * ky), 0, F.h);
  const y1 = clamp(Math.ceil((V[1] + V[3] - box[1]) * ky), 0, F.h);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
}
export function blend(m) {
  if (!m) { gl.disable(gl.BLEND); return; }
  gl.enable(gl.BLEND);
  if (m === 'add') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
  else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
export function full(P, F, un, b) {
  to(F);
  blend(b);
  gl.bindVertexArray(vao0);
  setProgram(P, un);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/** 1つにつき板を1枚描くためのデータ */
export function inst(data, sizes) {
  const v = gl.createVertexArray();
  gl.bindVertexArray(v);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const st = sizes.reduce((a, c) => a + c, 0);
  let o = 0;
  sizes.forEach((s, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, s, gl.FLOAT, false, st * 4, o * 4);
    gl.vertexAttribDivisor(i, 1);
    o += s;
  });
  return { v, n: data.length / st };
}
export function strip(P, F, I, n, un) {
  to(F);
  blend('add');
  gl.bindVertexArray(I.v);
  setProgram(P, un);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, n, I.n);
}
/** 仮の1画素を返しておき、画像が届いたら差し替える */
export function tex(url, o = {}) {
  const T = { tex: gl.createTexture() };
  gl.bindTexture(gl.TEXTURE_2D, T.tex);
  const load = async () => {
    const i = new Image();
    i.src = url;
    await i.decode();
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    params(o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    T.w = i.width;
    T.h = i.height;
  };
  loads.push(load());
  return T;
}
export const wait = (p) => { loads.push(p); };

// ---------------- 立体の模様（雲や煙のもと） ----------------
// 格子の向きだけを読み込み、128×128×128 の模様は GPU で組み立てる
const NOISE = `uniform sampler2D uG;uniform float z;
vec3 g(int o,ivec3 c,int f){c=(c%f+f)%f;int i=o+(c.z*f+c.y)*f+c.x;return texelFetch(uG,ivec2(i&255,i>>8),0).rgb;}
float pl(int o,int f){vec3 x=vec3(floor(gl_FragCoord.xy),z)/128.*float(f);ivec3 i=ivec3(x);vec3 u=x-vec3(i),w=u*u*u*(u*(u*6.-15.)+10.);float s=0.;for(int k=0;k<8;k++){ivec3 a=ivec3(k&1,(k>>1)&1,k>>2);vec3 fa=vec3(a),v=(g(o,i+a,f)*255.-128.)/127.,q=mix(1.-w,w,fa);s+=dot(v.zyx,u-fa)*q.x*q.y*q.z;}return s;}
float wl(int o,int f){vec3 x=(vec3(floor(gl_FragCoord.xy),z)+.5)/128.*float(f);ivec3 i=ivec3(x);vec3 u=x-vec3(i);float b=9.;for(int k=0;k<27;k++){ivec3 a=ivec3(k%3,(k/3)%3,k/9)-1;vec3 q=g(o,i+a,f).zyx+vec3(a)-u;b=min(b,dot(q,q));}return sqrt(b);}
void main(){float r=pl(0,4)+pl(64,8)*.5+pl(576,16)*.25+pl(4672,32)*.125,b=pl(46565,4)+pl(46629,8)*.5+pl(47141,16)*.25,a=pl(51237,8)+pl(51749,16)*.5;
o=vec4(sat(r*KR.x+KR.y),sat(1.-(wl(37440,5)*.6+wl(37565,10)*.3+wl(38565,20)*.15)),sat(b*KB.x+KB.y),sat(a*KA.x+KA.y));}`;
function makeNoise(url, K) {
  const P = prog(NOISE.replace(/K([RBA])\./g, (_, k) => `vec2(${K[k]}).`));
  let data = null;
  loads.push(fetch(url).then((r) => { if (!r.ok) throw Error(url); return r.arrayBuffer(); }).then((b) => { data = new Uint8Array(b); }));
  noise = { tex: gl.createTexture(), d3: 1 };
  gl.bindTexture(gl.TEXTURE_3D, noise.tex);
  gl.texStorage3D(gl.TEXTURE_3D, 8, gl.RGBA8, 128, 128, 128);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return () => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 256, data.length / 768, 0, gl.RGB, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    params(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
    const keep = noise;
    const f = gl.createFramebuffer();
    const F = { f, w: 128, h: 128, V: DOMAIN };
    // 自分自身を読みながら描かないよう、模様の代わりに何も渡さない
    noise = blank;
    for (let z = 0; z < 128; z++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, keep.tex, 0, z);
      full(P, F, { uG: { tex: x }, z });
    }
    noise = keep;
    gl.deleteFramebuffer(f);
    gl.deleteTexture(x);
    gl.bindTexture(gl.TEXTURE_3D, noise.tex);
    gl.generateMipmap(gl.TEXTURE_3D);
  };
}
let blank = null;

// ---------------- 仕上げ（にじむ光、横に走る光、色収差、階調、粒子） ----------------
function makePost() {
  const DN = prog(`uniform sampler2D s;uniform float first;vec4 S(vec2 d){vec2 q=1./vec2(textureSize(s,0));vec4 c=texture(s,uv+d*q);if(first>.5){c.rgb=min(c.rgb,vec3(60.));c.rgb/=1.+max(c.r,max(c.g,c.b))*.08;}return c;}
void main(){vec4 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1)),l=S(vec2(-1)),m=S(vec2(1,-1));o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;}`);
  const UP = prog(`uniform sampler2D s;uniform float k;void main(){vec2 q=1./vec2(textureSize(s,0));vec4 c=texture(s,uv)*4.;c+=(texture(s,uv+vec2(q.x,0))+texture(s,uv-vec2(q.x,0))+texture(s,uv+vec2(0,q.y))+texture(s,uv-vec2(0,q.y)))*2.;c+=texture(s,uv+q)+texture(s,uv-q)+texture(s,uv+vec2(q.x,-q.y))+texture(s,uv+vec2(-q.x,q.y));o=c/16.*k;}`);
  const AN = prog(`uniform sampler2D s;uniform float st;uniform float th;void main(){vec2 q=1./vec2(textureSize(s,0));vec3 c=vec3(0);float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)*.045);vec3 x=texture(s,uv+vec2(float(i)*st*q.x,0)).rgb;if(th>0.){x=max(x-th,0.);x/=1.+max(x.r,max(x.g,x.b))*.12;}c+=x*g;w+=g;}o=vec4(c/w,1);}`);
  // 光だけの所にも、明るさぶんの不透明度を持たせる。0のままだと、画面の色に合わせる変換（sRGB以外のモニター）で光が消える
  const FIN = prog(`uniform sampler2D s,b,an;uniform float bl,ca,vg,gr,ex,anK,fr,sat2;uniform vec3 anC,flash;
vec3 tm(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);v=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v;return sat(v);}
vec3 get(vec2 u){return texture(s,u).rgb+texture(b,u).rgb*bl;}
void main(){vec2 d=uv-.5;float r2=dot(d,d);vec3 w=vec3(0),c=vec3(0);for(int i=0;i<5;i++){float k=float(i)/4.;vec3 m=vec3(sat(1.-k*2.),1.-abs(k*2.-1.),sat(k*2.-1.));c+=get(.5+d*(1.-(k-.5)*ca*r2*4.))*m;w+=m;}c/=w;
c+=texture(an,uv).rgb*anC*anK;c+=flash;float cov=sat(texture(s,uv).a);c*=ex*mix(1.,1.-vg*r2*2.2,cov);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat2),0.);c=pow(tm(c),vec3(1./2.2));float g=h21(gl_FragCoord.xy+fr*vec2(17.13,7.7))+h21(gl_FragCoord.xy*1.7+fr*3.1)-1.;c+=g*gr*(.35+.65*(1.-l/(1.+l)))*cov;c+=(h21(gl_FragCoord.xy+91.)-.5)/255.;c=clamp(c,0.,1.);o=vec4(c,max(cov,max(c.r,max(c.g,c.b))));}`);
  // 光のにじむ幅が細かさで変わらないよう、縮小版の大きさは窓だけで決める
  const lv = (i) => target(() => [Math.max(2, Math.floor(VIEW[2]) >> i), Math.max(2, Math.floor(VIEW[3]) >> i)]);
  const M = [1, 2, 3, 4, 5, 6, 7].map((i) => [lv(i), lv(i)]);
  const A1 = lv(3);
  const A2 = lv(3);
  return (src, c) => {
    let p = src;
    M.forEach((m, i) => { full(DN, m[0], { s: p, first: i === 0 ? 1 : 0 }); p = m[0]; });
    let u = M[6][0];
    for (let i = 5; i >= 0; i--) {
      full(DN, M[i][1], { s: i ? M[i - 1][0] : src, first: i === 0 ? 1 : 0 });
      full(UP, M[i][1], { s: u, k: 0.9 }, 'add');
      u = M[i][1];
    }
    full(AN, A1, { s: M[2][0], st: 1, th: c.anT });
    full(AN, A2, { s: A1, st: 4, th: 0 });
    full(AN, A1, { s: A2, st: 14, th: 0 });
    full(FIN, null, { s: src, b: u, an: A1, ...c, bl: c.bl * 0.2 });
  };
}
export const finish = (src, c) => post(src, c);

export function initGL(canvas, viewBox, scale, noiseUrl, noiseK) {
  gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  parallel = gl.getExtension('KHR_parallel_shader_compile');
  VIEW = viewBox;
  SCALE = scale;
  canvas.width = Math.round(VIEW[2] * SCALE);
  canvas.height = Math.round(VIEW[3] * SCALE);
  programs = [];
  loads = [];
  targets = [];
  shared.uLo = 0;
  vao0 = gl.createVertexArray();
  blank = { tex: gl.createTexture(), d3: 1 };
  gl.bindTexture(gl.TEXTURE_3D, blank.tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  const build = makeNoise(noiseUrl, noiseK);
  post = makePost();
  return build;
}
/** 素材とシェーダーがそろうまで待つ。alive() が false になったらやめる */
export async function ready(alive) {
  await Promise.all(loads);
  const nap = (ms) => new Promise((r) => { setTimeout(r, ms); });
  if (parallel) {
    while (alive() && programs.some((P) => !gl.getProgramParameter(P.p, parallel.COMPLETION_STATUS_KHR))) await nap(16);
  }
  for (const P of programs) {
    if (!alive()) return false;
    resolve(P);
    if (!parallel) await nap(0);
  }
  return alive();
}
export function dispose() {
  if (!gl) return;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  gl = null;
  programs = [];
  targets = [];
  loads = [];
  cur = null;
  noise = null;
  post = null;
}
