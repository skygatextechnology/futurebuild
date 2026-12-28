(function () {
  function syncConfigStrings() {
    const cfg = window.SITE_CONFIG;
    const isAr = document.documentElement.lang === "ar";

    if (cfg?.contact) {
      document.querySelectorAll("[data-config-phone]").forEach((el) => {
        el.textContent = cfg.contact.phoneDisplay;
        if (el.tagName === "A") el.href = cfg.contact.phoneHref;
      });
      document.querySelectorAll("[data-config-email]").forEach((el) => {
        el.textContent = cfg.contact.email;
        if (el.tagName === "A") el.href = `mailto:${cfg.contact.email}`;
      });
      document.querySelectorAll("[data-config-hours]").forEach((el) => {
        el.textContent = isAr ? cfg.contact.workingHoursAr : cfg.contact.workingHoursEn;
      });
      document.querySelectorAll("[data-config-wa]").forEach((el) => {
        if (el.tagName === "A") el.href = `https://wa.me/${cfg.contact.whatsappNumber}`;
      });
    }

    if (cfg?.developer) {
      document.querySelectorAll("[data-config-credit]").forEach((el) => {
        el.textContent = isAr ? cfg.developer.creditAr : cfg.developer.creditEn;
      });
    }

    document.querySelectorAll("[data-config-year]").forEach((el) => {
      el.textContent = String(new Date().getFullYear());
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    syncConfigStrings();
    window.addEventListener("fbc:langchange", syncConfigStrings);

    const burger = document.getElementById("hamburger-btn");
    const menu = document.getElementById("nav-menu");
    if (burger && menu) {
      burger.addEventListener("click", () => {
        const open = menu.classList.toggle("open");
        burger.setAttribute("aria-expanded", String(open));
      });
    }

    const heroVideo = document.querySelector(".home-hero__tower");
    if (heroVideo && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      heroVideo.play().catch((error) => {
        console.warn("Homepage tower video could not autoplay:", error);
      });
    }
  });
})();