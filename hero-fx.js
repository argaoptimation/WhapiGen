/**
 * WHAPIGEN — Adaptive Desktop-Only WebGL Hero Shader (hero-fx.js)
 * - ZERO execution on mobile/touch or viewports < 1024px
 * - Auto-disabled on low / mid-low PCs (< 6 CPU threads, < 8 GB RAM, Save-Data, reduced-motion, software GPU)
 * - Lazy-loaded after window load / idle so LCP & TBT stay untouched
 * - Auto-pauses when hero leaves viewport or tab is hidden
 * - Live FPS circuit breaker: gracefully tears down if FPS < 45
 */
(() => {
  'use strict';

  function isEligibleHardware() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;

    // 1. Desktop con mouse y pantalla >= 1024px únicamente (0 ejecución en mobile/tablet)
    if (!window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)').matches) {
      return false;
    }

    // 2. Respetar accesibilidad (prefers-reduced-motion)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }

    // 3. Respetar modo ahorro de datos
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g')) {
      return false;
    }

    // 4. Desactivar en PCs de gama baja / media-baja (< 6 hilos lógicos o < 8 GB RAM)
    const cores = navigator.hardwareConcurrency;
    if (!cores || cores < 6) return false;

    const mem = navigator.deviceMemory;
    if (typeof mem === 'number' && mem < 8) return false;

    return true;
  }

  function isSoftwareRenderer(gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (!ext) return false;
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /swiftshader|llvmpipe|software|microsoft basic render|mesa.*soft|virgl/i.test(renderer);
    } catch {
      return false;
    }
  }

  const VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Shader GLSL: Aurora fluida + ondas de energía + campo de nodos luminosos + cursor spotlight
  const FRAG_SRC = `
    precision mediump float;
    varying vec2 v_uv;
    uniform float u_time;
    uniform vec2  u_res;
    uniform vec2  u_mouse;
    uniform float u_mouseActive;
    uniform float u_theme; // 1.0 = dark, 0.0 = light

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = rot * p * 2.02;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = v_uv;
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
      vec2 m = vec2((u_mouse.x - 0.5) * aspect, (1.0 - u_mouse.y) - 0.5);

      float t = u_time * 0.16;

      // Flujo fluido suave con leve desplazamiento hacia el cursor
      float mDist = length(p - m);
      float mInfluence = exp(-mDist * 2.8) * u_mouseActive;
      vec2 warp = vec2(
        fbm(p * 1.65 + vec2(t, -t * 0.6)),
        fbm(p * 1.65 + vec2(-t * 0.7, t * 0.9) + 3.1)
      );
      float flow = fbm(p * 1.9 + warp * 0.85 - (p - m) * mInfluence * 0.35 + vec2(0.0, t * 0.4));

      // Paleta WHAPIGEN: esmeralda, cian eléctrico y turquesa
      vec3 emerald   = vec3(0.00, 0.78, 0.56);
      vec3 cyan      = vec3(0.00, 0.62, 0.92);
      vec3 turquoise = vec3(0.00, 0.90, 0.84);
      vec3 violet    = vec3(0.42, 0.32, 0.95);

      vec3 col = mix(emerald, cyan, smoothstep(0.25, 0.75, flow));
      col = mix(col, turquoise, smoothstep(0.55, 0.92, warp.x));
      col = mix(col, violet, smoothstep(0.65, 0.98, warp.y) * 0.32);

      // Brillo reactivo al cursor (Cursor Spotlight volumétrico)
      float spot = exp(-mDist * 3.6) * u_mouseActive;
      col += mix(turquoise, cyan, 0.4) * spot * 0.45;

      // Partículas / nodos neuronales sutiles con paralaje por capas (cero draw calls extra)
      float particles = 0.0;
      for (int layer = 0; layer < 2; layer++) {
        float fl = float(layer) + 1.0;
        vec2 gp = p * (6.0 + fl * 4.5) + vec2(t * 0.55 * fl, -t * 0.35 * fl) + (m * 0.18 * fl * u_mouseActive);
        vec2 id = floor(gp);
        vec2 gv = fract(gp) - 0.5;
        float rnd = hash(id + fl * 17.3);
        if (rnd > 0.78) {
          vec2 off = vec2(sin(u_time * 0.6 + rnd * 25.0), cos(u_time * 0.5 + rnd * 19.0)) * 0.28;
          float d = length(gv - off);
          float twinkle = 0.55 + 0.45 * sin(u_time * 1.4 + rnd * 40.0);
          particles += smoothstep(0.085, 0.0, d) * twinkle * (0.45 / fl);
        }
      }
      col += turquoise * particles * 1.15;

      // Máscara suave en bordes para integración limpia con la siguiente sección
      float edgeFade = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.78, uv.y);
      float intensity = mix(0.11, 0.24, u_theme);
      float alpha = clamp((flow * intensity + spot * 0.16 + particles * 0.28) * edgeFade, 0.0, 0.55);

      gl_FragColor = vec4(col * alpha, alpha);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function mountHeroShader() {
    if (!isEligibleHardware()) return;

    const hero = document.querySelector('.hero');
    if (!hero) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero-webgl-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: true,
    });

    if (!gl || isSoftwareRenderer(gl)) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const locPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    const uTime        = gl.getUniformLocation(prog, 'u_time');
    const uRes         = gl.getUniformLocation(prog, 'u_res');
    const uMouse       = gl.getUniformLocation(prog, 'u_mouse');
    const uMouseActive = gl.getUniformLocation(prog, 'u_mouseActive');
    const uTheme       = gl.getUniformLocation(prog, 'u_theme');

    hero.insertBefore(canvas, hero.firstChild);

    let destroyed = false;
    let inView = true;
    let rafId = null;
    let startTime = performance.now();

    let targetMx = 0.5, targetMy = 0.5, curMx = 0.5, curMy = 0.5;
    let targetActive = 0.0, curActive = 0.0;
    let curTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 0.0 : 1.0;

    // Resolución interna reducida (0.65x, DPR máx 1.25) → costo mínimo en GPU
    function resize() {
      if (destroyed) return;
      if (window.innerWidth < 1024) {
        teardown();
        return;
      }
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const scale = 0.65;
      const w = Math.max(1, Math.floor(rect.width * dpr * scale));
      const h = Math.max(1, Math.floor(rect.height * dpr * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    }

    const onPointerMove = (e) => {
      const rect = hero.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetMx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetMy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      targetActive = 1.0;
    };

    const onPointerLeave = () => { targetActive = 0.0; };

    const themeObs = new MutationObserver(() => {
      curTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 0.0 : 1.0;
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const viewObs = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? false;
      if (inView && !document.hidden && !destroyed && !rafId) {
        lastFpsCheck = performance.now();
        frames = 0;
        rafId = requestAnimationFrame(render);
      }
    }, { threshold: 0.02 });
    viewObs.observe(hero);

    const onVisibility = () => {
      if (!document.hidden && inView && !destroyed && !rafId) {
        lastFpsCheck = performance.now();
        frames = 0;
        rafId = requestAnimationFrame(render);
      }
    };

    hero.addEventListener('pointermove', onPointerMove, { passive: true });
    hero.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    function teardown() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      hero.removeEventListener('pointermove', onPointerMove);
      hero.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      themeObs.disconnect();
      viewObs.disconnect();
      canvas.classList.remove('is-ready');
      setTimeout(() => {
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch { /* ignore */ }
        canvas.remove();
      }, 450);
    }

    // FPS Watchdog: si baja de 45 FPS sostenidos, apaga el shader automáticamente
    let frames = 0;
    let lastFpsCheck = performance.now();
    let lowFpsStrikes = 0;
    const warmupEnd = performance.now() + 1800;

    function render(now) {
      if (destroyed || !inView || document.hidden) {
        rafId = null;
        return;
      }

      frames++;
      if (now - lastFpsCheck >= 1000) {
        const fps = (frames * 1000) / (now - lastFpsCheck);
        frames = 0;
        lastFpsCheck = now;
        if (now > warmupEnd) {
          if (fps < 45) {
            lowFpsStrikes++;
            if (lowFpsStrikes >= 2) {
              teardown();
              return;
            }
          } else {
            lowFpsStrikes = 0;
          }
        }
      }

      curMx += (targetMx - curMx) * 0.08;
      curMy += (targetMy - curMy) * 0.08;
      curActive += (targetActive - curActive) * 0.06;

      gl.uniform1f(uTime, (now - startTime) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uMouse, curMx, curMy);
      gl.uniform1f(uMouseActive, curActive);
      gl.uniform1f(uTheme, curTheme);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(render);
    }

    resize();
    if (!destroyed) {
      rafId = requestAnimationFrame(render);
      requestAnimationFrame(() => canvas.classList.add('is-ready'));
    }
  }

  // Lazy boot tras window load + idle para impacto 0 en LCP
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(mountHeroShader, { timeout: 1200 });
    } else {
      setTimeout(mountHeroShader, 350);
    }
  }, { once: true });
})();
