(function () {
  const STORAGE_KEY = "fbc_lang";

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
  }

  function getPrefix() {
    const p = window.location.pathname.replace(/\\/g, "/");
    return p.includes("/services/") || p.includes("/admin/") ? "../" : "";
  }

  function applyDict(dict, lang) {
    const safeLang = lang === "ar" ? "ar" : "en";
    document.documentElement.lang = safeLang;
    document.documentElement.dir = safeLang === "ar" ? "rtl" : "ltr";

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const val = getByPath(dict, el.getAttribute("data-i18n"));
      if (typeof val === "string") el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const val = getByPath(dict, el.getAttribute("data-i18n-placeholder"));
      if (typeof val === "string") el.setAttribute("placeholder", val);
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const val = getByPath(dict, el.getAttribute("data-i18n-aria"));
      if (typeof val === "string") el.setAttribute("aria-label", val);
    });

    const pageTitleKey = document.body?.getAttribute("data-i18n-title");
    if (pageTitleKey) {
      const titleVal = getByPath(dict, pageTitleKey);
      if (typeof titleVal === "string") document.title = titleVal;
    }

    window.dispatchEvent(new CustomEvent("fbc:langchange", { detail: { lang: safeLang, dict } }));
  }

  async function loadLang(lang) {
    const safeLang = lang === "ar" ? "ar" : "en";
    try {
      const res = await fetch(`${getPrefix()}data/${safeLang}.json`, { cache: "no-store" });
      const dict = await res.json();
      applyDict(dict, safeLang);
      localStorage.setItem(STORAGE_KEY, safeLang);
    } catch (err) {
      console.error("i18n load failed:", err);
    }
  }

  window.FBC_I18N = { loadLang, getCurrentLang: () => (document.documentElement.lang === "ar" ? "ar" : "en") };

  document.addEventListener("DOMContentLoaded", () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const initial = saved === "ar" || saved === "en" ? saved : "en";
    loadLang(initial);

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = document.documentElement.lang === "ar" ? "en" : "ar";
        loadLang(next);
      });
    });
  });
})();