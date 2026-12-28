/**
 * Optional Supabase Integration Helper
 * Remains inactive until enabled in window.SITE_CONFIG.supabase.
 */
(function () {
  function getSupabaseConfig() {
    const cfg = window.SITE_CONFIG?.supabase;
    if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return null;
    return cfg;
  }

  window.FBC_BACKEND = {
    isEnabled() {
      return Boolean(getSupabaseConfig());
    },
    async submitQuotation(payload) {
      const cfg = getSupabaseConfig();
      if (!cfg) {
        return { ok: false, mode: "demo", error: "Supabase is disabled in config." };
      }

      const endpoint = `${cfg.url.replace(/\/$/, "")}/rest/v1/quotations`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          Prefer: "return=representation"
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        return { ok: false, mode: "supabase", error: `HTTP ${res.status}` };
      }
      const rows = await res.json();
      return { ok: true, mode: "supabase", data: rows[0] || null };
    }
  };
})();