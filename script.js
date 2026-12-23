// ===== ARS / USD Toggle =====
let blueRate = null;
let currMode = 'USD';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDesktopFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function showWhapiToast(message, type = 'info') {
  let region = document.getElementById('whapi-toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'whapi-toast-region';
    region.className = 'whapi-toast-region';
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.appendChild(region);
  }
  const toast = document.createElement('div');
  toast.className = `whapi-toast whapi-toast--${type}`;
  toast.textContent = message;
  region.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function animatePriceNumber(el, targetText) {
  if (prefersReducedMotion) {
    el.textContent = targetText;
    return;
  }
  const fromNum = parseFloat(String(el.textContent).replace(/\./g, '').replace(/[^0-9]/g, ''));
  const toNum = parseFloat(String(targetText).replace(/\./g, '').replace(/[^0-9]/g, ''));
  if (isNaN(fromNum) || isNaN(toNum) || fromNum === toNum) {
    el.textContent = targetText;
    return;
  }
  const useLocale = String(targetText).includes('.');
  const duration = 320;
  const start = performance.now();
  el.classList.add('price-updating');
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const cur = Math.round(fromNum + (toNum - fromNum) * eased);
    el.textContent = useLocale ? cur.toLocaleString('es-AR') : String(cur);
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = targetText;
      el.classList.remove('price-updating');
    }
  };
  requestAnimationFrame(tick);
}

async function fetchBlue() {
  const wrap = document.getElementById('currency-toggle-wrap');
  try {
    const r = await fetch('https://dolarapi.com/v1/dolares/blue');
    if (!r.ok) throw new Error('rate unavailable');
    const d = await r.json();
    blueRate = parseFloat(d.venta);
    const info = document.getElementById('blue-rate-info');
    if (info) info.textContent = `USD Blue Venta: $${blueRate.toLocaleString('es-AR')}`;
    if (wrap) {
      wrap.classList.remove('is-loading');
      wrap.classList.add('is-ready');
    }
  } catch {
    if (wrap) wrap.style.display = 'none';
  }
}

function toARS(usdStr) {
  const num = parseFloat(String(usdStr).replace(/[^0-9.]/g, ''));
  if (isNaN(num)) return usdStr;
  const rounded = Math.floor((num * blueRate) / 500) * 500;
  return rounded.toLocaleString('es-AR');
}

function refreshPrices() {
  const isYearly = document.getElementById('billingToggle')?.checked;
  const key = isYearly ? 'yearly' : 'monthly';
  document.querySelectorAll('.value').forEach(el => {
    const usd = el.getAttribute(`data-${key}`);
    if (!usd) return;
    const target = (currMode === 'ARS' && blueRate) ? toARS(usd) : usd;
    animatePriceNumber(el, target);
  });
  document.querySelectorAll('.period').forEach(el => {
    const raw = el.getAttribute(`data-${key}`) || el.getAttribute('data-monthly') || '';
    el.textContent = (currMode === 'ARS') ? raw.replace('USD', 'ARS') : raw;
  });
}

const industryToggle = document.getElementById('industryToggle');
const esteticaElements = document.querySelectorAll('.type-estetica');
const empresaElements = document.querySelectorAll('.type-empresa');
const labelEstetica = document.getElementById('label-estetica');
const labelEmpresa = document.getElementById('label-empresa');

industryToggle?.addEventListener('change', () => {
    if (industryToggle.checked) {
        // MODO EMPRESA
        esteticaElements.forEach(el => el.style.display = 'none');
        empresaElements.forEach(el => el.style.display = 'block');
        if (labelEmpresa) {
          labelEmpresa.style.fontWeight = '700'; // Bold
          labelEmpresa.style.color = 'var(--primary)';
        }
        if (labelEstetica) {
          labelEstetica.style.fontWeight = '400'; // Normal
          labelEstetica.style.color = 'inherit';
        }
    } else {
        // MODO ESTÉTICA
        esteticaElements.forEach(el => el.style.display = 'block');
        empresaElements.forEach(el => el.style.display = 'none');
        if (labelEstetica) {
          labelEstetica.style.fontWeight = '700';
          labelEstetica.style.color = 'var(--primary)';
        }
        if (labelEmpresa) {
          labelEmpresa.style.fontWeight = '400';
          labelEmpresa.style.color = 'inherit';
        }
    }
});

// Utils
const $  = (s, ctx=document) => ctx.querySelector(s);
const $$ = (s, ctx=document) => Array.from(ctx.querySelectorAll(s));



// Año footer
const yearEl = $("#year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Nav mobile
const navToggle = $("#navtoggle");
const navLinks  = $("#navlinks");
navToggle?.addEventListener("click", () => {
  const show = navLinks.classList.toggle("show");
  navToggle.setAttribute("aria-expanded", String(show));
});

// Tema (inicializado síncronamente en <head> para evitar destello oscuro->claro)
(() => {
  const stored = localStorage.getItem("theme");
  const initial = stored || "dark";
  document.documentElement.setAttribute("data-theme", initial);
  document.documentElement.style.colorScheme = initial === "light" ? "light" : "dark";
})();

$("#themeToggle")?.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme") || "light";
  const next = cur === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  document.documentElement.style.colorScheme = next === "light" ? "light" : "dark";
  const metaTc = document.getElementById("meta-theme-color");
  if (metaTc) metaTc.setAttribute("content", next === "light" ? "#e6f6f4" : "#0b1220");
  localStorage.setItem("theme", next);
});

// Scroll progress (100% GPU transform: scaleX, passive + rAF para fluidez 90/120 Hz)
(() => {
  const bar = $("#scroll-progress");
  if (!bar) return;
  let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  let ticking = false;

  const updateMax = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };
  const renderBar = () => {
    ticking = false;
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    bar.style.transform = `scaleX(${progress})`;
  };

  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(renderBar);
    }
  }, { passive: true });
  window.addEventListener("resize", updateMax, { passive: true });
  window.addEventListener("load", () => { updateMax(); renderBar(); }, { once: true });
})();

window.addEventListener("DOMContentLoaded", () => {

  /* === DETECTOR DE INSTAGRAM / FACEBOOK === */
  const ua = navigator.userAgent || navigator.vendor || window.opera;
  // Detectamos palabras clave de los navegadores in-app
  const isInApp = (ua.indexOf("Instagram") > -1) || (ua.indexOf("FBAN") > -1) || (ua.indexOf("FBAV") > -1);

  if (isInApp) {
    const alertBox = document.getElementById("insta-alert");
    const closeBtn = document.getElementById("close-alert");
    
    // Mostramos el alerta
    if (alertBox) alertBox.classList.add("show");
    
    // Opción para cerrar el alerta si el usuario quiere sufrir igual
    if (closeBtn) {
        closeBtn.addEventListener("click", () => {
            alertBox.classList.remove("show");
        });
    }
  }
  
  // Smooth scroll (Lenis solo en desktop con mouse y sin reduced-motion)
  if (window.Lenis && isDesktopFinePointer && !prefersReducedMotion) {
    const lenis = new Lenis({ duration: 0.95, smoothWheel: true });
    let lenisRafId = null;
    const raf = (t) => {
      if (document.hidden) { lenisRafId = null; return; }
      lenis.raf(t);
      lenisRafId = requestAnimationFrame(raf);
    };
    lenisRafId = requestAnimationFrame(raf);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !lenisRafId) lenisRafId = requestAnimationFrame(raf);
    });
  }

  // Iconos SVG compartidos para simulación realista de WhatsApp
  const blueDoubleCheckSvg = `<svg class="wa-double-check" viewBox="0 0 16 11" width="15" height="11" fill="none"><path d="M11.05.5a.65.65 0 0 0-.46.19L5.35 5.93 3.41 4a.65.65 0 1 0-.92.92l2.4 2.4a.65.65 0 0 0 .92 0l5.7-5.7a.65.65 0 0 0-.46-1.12z" fill="#53bdeb"/><path d="M14.05.5a.65.65 0 0 0-.46.19l-5.7 5.7a.65.65 0 1 0 .92.92l5.24-5.24a.65.65 0 0 0-.46-1.12z" fill="#53bdeb"/></svg>`;
  const grayDoubleCheckSvg = `<svg class="wa-double-check" viewBox="0 0 16 11" width="15" height="11" fill="none"><path d="M11.05.5a.65.65 0 0 0-.46.19L5.35 5.93 3.41 4a.65.65 0 1 0-.92.92l2.4 2.4a.65.65 0 0 0 .92 0l5.7-5.7a.65.65 0 0 0-.46-1.12z" fill="#8696a0"/><path d="M14.05.5a.65.65 0 0 0-.46.19l-5.7 5.7a.65.65 0 1 0 .92.92l5.24-5.24a.65.65 0 0 0-.46-1.12z" fill="#8696a0"/></svg>`;
  const waSendPlaneSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`;
  const waMicIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>`;
  const simSleep = (ms) => new Promise(res => setTimeout(res, ms));

  // Simula tipeo real del usuario en la barra inferior del teléfono antes de enviar
  async function typeUserInputBar(phoneRoot, text, isCancelled) {
    const inputSpan = $(".chat-input-placeholder", phoneRoot);
    const micBtn = $(".chat-mic-btn", phoneRoot);
    if (!inputSpan) return;

    inputSpan.classList.add("is-typing");
    inputSpan.textContent = "";
    if (micBtn) micBtn.innerHTML = waSendPlaneSvg;

    const clean = text.trim();
    // Velocidad ágil y natural (~22ms por letra, acotada para frases largas)
    const stepMs = Math.max(14, Math.min(28, Math.floor(720 / Math.max(clean.length, 1))));
    for (let c = 1; c <= clean.length; c++) {
      if (isCancelled()) return;
      inputSpan.textContent = clean.slice(0, c);
      inputSpan.scrollLeft = inputSpan.scrollWidth;
      await simSleep(stepMs);
    }
    if (isCancelled()) return;
    await simSleep(130);
    if (micBtn) {
      micBtn.classList.add("send-tap");
      await simSleep(110);
      micBtn.classList.remove("send-tap");
      micBtn.innerHTML = waMicIconSvg;
    }
    inputSpan.classList.remove("is-typing");
    inputSpan.textContent = "Mensaje";
  }

  // Hero: chat en vivo estilo WhatsApp realista (Usuario tipeando + Bot respondiendo)
  const live = $("#live-chat");
  const typing = $("#typing");
  if (live && typing) {
    const heroPhone = live.closest(".phone");
    const heroStatus = heroPhone ? $(".chat-header-status", heroPhone) : null;

    const msgs = [
      { t:"out", s:"hola buenas", time:"10:41" },
      { t:"out", s:"quiero saber como funciona esto", time:"10:41" },
      { t:"in",  s:"Hola! Automatizamos tus mensajes de WhatsApp con IA para atender 24/7.", time:"10:41" },
      { t:"out", s:"y que cosas se pueden automatizar", time:"10:42" },
      { t:"in",  s:"Toma de pedidos, agendar citas, pre-calificación de consultas y mucho más!", time:"10:42" },
      { t:"in",  s:"Todo personalizado en base a tu negocio y con tono bien humano.", time:"10:42" },
      { t:"out", s:"buenisimo", time:"10:43" },
      { t:"out", s:"como se si sirve en mi caso", time:"10:43" },
      { 
        t:"in", 
        isCard: true, 
        s:"Agendá una breve llamada de diagnóstico para ver tu caso 👇", 
        btnText:"Agendar llamada", 
        btnUrl:"agendar.html", 
        time:"10:43" 
      },
    ];

    (async () => {
      await simSleep(900);
      const pendingTicks = [];
      for (let i = 0; i < msgs.length; i++) {
        const item = msgs[i];
        if (item.t === "out") {
          await typeUserInputBar(heroPhone, item.s, () => false);
        } else {
          // Al leer el bot, marcamos en azul los tildes previos
          while (pendingTicks.length) {
            const tk = pendingTicks.shift();
            if (tk) tk.innerHTML = blueDoubleCheckSvg;
          }
          if (heroStatus) {
            heroStatus.textContent = "escribiendo...";
            heroStatus.classList.add("typing-now");
          }
          typing.style.display = "inline-flex";
          live.scrollTop = live.scrollHeight;
          await simSleep(950);
          typing.style.display = "none";
          if (heroStatus) {
            heroStatus.textContent = "en línea";
            heroStatus.classList.remove("typing-now");
          }
        }

        const el = document.createElement("div");
        el.className = `msg msg-${item.t} msg-animate${item.isCard ? ' msg-card' : ''}`;

        let metaHtml = `<span class="msg-meta"><span class="msg-time">${item.time}</span>`;
        if (item.t === "out") {
          metaHtml += `<span class="msg-ticks">${grayDoubleCheckSvg}</span>`;
        }
        metaHtml += `</span>`;

        if (item.isCard) {
          el.innerHTML = `
            <span>${item.s}</span>
            ${metaHtml}
            <div class="msg-card-action">
              <a href="${item.btnUrl}" target="_blank" rel="noopener noreferrer" class="wa-action-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                <span>${item.btnText}</span>
              </a>
            </div>
          `;
        } else {
          el.innerHTML = `<span>${item.s}</span>${metaHtml}`;
        }

        live.insertBefore(el, typing);
        if (item.t === "out") {
          pendingTicks.push($(".msg-ticks", el));
        }
        live.scrollTop = live.scrollHeight;
        await simSleep(item.t === "out" ? 380 : 520);
      }
      while (pendingTicks.length) {
        const tk = pendingTicks.shift();
        if (tk) tk.innerHTML = blueDoubleCheckSvg;
      }
    })();
  }

  // Swipers
  if (window.Swiper) {
    if (document.querySelector(".cases-swiper")) {
      new Swiper(".cases-swiper", {
        slidesPerView: "auto",
        spaceBetween: 12,
        freeMode: true,
        loop: true,
        autoplay: { delay: 1, disableOnInteraction: false },
        speed: 4500,
      });
    }

    // Portfolio 3D Coverflow Carousel (Orden secuencial estricto y sin bugs de bucle)
    if (document.querySelector(".portfolio-3d-swiper")) {
      const portfolioSwiper = new Swiper(".portfolio-3d-swiper", {
        effect: "coverflow",
        grabCursor: false,
        centeredSlides: true,
        slidesPerView: "auto",
        initialSlide: 0,
        loop: false,
        rewind: true,
        slideToClickedSlide: true,
        touchStartPreventDefault: false,
        threshold: 6,
        preventClicks: false,
        preventClicksPropagation: false,
        speed: 600,
        coverflowEffect: {
          rotate: 20,
          stretch: 0,
          depth: 200,
          modifier: 1,
          slideShadows: true,
        },
        pagination: {
          el: ".portfolio-pagination",
          clickable: true,
        },
        navigation: {
          nextEl: ".portfolio-arrow-next",
          prevEl: ".portfolio-arrow-prev",
        },
        breakpoints: {
          320: { slidesPerView: 1.15, coverflowEffect: { depth: 90, rotate: 12 } },
          640: { slidesPerView: 1.35, coverflowEffect: { depth: 150, rotate: 16 } },
          1024: { slidesPerView: 2.1, coverflowEffect: { depth: 220, rotate: 20 } },
        }
      });

      portfolioSwiper.on('click', (swiper, e) => {
        console.log("[Portfolio Swiper Click] tag:", e.target?.tagName, "class:", e.target?.className, "closestBtn:", e.target?.closest(".open-project-modal"), "closestCard:", e.target?.closest(".portfolio-card"));
        const openBtn = e.target.closest(".open-project-modal");
        if (openBtn) {
          triggerProjectModalFromEl(openBtn);
          return;
        }
        const clickedSlide = swiper.clickedSlide || e.target.closest(".portfolio-card");
        if (!clickedSlide) return;
        if (clickedSlide.classList.contains("swiper-slide-active")) {
          triggerProjectModalFromEl(clickedSlide);
        }
      });
    }
  }

  // --- Desplegable de Características y Aplicaciones ---
  const specsTrigger = $("#specsTriggerBtn");
  const specsDrawer = $("#specsDrawer");
  const triggerLabel = $("#triggerLabelText");

  function toggleSpecs(forceOpen) {
    if (!specsDrawer || !specsTrigger) return;
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : !specsDrawer.classList.contains("active");
    specsDrawer.classList.toggle("active", shouldOpen);
    specsTrigger.classList.toggle("active", shouldOpen);
    specsTrigger.setAttribute("aria-expanded", String(shouldOpen));
    if (triggerLabel) {
      triggerLabel.textContent = shouldOpen ? "Ocultar detalles" : "Desplegar detalles";
    }
  }

  specsTrigger?.addEventListener("click", () => toggleSpecs());
  specsTrigger?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleSpecs();
    }
  });

  const openAndScrollToSpecs = (selector) => {
    toggleSpecs(true);
    setTimeout(() => {
      const target = $(selector) || specsDrawer;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 160);
  };

  $("#heroFeaturesBtn")?.addEventListener("click", () => openAndScrollToSpecs("#features"));
  $("#navLinkFeatures")?.addEventListener("click", (e) => {
    e.preventDefault();
    openAndScrollToSpecs("#features");
  });
  $("#navLinkUsecases")?.addEventListener("click", (e) => {
    e.preventDefault();
    openAndScrollToSpecs("#usecases");
  });

  // --- Modal de Proyectos / Videos (Soporta MP4, YouTube, Vimeo y Google Drive) ---
  const projectModal = $("#projectModal");
  const closeModalBtn = $("#closeProjectModal");
  const modalTitle = $("#modalTitle");
  const modalDesc = $("#modalDesc");
  const modalTags = $("#modalTags");
  const modalPlayer = $("#modalVideoPlayer");
  const modalIframe = $("#modalVideoIframe");
  const modalPlaceholder = $("#modalVideoPlaceholder");

  function formatVideoUrl(url) {
    if (!url) return "";
    let trimmed = url.trim();
    // Soporte directo para Google Drive
    if (trimmed.includes("drive.google.com")) {
      // Convierte /view?usp=sharing o /view en /preview para embed
      let driveUrl = trimmed.replace(/\/view(\?.*)?$/, "/preview");
      if (!driveUrl.includes("/preview")) {
        driveUrl = driveUrl.replace(/\?usp=sharing/, "").replace(/\/+$/, "") + "/preview";
      }
      return driveUrl;
    }
    // Soporte YouTube (todos los formatos: normal, share, shorts, embed)
    if (trimmed.includes("youtu.be/")) {
      const id = trimmed.split("youtu.be/")[1]?.split(/[?&#]/)[0];
      return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
    }
    if (trimmed.includes("youtube.com/watch")) {
      try {
        const urlObj = new URL(trimmed);
        const id = urlObj.searchParams.get("v");
        return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
      } catch (e) {
        const id = trimmed.split("v=")[1]?.split("&")[0];
        return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
      }
    }
    if (trimmed.includes("youtube.com/shorts/")) {
      const id = trimmed.split("youtube.com/shorts/")[1]?.split(/[?&#]/)[0];
      return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
    }
    if (trimmed.includes("youtube.com/embed/")) {
      return trimmed.includes("?") ? `${trimmed}&autoplay=1` : `${trimmed}?autoplay=1`;
    }
    return trimmed;
  }

  function triggerProjectModalFromEl(el) {
    console.log("[Portfolio Debug] triggerProjectModalFromEl called from element:", el);
    if (!el) {
      console.warn("[Portfolio Warning] triggerProjectModalFromEl called with null/undefined element!");
      return;
    }
    const title = el.getAttribute("data-title") || el.querySelector("[data-title]")?.getAttribute("data-title") || "Proyecto Whapigen";
    const desc = el.getAttribute("data-desc") || el.querySelector("[data-desc]")?.getAttribute("data-desc") || "";
    const tags = el.getAttribute("data-tags") || el.querySelector("[data-tags]")?.getAttribute("data-tags") || "";
    const video = el.getAttribute("data-video") || el.querySelector("[data-video]")?.getAttribute("data-video") || "";

    console.log("[Portfolio Debug] Extracted data:", { title, desc, tags, video });

    if (!video) {
      console.warn("[Portfolio Warning] No video attribute found for element:", el);
      return;
    }

    openProjectModal({ title, desc, tags, video });
  }

  function openProjectModal(data) {
    console.log("[Portfolio Debug] openProjectModal executing with payload:", data);
    if (!projectModal) {
      console.warn("[Portfolio Warning] projectModal element not found in DOM!");
      return;
    }
    if (modalTitle) modalTitle.textContent = data.title || "Proyecto Whapigen";
    if (modalDesc) modalDesc.textContent = data.desc || "";
    
    if (modalTags) {
      modalTags.innerHTML = "";
      if (data.tags) {
        data.tags.split(",").forEach(t => {
          const span = document.createElement("span");
          span.className = "p-tag highlight";
          span.textContent = t.trim();
          modalTags.appendChild(span);
        });
      }
    }

    if (data.video && data.video.trim()) {
      const rawUrl = data.video.trim();
      const vUrl = formatVideoUrl(rawUrl);
      console.log("[Portfolio Debug] Formatted video URL for iframe/player:", vUrl);

      if (vUrl.includes("youtube.com") || vUrl.includes("vimeo.com") || vUrl.includes("drive.google.com")) {
        if (modalPlayer) { modalPlayer.style.display = "none"; modalPlayer.pause(); }
        if (modalIframe) {
          modalIframe.src = vUrl;
          modalIframe.style.display = "block";
        }
        if (modalPlaceholder) modalPlaceholder.style.display = "none";
      } else {
        // Video directo MP4 / WebM
        if (modalIframe) { modalIframe.style.display = "none"; modalIframe.src = ""; }
        if (modalPlayer) {
          modalPlayer.src = vUrl;
          modalPlayer.style.display = "block";
          modalPlayer.play().catch((err) => console.warn("[Portfolio Warning] Video player autoplay blocked:", err));
        }
        if (modalPlaceholder) modalPlaceholder.style.display = "none";
      }
    } else {
      console.warn("[Portfolio Warning] Empty video string in openProjectModal, displaying placeholder");
      if (modalPlayer) { modalPlayer.style.display = "none"; modalPlayer.pause(); }
      if (modalIframe) { modalIframe.style.display = "none"; modalIframe.src = ""; }
      if (modalPlaceholder) modalPlaceholder.style.display = "flex";
    }

    projectModal.classList.add("open");
    projectModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeProjectModal() {
    if (!projectModal) return;
    projectModal.classList.remove("open");
    projectModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (modalPlayer) {
      modalPlayer.pause();
      modalPlayer.currentTime = 0;
    }
    if (modalIframe) {
      modalIframe.src = "";
    }
  }



  $$(".open-project-modal").forEach(btn => {
    btn.addEventListener("click", (e) => {
      console.log("[Portfolio Debug] Direct click on .open-project-modal button:", btn);
      e.stopPropagation();
      triggerProjectModalFromEl(btn);
    });
  });

  $$(".portfolio-card").forEach(card => {
    card.addEventListener("click", (e) => {
      console.log("[Portfolio Debug] Click on .portfolio-card container:", card, "target:", e.target);
      if (e.target.closest(".open-project-modal")) return;
      // Si la tarjeta ya está en foco/activa (o si es click directo), abrir el modal
      if (card.classList.contains("swiper-slide-active") || !card.classList.contains("swiper-slide")) {
        triggerProjectModalFromEl(card);
      }
    });
  });

  closeModalBtn?.addEventListener("click", closeProjectModal);
  projectModal?.addEventListener("click", (e) => {
    if (e.target === projectModal) closeProjectModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && projectModal?.classList.contains("open")) {
      closeProjectModal();
    }
  });

  // ===== Motor de Simulación en Vivo para Pestañas de #demo =====
  const demoScriptsMap = new Map();
  let demoSimToken = 0;

  function parseDemoPanel(panel) {
    if (demoScriptsMap.has(panel.id)) return demoScriptsMap.get(panel.id);
    const chatBox = $(".chat.small", panel);
    if (!chatBox) {
      console.warn("[DemoSim] No se encontró .chat.small en panel:", panel.id);
      return [];
    }
    const steps = [];
    Array.from(chatBox.children).forEach(node => {
      if (node.classList.contains("chat-date-pill")) {
        steps.push({ kind: "date", html: node.innerHTML });
      } else if (node.classList.contains("msg")) {
        const isOut = node.classList.contains("msg-out");
        const clone = node.cloneNode(true);
        const metaEl = $(".msg-meta", clone);
        const timeStr = metaEl ? ($(".msg-time", metaEl)?.textContent || "") : "";
        if (metaEl) metaEl.remove();
        steps.push({
          kind: isOut ? "out" : "in",
          bodyHtml: clone.innerHTML.trim(),
          plainText: (clone.textContent || "").trim(),
          time: timeStr
        });
      }
    });
    demoScriptsMap.set(panel.id, steps);
    return steps;
  }

  function resetDemoPanelUI(panel) {
    const statusEl = $(".chat-header-status", panel);
    if (statusEl) {
      statusEl.textContent = "en línea";
      statusEl.classList.remove("typing-now");
    }
    const inputSpan = $(".chat-input-placeholder", panel);
    if (inputSpan) {
      inputSpan.classList.remove("is-typing");
      inputSpan.textContent = "Mensaje";
    }
    const micBtn = $(".chat-mic-btn", panel);
    if (micBtn) {
      micBtn.classList.remove("send-tap");
      micBtn.innerHTML = waMicIconSvg;
    }
  }

  async function runDemoPanel(panel, instant = false) {
    if (!panel) {
      console.warn("[DemoSim] runDemoPanel abortado: panel nulo");
      return;
    }
    const steps = parseDemoPanel(panel);
    const chatBox = $(".chat.small", panel);
    if (!chatBox || !steps.length) {
      console.warn("[DemoSim] runDemoPanel sin pasos en:", panel.id);
      return;
    }

    const myToken = ++demoSimToken;
    const isCancelled = () => myToken !== demoSimToken;

    // Asegurar visibilidad del teléfono frente a IntersectionObserver
    const phoneEl = $(".phone", panel);
    if (phoneEl) phoneEl.classList.add("in-view");

    // Reiniciar contenedor y crear burbuja de escribiendo
    $$(".panel").forEach(resetDemoPanelUI);
    chatBox.innerHTML = "";
    const typingEl = document.createElement("div");
    typingEl.className = "typing-bubble";
    typingEl.style.display = "none";
    typingEl.innerHTML = "<span></span><span></span><span></span>";
    chatBox.appendChild(typingEl);

    const statusEl = $(".chat-header-status", panel);
    const pendingOutTicks = [];

    for (let idx = 0; idx < steps.length; idx++) {
      if (isCancelled()) return;
      const step = steps[idx];

      if (step.kind === "date") {
        const pill = document.createElement("div");
        pill.className = "chat-date-pill";
        pill.innerHTML = step.html;
        chatBox.insertBefore(pill, typingEl);
        chatBox.scrollTop = chatBox.scrollHeight;
        if (!instant && idx > 0) await simSleep(300);
        continue;
      }

      if (!instant) {
        if (step.kind === "out") {
          await typeUserInputBar(panel, step.plainText, isCancelled);
          if (isCancelled()) return;
        } else {
          // Sofía / el bot lee los mensajes del usuario -> doble tilde azul
          await simSleep(240);
          if (isCancelled()) return;
          while (pendingOutTicks.length) {
            const tEl = pendingOutTicks.shift();
            if (tEl) tEl.innerHTML = blueDoubleCheckSvg;
          }
          if (statusEl) {
            statusEl.textContent = "escribiendo...";
            statusEl.classList.add("typing-now");
          }
          typingEl.style.display = "inline-flex";
          chatBox.scrollTop = chatBox.scrollHeight;
          const botThinkMs = Math.max(820, Math.min(1350, step.plainText.length * 10));
          await simSleep(botThinkMs);
          if (isCancelled()) return;
          typingEl.style.display = "none";
          if (statusEl) {
            statusEl.textContent = "en línea";
            statusEl.classList.remove("typing-now");
          }
        }
      }

      const msgDiv = document.createElement("div");
      msgDiv.className = `msg msg-${step.kind}${instant ? "" : " msg-animate"}`;
      const ticksSvg = instant ? blueDoubleCheckSvg : grayDoubleCheckSvg;
      const metaHtml = `<span class="msg-meta"><span class="msg-time">${step.time}</span>${step.kind === "out" ? `<span class="msg-ticks">${ticksSvg}</span>` : ""}</span>`;
      msgDiv.innerHTML = `<span>${step.bodyHtml}</span>${metaHtml}`;
      chatBox.insertBefore(msgDiv, typingEl);

      if (!instant && step.kind === "out") {
        pendingOutTicks.push($(".msg-ticks", msgDiv));
      }
      chatBox.scrollTop = chatBox.scrollHeight;

      if (!instant) {
        const nextStep = steps[idx + 1];
        // Si el usuario manda varios mensajes seguidos (ráfaga real), pausa corta; si cambia de turno, pausa natural
        const pauseMs = (step.kind === "out" && nextStep && nextStep.kind === "out") ? 240 : 480;
        await simSleep(pauseMs);
      }
    }

    while (pendingOutTicks.length) {
      const tEl = pendingOutTicks.shift();
      if (tEl) tEl.innerHTML = blueDoubleCheckSvg;
    }
  }

  // Pre-parsear todos los paneles al cargar
  $$("#demo .panel").forEach(parseDemoPanel);

  // Arrancar automáticamente cuando la sección #demo entra en pantalla
  const demoSec = $("#demo");
  if (demoSec) {
    let demoStartedOnce = false;
    const demoObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !demoStartedOnce) {
          demoStartedOnce = true;
          const activePanel = $("#demo .panel.active");
          if (activePanel) runDemoPanel(activePanel, false);
        }
      });
    }, { threshold: 0.18 });
    demoObs.observe(demoSec);
  }

  // Tabs demo interactivos (reinician simulación en vivo al cambiar de rubro)
  $$(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-target");
      if (!target) {
        console.warn("[DemoTabs] El botón no posee atributo data-target:", btn);
        return;
      }
      const nextPanel = $(target);
      if (!nextPanel) {
        console.warn("[DemoTabs] No existe el panel destino:", target);
        return;
      }
      $$(".tab-btn").forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected","false"); });
      btn.classList.add("active");
      btn.setAttribute("aria-selected","true");
      $$(".panel").forEach(p => p.classList.remove("active"));
      nextPanel.classList.add("active");
      runDemoPanel(nextPanel, false);
    });
  });

  // Botones de control de simulación (Repetir en vivo / Ver chat completo)
  $("#demoReplayBtn")?.addEventListener("click", () => {
    const activePanel = $("#demo .panel.active");
    if (!activePanel) {
      console.warn("[DemoControls] Repetir abortado: no hay panel activo en #demo");
      return;
    }
    runDemoPanel(activePanel, false);
  });

  $("#demoSkipBtn")?.addEventListener("click", () => {
    const activePanel = $("#demo .panel.active");
    if (!activePanel) {
      console.warn("[DemoControls] Ver completo abortado: no hay panel activo en #demo");
      return;
    }
    runDemoPanel(activePanel, true);
  });

  // Toggle precios (mensual / anual) — usa refreshPrices para respetar el modo ARS
  document.getElementById('billingToggle')?.addEventListener('change', refreshPrices);

  // Toggle USD / ARS
  const currencyToggle = document.getElementById('currencyToggle');
  currencyToggle?.addEventListener('change', () => {
    currMode = currencyToggle.checked ? 'ARS' : 'USD';
    document.getElementById('curr-usd-btn')?.classList.toggle('active', !currencyToggle.checked);
    document.getElementById('curr-ars-btn')?.classList.toggle('active',  currencyToggle.checked);
    refreshPrices();
  });
  
  // Tilt (solo desktop con mouse y sin reduced-motion)
  if (window.VanillaTilt && isDesktopFinePointer && !prefersReducedMotion) {
    VanillaTilt.init($$(".tilt"), { max: 8, speed: 400, glare: true, "max-glare": 0.12 });
  }

  // --- Spotlight Hover (solo desktop, GPU CSS custom props) ---
  if (isDesktopFinePointer && !prefersReducedMotion) {
    $$('.card, .meta-pricing-notice').forEach(card => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }, { passive: true });
    });
  }

  // --- Magnetic Buttons (efecto sutil y acotado, solo desktop) ---
  if (isDesktopFinePointer && !prefersReducedMotion) {
    $$('.btn.primary, .btn.ghost, .btn.contrast').forEach(btn => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = Math.max(-3, Math.min(3, (e.clientX - (rect.left + rect.width  / 2)) * 0.06));
        const dy = Math.max(-2, Math.min(2, (e.clientY - (rect.top  + rect.height / 2)) * 0.06));
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
        btn.style.transition = 'transform 0.18s ease-out';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
        btn.style.transition = 'transform 0.35s ease-out';
      });
    });
  }

  // --- Copy-to-Clipboard en correo del footer ---
  $$('.copy-email-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const text = link.getAttribute('data-copy');
      if (!text || !navigator.clipboard) return;
      e.preventDefault();
      navigator.clipboard.writeText(text).then(() => {
        showWhapiToast(`Correo copiado: ${text}`, 'success');
      }).catch(() => {
        window.location.href = link.href;
      });
    });
  });

  // Typed
  if (window.Typed) {
    new Typed("#typed", {
      strings: ["estudios jurídicos", "consultorios y clínicas", "comercios y distribuidoras", "centros estéticos", "pymes de distintos rubros"],
      typeSpeed: 36, backSpeed: 18, backDelay: 1300, loop: true,
    });
  }

  // Scroll reveal one-shot — IntersectionObserver (sin repaints repetidos al scrollear 90/120 Hz)
  (() => {
    const SEL = '.section-title,.section-subtitle,.card,.case,.review,.phone,.why-item,.process-step,.faq-item';
    document.querySelectorAll('.section:not(.hero)').forEach(sec => {
      sec.querySelectorAll(SEL).forEach((el, i) => {
        el.style.setProperty('--sr-d', `${Math.min(i, 4) * 0.06}s`);
      });
    });
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('in-view');
          obs.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -3% 0px' });
    const fullSel = SEL.split(',').map(s => `.section:not(.hero) ${s}`).join(',');
    document.querySelectorAll(fullSel).forEach(el => obs.observe(el));
  })();

  // Carrusel horizontal de precios en mobile (sincroniza pills con scroll-snap nativo)
  (() => {
    const nav = document.querySelector('[data-pricing-nav="home-pricing"]');
    const track = document.getElementById('home-pricing');
    if (!nav || !track) return;
    const pills = Array.from(nav.querySelectorAll('.plan-pill'));
    const cards = Array.from(track.querySelectorAll('.card.price'));
    if (!pills.length || !cards.length) return;

    const setActive = (idx) => {
      pills.forEach((p, i) => {
        p.classList.toggle('active', i === idx);
        p.setAttribute('aria-selected', String(i === idx));
      });
    };

    pills.forEach((pill, idx) => {
      pill.addEventListener('click', () => {
        setActive(idx);
        cards[idx]?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      });
    });

    const cardObs = new IntersectionObserver((entries) => {
      let best = null;
      entries.forEach(entry => {
        if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
          best = entry;
        }
      });
      if (best) {
        const idx = cards.indexOf(best.target);
        if (idx >= 0) setActive(idx);
      }
    }, { root: track, threshold: [0.55, 0.75] });
    cards.forEach(c => cardObs.observe(c));
  })();

  // FAQ accordion (con aria-expanded WCAG)
  $$('.faq-q').forEach(btn => {
    btn.setAttribute('type', 'button');
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.contains('open');
      $$('.faq-item.open').forEach(i => {
        i.classList.remove('open');
        i.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* === Lógica del Formulario a WhatsApp === */
  const contactForm = document.getElementById('contactForm');
  const formMsg = document.getElementById('formMsg');

  if (contactForm) {
    const requiredFields = $$('input[required], textarea[required]', contactForm);
    requiredFields.forEach(field => {
      field.addEventListener('input', () => field.classList.remove('field-invalid'));
    });

    contactForm.addEventListener('submit', function(e) {
      e.preventDefault(); // ESTO evita que la página se recargue

      // 1. Anti-spam
      const honeyPot = contactForm.querySelector('input[name="empresa"]');
      if (honeyPot && honeyPot.value) return;

      // 2. Captura de datos
      const formData = new FormData(contactForm);
      const name = String(formData.get('name') || '').trim();
      const phone = String(formData.get('phone') || '').trim();
      const business = String(formData.get('business') || '').trim();
      const message = String(formData.get('message') || '').trim();

      // 3. Validación visual por campo
      let firstInvalid = null;
      requiredFields.forEach(field => {
        if (!field.value.trim()) {
          field.classList.add('field-invalid');
          if (!firstInvalid) firstInvalid = field;
        } else {
          field.classList.remove('field-invalid');
        }
      });

      if (!name || !phone || !business || !message) {
        if (formMsg) {
          formMsg.textContent = "Por favor, completá los campos marcados.";
          formMsg.style.color = "#ff6b6b";
        }
        showWhapiToast("Completá los campos obligatorios antes de enviar.", "error");
        firstInvalid?.focus();
        return;
      }

      // 4. Armado del mensaje
      const text = encodeURIComponent(
        `Hola, quiero que me contacten:\n` +
        `*Nombre:* ${name}\n` +
        `*Empresa:* ${business}\n` +
        `*Número de contacto:* ${phone}\n` +
        `*Consulta:* ${message}`
      );

      // 5. Redirección (número personal del titular)
      const myPhone = '5492664405019';
      window.open(`https://wa.me/${myPhone}?text=${text}`, '_blank', 'noopener,noreferrer');

      if (formMsg) {
        formMsg.textContent = "✅ Abriendo WhatsApp...";
        formMsg.style.color = "var(--primary)";
      }
      showWhapiToast("Abriendo WhatsApp con tu consulta...", "success");
      
      contactForm.reset();
    });
  }
});

window.addEventListener('load', () => {
    setTimeout(() => {
        const fab = document.querySelector('.floating-cta');
        if (fab) fab.classList.add('visible');
    }, 2000);
    fetchBlue();
    setInterval(fetchBlue, 30 * 60 * 1000);
});

document.addEventListener('DOMContentLoaded', async () => {
  const reviewsWrapper = document.getElementById('reviewsWrapper');
  const reviewsContainer = document.getElementById('reviewsContainer');
  const reviewsLoading = document.getElementById('reviewsLoading');

  if (!reviewsWrapper || !reviewsContainer || !reviewsLoading) return;

  try {
    const SUPABASE_URL = 'https://olelcgovidfyfwiydrrr.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sZWxjZ292aWRmeWZ3aXlkcnJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4NDEzNzQsImV4cCI6MjA5NTQxNzM3NH0.zaPyxa7bQObIaoG6J65bPvmEBwCO8uzr43UOO3y1-es';
    
    const res = await fetch(`${SUPABASE_URL}/rest/v1/reviews?allow_public_display=eq.true&is_approved=eq.true&order=created_at.desc`, {
      method: 'GET',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (!res.ok) throw new Error('Error fetching reviews');

    const reviews = await res.json();
    
    if (reviews && reviews.length > 0) {
      reviewsLoading.style.display = 'none';
      reviewsContainer.style.display = 'block';

      reviews.forEach(review => {
        const slide = document.createElement('div');
        slide.className = 'swiper-slide';
        
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        const initial = review.client_name.charAt(0).toUpperCase();
        const roleText = review.role_or_company ? review.role_or_company : 'Cliente Whapigen';
        
        slide.innerHTML = `
          <div class="review-card">
            <div class="review-stars">${stars}</div>
            <div class="review-comment">"${review.comment}"</div>
            <div class="review-author">
              <div class="review-avatar">${initial}</div>
              <div class="review-meta">
                <h4>${review.client_name}</h4>
                <p>${roleText}</p>
                ${review.client_url ? `<a href="${review.client_url}" target="_blank" rel="noopener noreferrer" style="color: var(--primary); font-size: 12px; text-decoration: none; margin-top: 4px; display: inline-block;">${review.client_url}</a>` : ''}
              </div>
            </div>
          </div>
        `;
        reviewsWrapper.appendChild(slide);
      });

      new Swiper('.reviews-swiper', {
        slidesPerView: 1,
        spaceBetween: 20,
        pagination: {
          el: '.swiper-pagination',
          clickable: true,
        },
        breakpoints: {
          640: { slidesPerView: 2, spaceBetween: 24 },
          1024: { slidesPerView: 3, spaceBetween: 32 },
        },
        autoplay: {
          delay: 4000,
          disableOnInteraction: true,
        }
      });
    } else {
      reviewsLoading.className = 'reviews-empty-msg';
      reviewsLoading.textContent = '¡Sé el primero en dejar una reseña!';
    }
  } catch (error) {
    console.error('Error loading reviews:', error);
    reviewsLoading.className = 'reviews-empty-msg';
    reviewsLoading.textContent = 'No se pudieron cargar los testimonios en este momento.';
  }
});
