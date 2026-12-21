/**
 * WHAPIGEN — GA4 Interaction Tracking (G-RDYGH5PQHE)
 * Delegación única de eventos (cero impacto en rendimiento / LCP).
 */
(() => {
  'use strict';

  function track(eventName, params = {}) {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', eventName, {
      page_path: window.location.pathname,
      ...params,
    });
  }

  // 1. Clics clave (WhatsApp, Agendar, Instagram, Demo Tabs, Portafolio, FAQ, Email, Portales)
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (link) {
      const href = link.getAttribute('href') || '';
      const label = (link.textContent || link.getAttribute('aria-label') || '').trim().slice(0, 80);

      if (href.includes('wa.me/')) {
        track('whatsapp_click', { link_label: label, destination: href.split('?')[0] });
        return;
      }
      if (href.includes('agendar.html')) {
        track('agendar_click', { link_label: label });
        return;
      }
      if (href.includes('instagram.com/')) {
        track('instagram_click', { link_label: label });
        return;
      }
      if (link.classList.contains('copy-email-link')) {
        track('email_copy', { email: link.getAttribute('data-copy') || '' });
        return;
      }
      if (link.classList.contains('hero-web-showcase') || link.classList.contains('nav-highlight') || link.classList.contains('nav-cross-pill')) {
        track('portal_click', { link_label: label, target_href: href });
        return;
      }
    }

    // Tabs del demo de WhatsApp
    const tabBtn = e.target.closest('.tab-btn');
    if (tabBtn) {
      track('demo_tab_select', {
        rubro: (tabBtn.textContent || tabBtn.getAttribute('data-target') || '').trim(),
      });
      return;
    }

    // Apertura de videos del portafolio en /web/
    const projectTrigger = e.target.closest('.open-project-modal, .portfolio-card.swiper-slide-active');
    if (projectTrigger) {
      const title = projectTrigger.getAttribute('data-title') ||
                    projectTrigger.querySelector('[data-title]')?.getAttribute('data-title') || '';
      if (title) {
        track('portfolio_video_open', { project_title: title });
      }
      return;
    }

    // Preguntas frecuentes (solo al abrir)
    const faqBtn = e.target.closest('.faq-q');
    if (faqBtn) {
      const item = faqBtn.closest('.faq-item');
      // Después del toggle del listener principal, verificamos si quedó abierto
      setTimeout(() => {
        if (item?.classList.contains('open')) {
          track('faq_open', {
            question: (faqBtn.textContent || '').replace(/[+−-]$/, '').trim().slice(0, 100),
          });
        }
      }, 20);
    }
  }, { passive: true });

  // 2. Toggles de precios (USD/ARS, Mensual/Anual, Rubro)
  document.addEventListener('change', (e) => {
    const id = e.target?.id;
    if (id === 'currencyToggle' || id === 'webCurrencyToggle') {
      track('pricing_toggle', { toggle: 'currency', value: e.target.checked ? 'ARS' : 'USD' });
    } else if (id === 'billingToggle') {
      track('pricing_toggle', { toggle: 'billing', value: e.target.checked ? 'anual' : 'mensual' });
    } else if (id === 'industryToggle') {
      track('pricing_toggle', { toggle: 'industry', value: e.target.checked ? 'empresas' : 'servicios' });
    }
  }, { passive: true });

  // 3. Envío del formulario de contacto
  document.addEventListener('submit', (e) => {
    if (e.target?.id === 'contactForm') {
      const name = e.target.querySelector('[name="name"]')?.value?.trim();
      const phone = e.target.querySelector('[name="phone"]')?.value?.trim();
      const business = e.target.querySelector('[name="business"]')?.value?.trim();
      const message = e.target.querySelector('[name="message"]')?.value?.trim();
      if (name && phone && business && message) {
        track('contact_form_submit', { method: 'whatsapp' });
      }
    }
  }, { passive: true });
})();
