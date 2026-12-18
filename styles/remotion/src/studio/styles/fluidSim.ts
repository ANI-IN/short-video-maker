// A small real-time fluid solver on the GPU (WebGL2): the classic grid method of advect -> add forces -> make
// divergence-free with a pressure solve. The technique is the well-known one (Stam; also PavelDoGreat's MIT demo);
// this is our own compact implementation. It steps forward one video frame at a time, so a frame is always the
// result of every step before it, whichever browser tab renders it.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 px;`;
const FS = {
  advect: `uniform sampler2D vel, src; uniform float dt, fade; void main(){ vec2 c = uv - dt*texture(vel,uv).xy*px; o = texture(src,c)*fade; }`,
  splat: `uniform sampler2D src; uniform vec2 at; uniform vec3 val; uniform float r, aspect; void main(){ vec2 d = uv-at; d.x *= aspect; o = vec4(texture(src,uv).xyz + val*exp(-dot(d,d)/r), 1); }`,
  curl: `uniform sampler2D vel; void main(){ float l=texture(vel,uv-vec2(px.x,0)).y, r=texture(vel,uv+vec2(px.x,0)).y, b=texture(vel,uv-vec2(0,px.y)).x, t=texture(vel,uv+vec2(0,px.y)).x; o=vec4(.5*(r-l-t+b),0,0,1); }`,
  confine: `uniform sampler2D vel, cur; uniform float dt, k; void main(){ float l=texture(cur,uv-vec2(px.x,0)).x, r=texture(cur,uv+vec2(px.x,0)).x, b=texture(cur,uv-vec2(0,px.y)).x, t=texture(cur,uv+vec2(0,px.y)).x, c=texture(cur,uv).x; vec2 f=.5*vec2(abs(t)-abs(b), abs(l)-abs(r)); f/=length(f)+1e-4; o=vec4(texture(vel,uv).xy + f*k*c*dt,0,1); }`,
  div: `uniform sampler2D vel; void main(){ float l=texture(vel,uv-vec2(px.x,0)).x, r=texture(vel,uv+vec2(px.x,0)).x, b=texture(vel,uv-vec2(0,px.y)).y, t=texture(vel,uv+vec2(0,px.y)).y; o=vec4(.5*(r-l+t-b),0,0,1); }`,
  jacobi: `uniform sampler2D prs, dvg; void main(){ float l=texture(prs,uv-vec2(px.x,0)).x, r=texture(prs,uv+vec2(px.x,0)).x, b=texture(prs,uv-vec2(0,px.y)).x, t=texture(prs,uv+vec2(0,px.y)).x; o=vec4((l+r+b+t-texture(dvg,uv).x)*.25,0,0,1); }`,
  grad: `uniform sampler2D prs, vel; void main(){ float l=texture(prs,uv-vec2(px.x,0)).x, r=texture(prs,uv+vec2(px.x,0)).x, b=texture(prs,uv-vec2(0,px.y)).x, t=texture(prs,uv+vec2(0,px.y)).x; o=vec4(texture(vel,uv).xy - .5*vec2(r-l,t-b),0,1); }`,
  show: `uniform sampler2D src; void main(){ vec3 c = texture(src,uv).rgb; c = 1. - exp(-c*1.9); float edge = smoothstep(.0,.16,uv.y)*smoothstep(.0,.18,1.-uv.y); o = vec4(mix(vec3(.02,.027,.05), vec3(.02,.027,.05)+c, edge),1); }`,
};
type FBO = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const COL = [[0.02, 0.5, 0.45], [0.55, 0.05, 0.28], [0.6, 0.38, 0.05], [0.14, 0.2, 0.65]];

export const createFluid = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })!;
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 float render targets are not available');
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); return s; };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const prog = Object.fromEntries(Object.entries(FS).map(([k, f]) => { const p = gl.createProgram()!; gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `${HEAD} ${f}`)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return [k, p]; })) as Record<keyof typeof FS, WebGLProgram>;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fbo = (w: number, h: number): FBO => { const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h }; };
  const SW = 180, SH = 320, DW = 540, DH = 960;
  const pair = (w: number, h: number) => ({ a: fbo(w, h), b: fbo(w, h), swap() { const t = this.a; this.a = this.b; this.b = t; } });
  const vel = pair(SW, SH), dye = pair(DW, DH), prs = pair(SW, SH), dvg = fbo(SW, SH), crl = fbo(SW, SH);
  const run = (p: WebGLProgram, out: FBO | null, tex: Record<string, FBO>, f: Record<string, number | number[]>, px = [1 / SW, 1 / SH]) => {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fb ?? null); gl.viewport(0, 0, out?.w ?? canvas.width, out?.h ?? canvas.height);
    Object.entries(tex).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(gl.getUniformLocation(p, n), i); });
    Object.entries({ px, ...f }).forEach(([n, v]) => { const u = gl.getUniformLocation(p, n); if (typeof v === 'number') gl.uniform1f(u, v); else if (v.length === 2) gl.uniform2fv(u, v); else gl.uniform3fv(u, v); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const splat = (x: number, y: number, dx: number, dy: number, col: number[], r = 0.0012) => {
    run(prog.splat, vel.b, { src: vel.a }, { at: [x, y], val: [dx, dy, 0], r, aspect: SW / SH }); vel.swap();
    run(prog.splat, dye.b, { src: dye.a }, { at: [x, y], val: col, r, aspect: SW / SH }); dye.swap();
  };
  let done = 0;
  const step = (n: number) => {
    const t = n / 30, dt = 1 / 30;
    // two moving stirrers, plus a burst from a new seeded spot every couple of seconds
    for (let i = 0; i < 4; i++) { const a = t * (i % 2 ? -0.9 : 0.75) + i * 1.6; const x = 0.5 + (i < 2 ? 0.3 : 0.16) * Math.cos(a), y = 0.52 + (i < 2 ? 0.2 : 0.27) * Math.sin(a * 1.3); splat(x, y, -Math.sin(a) * 7 * (i % 2 ? -1 : 1), Math.cos(a * 1.3) * 8, COL[(i + Math.floor(t / 9)) % 4].map((c) => c * 0.24), 0.0013); }
    if (n % 45 === 1) { const k = Math.floor(n / 45); const a = hash(k) * 6.283; splat(0.22 + 0.56 * hash(k + 9), 0.3 + 0.42 * hash(k + 17), Math.cos(a) * 110, Math.sin(a) * 110, COL[k % 4].map((c) => c * 1.1), 0.003); }
    run(prog.curl, crl, { vel: vel.a }, {}); run(prog.confine, vel.b, { vel: vel.a, cur: crl }, { dt, k: 16 }); vel.swap();
    run(prog.div, dvg, { vel: vel.a }, {});
    for (let i = 0; i < 28; i++) { run(prog.jacobi, prs.b, { prs: prs.a, dvg }, {}); prs.swap(); }
    run(prog.grad, vel.b, { prs: prs.a, vel: vel.a }, {}); vel.swap();
    run(prog.advect, vel.b, { vel: vel.a, src: vel.a }, { dt: dt * 4, fade: 0.988 }); vel.swap();
    run(prog.advect, dye.b, { vel: vel.a, src: dye.a }, { dt: dt * 4, fade: 0.992 }); dye.swap();
  };
  return (frame: number) => {                 // advance to `frame` (+3 s warm-up so the film opens mid-motion) and draw
    const target = frame + 90;
    while (done < target) step(++done);
    run(prog.show, null, { src: dye.a }, {});
  };
};
