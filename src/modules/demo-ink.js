// Book a demo + /demo landing: ink drops in the top right corner (client Loom, Dec 2026, tracker row 82).
// Nothing sits in the corner at rest. Every few seconds a drop falls from the top edge and, where it lands,
// becomes ink in water: it blooms, sinks, curls and thins out until the page is clear again, the way the drops
// do on the Version2 hero. The ink is a small fluid simulation on a transparent canvas, so it works on the
// light page. There is no cursor interaction and no static artwork (both were asked to go).
import { REDUCED } from '../base.js';

const BLUE = '#1252de';

const VERT = `precision highp float; attribute vec2 aPos; varying vec2 vUv,vL,vR,vT,vB; uniform vec2 texel;
  void main(){ vUv=aPos*.5+.5; vL=vUv-vec2(texel.x,0.); vR=vUv+vec2(texel.x,0.); vT=vUv+vec2(0.,texel.y); vB=vUv-vec2(0.,texel.y); gl_Position=vec4(aPos,0.,1.); }`;
const HEAD = `precision highp float; precision highp sampler2D; varying vec2 vUv,vL,vR,vT,vB;`;
const FRAG = {
  // gaussian with a lobed edge, so no drop is a perfect disc
  splat: HEAD + `uniform sampler2D uTarget; uniform float aspect,radius,wobble,seed; uniform vec3 color; uniform vec2 point;
    void main(){ vec2 p=vUv-point; p.x*=aspect; float an=atan(p.y,p.x);
      float w=1.+wobble*(.5*sin(3.*an+seed)+.3*sin(5.*an-seed*1.6)+.2*sin(7.*an+seed*2.2));
      gl_FragColor=vec4(texture2D(uTarget,vUv).xyz+exp(-dot(p,p)/(radius*w))*color,1.); }`,
  // thin veils fade faster than dense ink, which keeps the page clear between drops
  advect: HEAD + `uniform sampler2D uVel,uSrc; uniform vec2 velTexel; uniform float dt,dissipation,thinFade;
    void main(){ vec2 c=vUv-dt*texture2D(uVel,vUv).xy*velTexel; vec4 r=texture2D(uSrc,c);
      gl_FragColor=r/(1.+(dissipation+thinFade*exp(-max(r.x,0.)*5.))*dt); }`,
  curl: HEAD + `uniform sampler2D uVel; void main(){ gl_FragColor=vec4(.5*(texture2D(uVel,vR).y-texture2D(uVel,vL).y-texture2D(uVel,vT).x+texture2D(uVel,vB).x),0.,0.,1.); }`,
  // vorticity confinement, plus the ink's own weight: dense ink sinks
  force: HEAD + `uniform sampler2D uVel,uCurl,uDye; uniform float curl,dt,weight;
    void main(){ float L=texture2D(uCurl,vL).x,R=texture2D(uCurl,vR).x,T=texture2D(uCurl,vT).x,B=texture2D(uCurl,vB).x,C=texture2D(uCurl,vUv).x;
      vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L)); f/=length(f)+1e-4; f*=curl*C; f.y*=-1.;
      vec2 v=texture2D(uVel,vUv).xy+f*dt; v.y-=weight*texture2D(uDye,vUv).x*dt;
      gl_FragColor=vec4(clamp(v,-1000.,1000.),0.,1.); }`,
  divergence: HEAD + `uniform sampler2D uVel; void main(){ float L=texture2D(uVel,vL).x,R=texture2D(uVel,vR).x,T=texture2D(uVel,vT).y,B=texture2D(uVel,vB).y;
      vec2 C=texture2D(uVel,vUv).xy; if(vL.x<0.)L=-C.x; if(vR.x>1.)R=-C.x; if(vT.y>1.)T=-C.y; if(vB.y<0.)B=-C.y;
      gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.); }`,
  scale: HEAD + `uniform sampler2D uTex; uniform float value; void main(){ gl_FragColor=value*texture2D(uTex,vUv); }`,
  pressure: HEAD + `uniform sampler2D uP,uDiv; void main(){ gl_FragColor=vec4((texture2D(uP,vL).x+texture2D(uP,vR).x+texture2D(uP,vT).x+texture2D(uP,vB).x-texture2D(uDiv,vUv).x)*.25,0.,0.,1.); }`,
  gradient: HEAD + `uniform sampler2D uP,uVel; void main(){ vec2 v=texture2D(uVel,vUv).xy-vec2(texture2D(uP,vR).x-texture2D(uP,vL).x,texture2D(uP,vT).x-texture2D(uP,vB).x); gl_FragColor=vec4(v,0.,1.); }`,
  // pigment on a light page: thin ink is a bright wash, dense ink goes to the deep brand blue. Premultiplied alpha.
  display: HEAD + `uniform sampler2D uDye; uniform vec3 ink,deep;
    void main(){ float d=texture2D(uDye,vUv).x; float a=1.-exp(-d*2.2);
      vec3 c=mix(ink,deep,smoothstep(.35,1.,a)); a*=.92; gl_FragColor=vec4(c*a,a); }`,
};

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

function inkSim(canvas) {
  const params = { alpha: true, premultipliedAlpha: true, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };
  let gl = canvas.getContext('webgl2', params); const gl2 = !!gl;
  if (!gl) gl = canvas.getContext('webgl', params);
  if (!gl) return null;
  let texType, internal, linear = true;
  if (gl2) { if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null; texType = gl.HALF_FLOAT; internal = gl.RGBA16F; gl.getExtension('OES_texture_float_linear'); }
  else { const hf = gl.getExtension('OES_texture_half_float'); if (!hf) return null; texType = hf.HALF_FLOAT_OES; internal = gl.RGBA; linear = !!gl.getExtension('OES_texture_half_float_linear'); }

  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const P = {};
  try {
    const vs = compile(gl.VERTEX_SHADER, VERT);
    for (const name in FRAG) {
      const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, FRAG[name])); gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      P[name] = { p, u };
    }
  } catch (e) { console.warn('[givzey] demo ink disabled', e); return null; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(0); gl.disable(gl.BLEND);

  function fbo(w, h) {
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, texType, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const okFb = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb, w, h, okFb, bind(unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); return unit; } };
  }
  const pair = (w, h) => { let a = fbo(w, h), b = fbo(w, h); return { tx: 1 / w, ty: 1 / h, okFb: a.okFb && b.okFb, get read() { return a; }, get write() { return b; }, swap() { const t = a; a = b; b = t; } }; };

  let vel, dye, prs, div, curlT, aspect = 1, cur = null;
  const use = name => { cur = P[name]; gl.useProgram(cur.p); return cur.u; };
  const blit = target => {
    if (target) { gl.viewport(0, 0, target.w, target.h); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); }
    else { gl.viewport(0, 0, canvas.width, canvas.height); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  };
  function allocate() {
    const cw = canvas.clientWidth || 600, ch = canvas.clientHeight || 500, dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); aspect = cw / ch;
    const sim = 144, dyeRes = 640;
    const sw = Math.round(sim * Math.max(1, aspect)), sh = Math.round(sim / Math.min(1, aspect));
    const dw = Math.round(dyeRes * Math.max(1, aspect)), dh = Math.round(dyeRes / Math.min(1, aspect));
    vel = pair(sw, sh); dye = pair(dw, dh); prs = pair(sw, sh); div = fbo(sw, sh); curlT = fbo(sw, sh);
    return vel.okFb && dye.okFb && prs.okFb && div.okFb && curlT.okFb;
  }
  if (!allocate()) return null;

  function splat(x, y, vx, vy, amount, velRadius, dyeRadius = velRadius, wobble = 0) {
    const u = use('splat'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1f(u.aspect, aspect); gl.uniform2f(u.point, x, y);
    gl.uniform1f(u.wobble, 0); gl.uniform1f(u.seed, 0); gl.uniform1f(u.radius, velRadius / 100);
    gl.uniform1i(u.uTarget, vel.read.bind(0)); gl.uniform3f(u.color, vx, vy, 0); blit(vel.write); vel.swap();
    if (amount) { gl.uniform1f(u.radius, dyeRadius / 100); gl.uniform1f(u.wobble, wobble); gl.uniform1f(u.seed, Math.random() * 6.283); gl.uniform1i(u.uTarget, dye.read.bind(0)); gl.uniform3f(u.color, amount, 0, 0); blit(dye.write); dye.swap(); }
  }
  // one drop landing: a dense body that sinks as a plume, with uneven jets that curl into fringes and tendrils
  function drop(x, y, size = 1) {
    splat(x, y, (Math.random() - .5) * 120, -260 - Math.random() * 120, 1.25 * size, .6 * size, .2 * size, .55);
    const n = 6, turn = Math.random() < .5 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.283 + Math.random() * .9, r = .05 * size, sp = 260 + Math.random() * 300;
      splat(x + Math.cos(a) * r / aspect, y + Math.sin(a) * r, Math.cos(a + turn) * sp, Math.sin(a + turn) * sp, .3 * size, .14 * size, .04 * size, .45);
    }
  }
  function step(dt) {
    let u = use('curl'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uVel, vel.read.bind(0)); blit(curlT);
    u = use('force'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uVel, vel.read.bind(0)); gl.uniform1i(u.uCurl, curlT.bind(1)); gl.uniform1i(u.uDye, dye.read.bind(2));
    gl.uniform1f(u.curl, 22); gl.uniform1f(u.weight, 85); gl.uniform1f(u.dt, dt); blit(vel.write); vel.swap();
    u = use('divergence'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uVel, vel.read.bind(0)); blit(div);
    u = use('scale'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uTex, prs.read.bind(0)); gl.uniform1f(u.value, .8); blit(prs.write); prs.swap();
    u = use('pressure'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uDiv, div.bind(0));
    for (let i = 0; i < 14; i++) { gl.uniform1i(u.uP, prs.read.bind(1)); blit(prs.write); prs.swap(); }
    u = use('gradient'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform1i(u.uP, prs.read.bind(0)); gl.uniform1i(u.uVel, vel.read.bind(1)); blit(vel.write); vel.swap();
    u = use('advect'); gl.uniform2f(u.texel, vel.tx, vel.ty); gl.uniform2f(u.velTexel, vel.tx, vel.ty); gl.uniform1f(u.dt, dt);
    gl.uniform1i(u.uVel, vel.read.bind(0)); gl.uniform1i(u.uSrc, vel.read.bind(0)); gl.uniform1f(u.dissipation, .18); gl.uniform1f(u.thinFade, 0); blit(vel.write); vel.swap();
    gl.uniform1i(u.uVel, vel.read.bind(0)); gl.uniform1i(u.uSrc, dye.read.bind(1)); gl.uniform1f(u.dissipation, .1); gl.uniform1f(u.thinFade, .32); blit(dye.write); dye.swap();
  }
  const INK = hex('#3f7dff'), DEEP = hex(BLUE);
  function render() {
    const u = use('display'); gl.uniform2f(u.texel, dye.tx, dye.ty); gl.uniform1i(u.uDye, dye.read.bind(0));
    gl.uniform3f(u.ink, INK[0], INK[1], INK[2]); gl.uniform3f(u.deep, DEEP[0], DEEP[1], DEEP[2]); blit(null);
  }
  return { drop, step, render, resize: allocate };
}

export function initDemoInk() {
  const sec = document.querySelector('.section_demo');
  if (!sec || sec.querySelector('.gz-demo-ink')) return;
  if (REDUCED) return;   // nothing in the corner at rest, so reduced motion simply gets a clean page
  const box = document.createElement('div'); box.className = 'gz-demo-ink'; box.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas'); canvas.className = 'gz-demo-ink_canvas';
  box.appendChild(canvas); sec.prepend(box);
  const sim = inkSim(canvas);
  if (!sim) canvas.remove();

  let alive = true, timer = 0, raf = 0, busyUntil = 0, prev = performance.now();
  const frame = now => {
    raf = 0;
    if (!alive || document.hidden || now > busyUntil) { prev = now; return; }   // the loop sleeps once the ink has cleared
    const dt = Math.min((now - prev) / 1000, 1 / 30); prev = now;
    sim.step(dt); sim.render();
    raf = requestAnimationFrame(frame);
  };
  const wake = () => { busyUntil = performance.now() + 26000; if (sim && !raf) { prev = performance.now(); raf = requestAnimationFrame(frame); } };

  // a drop falls from the top edge; where it lands it turns into ink
  const drop = () => {
    if (!alive || document.hidden) return;
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    const x = w * (.34 + Math.random() * .5), y = h * (.14 + Math.random() * .26), s = 8 + Math.random() * 7;
    const fall = .7 + y / h * .5;
    const d = document.createElement('span'); d.className = 'gz-demo-drip';
    d.style.cssText = `left:${x.toFixed(1)}px;--s:${s.toFixed(1)}px;--y:${y.toFixed(1)}px;--c:${BLUE};--d:${fall.toFixed(2)}s`;
    box.append(d);
    setTimeout(() => {
      d.remove();
      if (sim) { wake(); sim.drop(x / w, 1 - y / h, .75 + (s - 8) / 7 * .5); }
      else { const ring = document.createElement('span'); ring.className = 'gz-demo-ring'; ring.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--c:${BLUE}`; box.append(ring); setTimeout(() => ring.remove(), 2000); }
    }, fall * 1000 - 40);
  };
  const next = () => { timer = setTimeout(() => { drop(); if (Math.random() < .3) setTimeout(drop, 520); next(); }, 3200 + Math.random() * 3800); };
  setTimeout(drop, 900); setTimeout(drop, 1700); next();
  new IntersectionObserver(es => { alive = es[0].isIntersecting; if (alive && sim && !raf && performance.now() < busyUntil) { prev = performance.now(); raf = requestAnimationFrame(frame); } }).observe(box);
  let rz = 0, lastW = innerWidth;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!sim || Math.abs(innerWidth - lastW) < 2) return; lastW = innerWidth; sim.resize(); }, 250); });
  addEventListener('pagehide', () => { clearTimeout(timer); cancelAnimationFrame(raf); });
}
