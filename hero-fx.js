/**
 * WHAPIGEN — Ultra-Lightweight Desktop-Only AI Neural Network (hero-fx.js)
 * - Representa IA con nodos que se interconectan dinámicamente y pequeños pulsos de señal
 * - Canvas 2D liviano (~28 nodos, 30 FPS tope, DPR 1, sin shadowBlur) → < 0.2 ms/frame
 * - 0% ejecución en mobile / tablet (< 1024px o touch)
 * - Auto-desactivado en PCs de gama baja / media-baja (< 6 hilos, < 8 GB RAM, Save-Data, reduced-motion)
 * - Auto-pausa al salir del Hero o cambiar de pestaña + apagado automático si bajan los FPS
 */
(() => {
  'use strict';

  function isEligibleHardware() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;

    // 1. Solo desktop con mouse y pantalla >= 1024px (nunca en celulares ni tablets)
    if (!window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)').matches) {
      return false;
    }

    // 2. Respetar accesibilidad (prefers-reduced-motion)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }

    // 3. Respetar ahorro de datos / conexiones lentas
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g')) {
      return false;
    }

    // 4. Desactivar en PCs de gama baja y media-baja (< 6 hilos lógicos o < 8 GB RAM)
    const cores = navigator.hardwareConcurrency;
    if (!cores || cores < 6) return false;

    const mem = navigator.deviceMemory;
    if (typeof mem === 'number' && mem < 8) return false;

    return true;
  }

  function mountNeuralNetwork() {
    if (!isEligibleHardware()) return;

    const hero = document.querySelector('.hero');
    if (!hero) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero-webgl-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!ctx) return;

    hero.insertBefore(canvas, hero.firstChild);

    let width = 0;
    let height = 0;
    let destroyed = false;
    let inView = true;
    let rafId = null;

    let mouseX = -9999;
    let mouseY = -9999;
    let mouseActive = false;

    let isLight = document.documentElement.getAttribute('data-theme') === 'light';

    // Nodos IA (cantidad acotada para costo mínimo)
    const NODE_COUNT = 28;
    const LINK_DIST = 165;
    const LINK_DIST_SQ = LINK_DIST * LINK_DIST;
    const MOUSE_DIST = 195;
    const MOUSE_DIST_SQ = MOUSE_DIST * MOUSE_DIST;

    const nodes = [];
    const pulses = []; // Señales discretas viajando entre nodos conectados

    function initNodes() {
      nodes.length = 0;
      for (let i = 0; i < NODE_COUNT; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.42,
          vy: (Math.random() - 0.5) * 0.42,
          r: 1.6 + Math.random() * 1.4,
          hue: i % 3 === 0 ? 'emerald' : (i % 3 === 1 ? 'cyan' : 'turquoise'),
        });
      }
    }

    function resize() {
      if (destroyed) return;
      if (window.innerWidth < 1024) {
        teardown();
        return;
      }
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      // DPR 1 intencional: líneas suaves y consumo mínimo de CPU/GPU
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        if (nodes.length === 0) initNodes();
        else {
          for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].x > width) nodes[i].x = Math.random() * width;
            if (nodes[i].y > height) nodes[i].y = Math.random() * height;
          }
        }
      }
    }

    const onPointerMove = (e) => {
      const rect = hero.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
      mouseActive = true;
    };

    const onPointerLeave = () => {
      mouseActive = false;
      mouseX = -9999;
      mouseY = -9999;
    };

    const themeObs = new MutationObserver(() => {
      isLight = document.documentElement.getAttribute('data-theme') === 'light';
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const viewObs = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? false;
      if (inView && !document.hidden && !destroyed && !rafId) {
        lastDraw = performance.now();
        lastFpsCheck = lastDraw;
        renderedFrames = 0;
        rafId = requestAnimationFrame(loop);
      }
    }, { threshold: 0.02 });
    viewObs.observe(hero);

    const onVisibility = () => {
      if (!document.hidden && inView && !destroyed && !rafId) {
        lastDraw = performance.now();
        lastFpsCheck = lastDraw;
        renderedFrames = 0;
        rafId = requestAnimationFrame(loop);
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
      setTimeout(() => canvas.remove(), 400);
    }

    // Tope de 30 FPS (33.3ms/frame) + Watchdog si el equipo cae por debajo de 20 FPS reales
    const FRAME_INTERVAL = 1000 / 30;
    let lastDraw = performance.now();
    let lastFpsCheck = lastDraw;
    let renderedFrames = 0;
    let slowStrikes = 0;
    const warmupEnd = lastDraw + 2000;

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);

      const lineBase = isLight ? '0, 145, 165' : '0, 225, 200';
      const mouseLineBase = isLight ? '0, 155, 229' : '39, 215, 141';
      const maxLineAlpha = isLight ? 0.24 : 0.28;
      const maxMouseAlpha = isLight ? 0.34 : 0.40;

      // 1. Actualizar posiciones de nodos
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < 10) { n.x = 10; n.vx = Math.abs(n.vx); }
        else if (n.x > width - 10) { n.x = width - 10; n.vx = -Math.abs(n.vx); }
        if (n.y < 10) { n.y = 10; n.vy = Math.abs(n.vy); }
        else if (n.y > height - 10) { n.y = height - 10; n.vy = -Math.abs(n.vy); }
      }

      // 2. Conexiones entre nodos cercanos (red neuronal IA)
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK_DIST_SQ) {
            const ratio = 1 - Math.sqrt(d2) / LINK_DIST;
            ctx.strokeStyle = `rgba(${lineBase}, ${(ratio * maxLineAlpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();

            // Ocasionalmente dispara un pulso de señal IA por la conexión (máx 4 activos)
            if (pulses.length < 4 && ratio > 0.35 && Math.random() < 0.0025) {
              pulses.push({ a, b, t: 0, speed: 0.024 + Math.random() * 0.018 });
            }
          }
        }

        // Conexión sutil con el cursor en el Hero
        if (mouseActive) {
          const mdx = a.x - mouseX;
          const mdy = a.y - mouseY;
          const md2 = mdx * mdx + mdy * mdy;
          if (md2 < MOUSE_DIST_SQ) {
            const mRatio = 1 - Math.sqrt(md2) / MOUSE_DIST;
            ctx.strokeStyle = `rgba(${mouseLineBase}, ${(mRatio * maxMouseAlpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouseX, mouseY);
            ctx.stroke();
          }
        }
      }

      // 3. Pulsos viajando por las conexiones
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t += p.speed;
        const dx = p.a.x - p.b.x;
        const dy = p.a.y - p.b.y;
        if (p.t >= 1 || dx * dx + dy * dy > LINK_DIST_SQ) {
          pulses.splice(i, 1);
          continue;
        }
        const px = p.a.x + (p.b.x - p.a.x) * p.t;
        const py = p.a.y + (p.b.y - p.a.y) * p.t;
        const fade = Math.sin(p.t * Math.PI);
        ctx.fillStyle = isLight
          ? `rgba(0, 155, 229, ${(fade * 0.85).toFixed(3)})`
          : `rgba(0, 242, 255, ${(fade * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Dibujar nodos
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.hue === 'emerald') {
          ctx.fillStyle = isLight ? 'rgba(0, 175, 125, 0.55)' : 'rgba(39, 215, 141, 0.65)';
        } else if (n.hue === 'cyan') {
          ctx.fillStyle = isLight ? 'rgba(0, 145, 215, 0.55)' : 'rgba(42, 169, 255, 0.65)';
        } else {
          ctx.fillStyle = isLight ? 'rgba(0, 170, 165, 0.52)' : 'rgba(0, 242, 255, 0.62)';
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(now) {
      if (destroyed || !inView || document.hidden) {
        rafId = null;
        return;
      }

      if (now - lastDraw >= FRAME_INTERVAL) {
        lastDraw = now - ((now - lastDraw) % FRAME_INTERVAL);
        drawFrame();
        renderedFrames++;
      }

      // Watchdog de FPS cada 1.2s (con tope 30 FPS, si baja de 20 FPS sostenidos se apaga)
      if (now - lastFpsCheck >= 1200) {
        const fps = (renderedFrames * 1000) / (now - lastFpsCheck);
        renderedFrames = 0;
        lastFpsCheck = now;
        if (now > warmupEnd) {
          if (fps < 20) {
            slowStrikes++;
            if (slowStrikes >= 2) {
              teardown();
              return;
            }
          } else {
            slowStrikes = 0;
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    }

    resize();
    if (!destroyed) {
      rafId = requestAnimationFrame(loop);
      requestAnimationFrame(() => canvas.classList.add('is-ready'));
    }
  }

  // Lazy boot tras window load + idle para impacto 0 en LCP
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(mountNeuralNetwork, { timeout: 1200 });
    } else {
      setTimeout(mountNeuralNetwork, 350);
    }
  }, { once: true });
})();
