/**
 * Admin Portal Client (Supabase Auth + RBAC REST)
 * Supports quotations, contact enquiries, career applications, status updates, deletion, and CSV export.
 * Never store service_role keys in frontend code.
 */
(function () {
  const SESSION_KEY = "fbc_admin_token";
  const QUOTE_STATUSES = ["new", "reviewing", "quoted", "archived"];
  const APP_STATUSES = ["new", "reviewing", "shortlisted", "archived"];
  let cachedQuotations = [];

  function getCfg() {
    const cfg = window.SITE_CONFIG?.supabase;
    if (!cfg || !cfg.enabled || !cfg.url || !cfg.anonKey) return null;
    return {
      url: cfg.url.replace(/\/$/, ""),
      anonKey: cfg.anonKey
    };
  }

  function showAlert(id, type, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    el.hidden = false;
  }

  function csvCell(value) {
    const raw = value === null || value === undefined ? "" : String(value);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  function exportQuotationsCsv() {
    const headers = ["reference_code", "full_name", "email", "service", "location", "status", "internal_notes", "created_at"];
    const lines = [
      headers.join(","),
      ...cachedQuotations.map((row) => headers.map((h) => csvCell(row[h])).join(","))
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fbc-quotations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderQuotations() {
    const tbody = document.getElementById("quotations-tbody");
    const filter = document.getElementById("status-filter")?.value || "all";
    if (!tbody) return;

    const rows = filter === "all"
      ? cachedQuotations
      : cachedQuotations.filter((r) => r.status === filter);

    tbody.innerHTML = "";
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.textContent = "No quotation records match this filter.";
      td.style.color = "var(--color-text-muted)";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach((row) => {
      const tr = document.createElement("tr");

      const addCell = (text) => {
        const td = document.createElement("td");
        td.textContent = text ? String(text) : "—";
        tr.appendChild(td);
      };

      addCell(row.reference_code);
      addCell(row.full_name);
      addCell(row.email);
      addCell(row.service);
      addCell(row.location);

      const statusTd = document.createElement("td");
      const select = document.createElement("select");
      select.className = "form-control";
      select.style.padding = "0.3rem 0.5rem";
      QUOTE_STATUSES.forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        opt.selected = row.status === st;
        select.appendChild(opt);
      });
      select.addEventListener("change", () => updateRecord("quotations", row.id, { status: select.value }));
      statusTd.appendChild(select);
      tr.appendChild(statusTd);

      const notesTd = document.createElement("td");
      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-control";
      input.style.padding = "0.3rem 0.5rem";
      input.value = row.internal_notes || "";
      input.placeholder = "Internal note...";
      input.addEventListener("change", () => updateRecord("quotations", row.id, { internal_notes: input.value }));
      notesTd.appendChild(input);
      tr.appendChild(notesTd);

      const actTd = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-outline-dark btn-sm";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteRecord("quotations", row.id));
      actTd.appendChild(delBtn);
      tr.appendChild(actTd);

      tbody.appendChild(tr);
    });
  }

  function renderEnquiries(rows) {
    const tbody = document.getElementById("enquiries-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.textContent = "No contact enquiries found.";
      td.style.color = "var(--color-text-muted)";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      ["reference_code", "full_name", "email", "message", "created_at"].forEach((col) => {
        const td = document.createElement("td");
        td.textContent = row[col] ? String(row[col]) : "—";
        tr.appendChild(td);
      });
      const actTd = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-outline-dark btn-sm";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteRecord("contact_enquiries", row.id));
      actTd.appendChild(delBtn);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    });
  }

  function renderApplications(rows) {
    const tbody = document.getElementById("applications-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.textContent = "No career applications found.";
      td.style.color = "var(--color-text-muted)";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      const addCell = (text) => {
        const td = document.createElement("td");
        td.textContent = text ? String(text) : "—";
        tr.appendChild(td);
      };

      addCell(row.reference_code);
      addCell(row.full_name);
      addCell(row.email);
      addCell(row.summary);
      addCell(row.cv_original_name || row.cv_storage_path || "None");

      const statusTd = document.createElement("td");
      const select = document.createElement("select");
      select.className = "form-control";
      select.style.padding = "0.3rem 0.5rem";
      APP_STATUSES.forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        opt.selected = row.status === st;
        select.appendChild(opt);
      });
      select.addEventListener("change", () => updateRecord("career_applications", row.id, { status: select.value }));
      statusTd.appendChild(select);
      tr.appendChild(statusTd);

      const actTd = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-outline-dark btn-sm";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteRecord("career_applications", row.id));
      actTd.appendChild(delBtn);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    });
  }

  async function updateRecord(table, id, patch) {
    const cfg = getCfg();
    const token = sessionStorage.getItem(SESSION_KEY);
    if (!cfg || !token) return;

    const res = await fetch(`${cfg.url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
        Prefer: "return=representation"
      },
      body: JSON.stringify(patch)
    });

    if (!res.ok) {
      showAlert("admin-alert", "danger", `Failed to update ${table} (HTTP ${res.status}).`);
      return;
    }
    showAlert("admin-alert", "success", "Record updated.");
    loadDashboard(token);
  }

  async function deleteRecord(table, id) {
    const cfg = getCfg();
    const token = sessionStorage.getItem(SESSION_KEY);
    if (!cfg || !token) return;
    if (!window.confirm("Delete this record permanently?")) return;

    const res = await fetch(`${cfg.url}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      showAlert("admin-alert", "danger", `Failed to delete record (HTTP ${res.status}).`);
      return;
    }
    showAlert("admin-alert", "success", "Record deleted.");
    loadDashboard(token);
  }

  async function loadDashboard(token) {
    const cfg = getCfg();
    if (!cfg) return;

    const headers = {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${token}`
    };

    try {
      const [qRes, eRes, aRes] = await Promise.all([
        fetch(`${cfg.url}/rest/v1/quotations?select=id,reference_code,full_name,email,service,location,status,internal_notes,created_at&order=created_at.desc&limit=100`, { headers }),
        fetch(`${cfg.url}/rest/v1/contact_enquiries?select=id,reference_code,full_name,email,message,created_at&order=created_at.desc&limit=100`, { headers }),
        fetch(`${cfg.url}/rest/v1/career_applications?select=id,reference_code,full_name,email,summary,cv_original_name,cv_storage_path,status,created_at&order=created_at.desc&limit=100`, { headers })
      ]);

      if (!qRes.ok || !eRes.ok) {
        sessionStorage.removeItem(SESSION_KEY);
        showAlert("admin-alert", "danger", "Access denied or session expired. Ensure your account has an admin/staff role in user_roles.");
        document.getElementById("login-view").hidden = false;
        document.getElementById("dashboard-view").hidden = true;
        return;
      }

      cachedQuotations = await qRes.json();
      const enquiries = await eRes.json();
      const applications = aRes.ok ? await aRes.json() : [];

      document.getElementById("kpi-quotations").textContent = String(cachedQuotations.length);
      document.getElementById("kpi-enquiries").textContent = String(enquiries.length);
      document.getElementById("kpi-new").textContent = String(
        cachedQuotations.filter((r) => r.status === "new").length
      );

      renderQuotations();
      renderEnquiries(enquiries);
      renderApplications(applications);

      document.getElementById("login-view").hidden = true;
      document.getElementById("dashboard-view").hidden = false;
    } catch (err) {
      console.error("Admin load error:", err);
      showAlert("admin-alert", "danger", "Network error loading records.");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const cfg = getCfg();
    const loginView = document.getElementById("login-view");
    const dashboardView = document.getElementById("dashboard-view");

    if (!cfg) {
      showAlert(
        "admin-alert",
        "warning",
        "Supabase is disabled in js/config.js. Enable it with your project URL and public anon key to activate live admin login."
      );
    }

    document.getElementById("status-filter")?.addEventListener("change", renderQuotations);
    document.getElementById("export-csv-btn")?.addEventListener("click", exportQuotationsCsv);

    const existingToken = sessionStorage.getItem(SESSION_KEY);
    if (cfg && existingToken) {
      loadDashboard(existingToken);
    }

    document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!cfg) return;

      const email = document.getElementById("admin-email").value.trim();
      const password = document.getElementById("admin-password").value;

      try {
        const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: cfg.anonKey
          },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok || !data.access_token) {
          showAlert("admin-alert", "danger", data.error_description || "Invalid credentials.");
          return;
        }
        sessionStorage.setItem(SESSION_KEY, data.access_token);
        document.getElementById("admin-alert").hidden = true;
        loadDashboard(data.access_token);
      } catch (err) {
        console.error("Admin login error:", err);
        showAlert("admin-alert", "danger", "Network error during sign-in.");
      }
    });

    document.getElementById("admin-logout-btn")?.addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      loginView.hidden = false;
      dashboardView.hidden = true;
    });
  });
})();