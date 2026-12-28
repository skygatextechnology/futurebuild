(function () {
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_BOQ_EXT = [".pdf", ".dwg", ".dxf", ".xlsx", ".xls", ".jpg", ".jpeg", ".png", ".webp"];
  const ALLOWED_CV_EXT = [".pdf", ".doc", ".docx"];

  function setAlert(el, type, message) {
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.hidden = false;
  }

  function validateFile(input, allowedExt) {
    if (!input || !input.files || input.files.length === 0) return { ok: true };
    const file = input.files[0];
    const lower = file.name.toLowerCase();
    if (!allowedExt.some((ext) => lower.endsWith(ext))) {
      return { ok: false, msg: `Unsupported file type. Allowed: ${allowedExt.join(", ")}.` };
    }
    if (file.size > MAX_FILE_BYTES) {
      return { ok: false, msg: "File exceeds the 5 MB limit." };
    }
    return { ok: true };
  }

  function registrationComplete(form) {
    const reqIds = ["fullName", "mobile", "email", "country", "location"];
    const fieldsValid = reqIds.every((id) => {
      const el = form.querySelector(`#${id}`);
      return el && el.checkValidity() && el.value.trim() !== "";
    });
    const confirmed = Boolean(form.querySelector("#regConfirm")?.checked);
    return fieldsValid && confirmed;
  }

  async function postQuotationViaFunction(fnUrl, anonKey, payload) {
    const headers = { "Content-Type": "application/json" };
    if (anonKey) {
      headers.apikey = anonKey;
      headers.Authorization = `Bearer ${anonKey}`;
    }
    const res = await fetch(fnUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: body.error || `HTTP ${res.status}` };
    }
    return { ok: true, ref: body.quotation?.reference_code || payload.reference_code };
  }

  document.addEventListener("DOMContentLoaded", () => {
    const quoteForm = document.getElementById("quotation-form");
    if (quoteForm) {
      const alertBox = document.getElementById("quote-alert");
      const scopeStep = document.getElementById("quote-scope-step");
      const continueBtn = document.getElementById("continue-quote-btn");
      const submitBtn = document.getElementById("quote-submit");

      const syncGate = () => {
        const ready = registrationComplete(quoteForm);
        if (scopeStep) scopeStep.disabled = !ready;
        return ready;
      };

      ["fullName", "mobile", "email", "country", "location", "regConfirm"].forEach((id) => {
        quoteForm.querySelector(`#${id}`)?.addEventListener("input", syncGate);
        quoteForm.querySelector(`#${id}`)?.addEventListener("change", syncGate);
      });

      continueBtn?.addEventListener("click", () => {
        if (!syncGate()) {
          ["fullName", "mobile", "email", "country", "location", "regConfirm"].forEach((id) => {
            quoteForm.querySelector(`#${id}`)?.reportValidity();
          });
          setAlert(alertBox, "warning", "Complete all registration fields and confirm the notice to unlock the quote form.");
          return;
        }
        setAlert(alertBox, "success", "Registration details verified for this request. Complete your project scope below.");
        document.getElementById("service")?.focus();
      });

      let submittedFingerprint = "";
      let isSubmitting = false;

      quoteForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const honey = quoteForm.querySelector('input[name="website_hp"]');
        if (honey && honey.value.trim() !== "") return;

        if (!syncGate()) {
          setAlert(alertBox, "danger", "Registration is required before requesting a quote.");
          return;
        }

        if (!quoteForm.checkValidity()) {
          quoteForm.reportValidity();
          setAlert(alertBox, "danger", "Please complete all required registration and project fields.");
          return;
        }

        const fileInput = document.getElementById("boq-upload");
        const fileCheck = validateFile(fileInput, ALLOWED_BOQ_EXT);
        if (!fileCheck.ok) {
          setAlert(alertBox, "danger", fileCheck.msg);
          return;
        }

        const data = new FormData(quoteForm);
        const fingerprint = `${data.get("fullName")}|${data.get("email")}|${data.get("service")}|${data.get("area")}`;
        if (fingerprint === submittedFingerprint) {
          setAlert(alertBox, "warning", "This quotation request was already recorded in this session.");
          return;
        }

        if (isSubmitting) return;
        isSubmitting = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Submitting...";
        }

        const refCode = `RFQ-${Date.now().toString().slice(-6)}`;
        const payload = {
          reference_code: refCode,
          full_name: String(data.get("fullName") || "").trim(),
          company_name: String(data.get("companyName") || "").trim() || null,
          mobile: String(data.get("mobile") || "").trim(),
          email: String(data.get("email") || "").trim(),
          country: String(data.get("country") || "").trim(),
          location: String(data.get("location") || "").trim(),
          service: String(data.get("service") || "").trim(),
          category: String(data.get("category") || "").trim(),
          area: String(data.get("area") || "").trim() || null,
          budget: String(data.get("budget") || "").trim() || null,
          start_date: String(data.get("startDate") || "").trim() || null,
          contact_method: String(data.get("contactMethod") || "").trim() || null,
          description: String(data.get("description") || "").trim()
        };

        try {
          const supaCfg = window.SITE_CONFIG?.supabase;
          if (supaCfg?.enabled && supaCfg.quotationFunctionUrl) {
            const fnResult = await postQuotationViaFunction(supaCfg.quotationFunctionUrl, supaCfg.anonKey, payload);
            if (!fnResult.ok) {
              setAlert(alertBox, "danger", `Submission failed (${fnResult.error}).`);
              return;
            }
            submittedFingerprint = fingerprint;
            setAlert(alertBox, "success", `Registration & quotation recorded. Reference: ${fnResult.ref}.`);
            quoteForm.reset();
            syncGate();
          } else if (window.FBC_BACKEND?.isEnabled()) {
            const result = await window.FBC_BACKEND.submitQuotation(payload);
            if (!result.ok) {
              setAlert(alertBox, "danger", `Submission failed (${result.error}). Verify Supabase RLS policies.`);
              return;
            }
            submittedFingerprint = fingerprint;
            setAlert(alertBox, "success", `Registration & quotation recorded. Reference: ${refCode}.`);
            quoteForm.reset();
            syncGate();
          } else {
            submittedFingerprint = fingerprint;
            setAlert(
              alertBox,
              "success",
              `Demonstration registration & quotation recorded locally. Reference: DEMO-${refCode}.`
            );
          }
        } catch (err) {
          console.error("Quotation submit error:", err);
          setAlert(alertBox, "danger", "Network error while submitting quotation.");
        } finally {
          isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Submit Quotation Request";
          }
        }
      });
    }

    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
      let lastContactFingerprint = "";
      contactForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const alertBox = document.getElementById("contact-alert");
        const honey = contactForm.querySelector('input[name="company_hp"]');
        if (honey && honey.value.trim() !== "") return;

        if (!contactForm.checkValidity()) {
          contactForm.reportValidity();
          setAlert(alertBox, "danger", "Please fill out all required fields.");
          return;
        }

        const nameVal = (document.getElementById("cName")?.value || "").trim();
        const emailVal = (document.getElementById("cEmail")?.value || "").trim();
        const msgVal = (document.getElementById("cMessage")?.value || "").trim();
        const cvInput = document.getElementById("cvUpload");

        const cvCheck = validateFile(cvInput, ALLOWED_CV_EXT);
        if (!cvCheck.ok) {
          setAlert(alertBox, "danger", cvCheck.msg);
          return;
        }

        const fp = `${nameVal}|${emailVal}|${msgVal}`;
        if (fp === lastContactFingerprint) {
          setAlert(alertBox, "warning", "This submission was already recorded in this session.");
          return;
        }

        const refCode = `MSG-${Date.now().toString().slice(-6)}`;
        const supaCfg = window.SITE_CONFIG?.supabase;

        if (supaCfg?.enabled && cvInput && supaCfg.careerFunctionUrl) {
          try {
            const fd = new FormData();
            fd.append("full_name", nameVal);
            fd.append("email", emailVal);
            fd.append("summary", msgVal);
            if (cvInput.files?.[0]) fd.append("cv", cvInput.files[0]);

            const headers = {};
            if (supaCfg.anonKey) {
              headers.apikey = supaCfg.anonKey;
              headers.Authorization = `Bearer ${supaCfg.anonKey}`;
            }
            const res = await fetch(supaCfg.careerFunctionUrl, { method: "POST", headers, body: fd });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) {
              setAlert(alertBox, "danger", `Application failed (${body.error || `HTTP ${res.status}`}).`);
              return;
            }
            lastContactFingerprint = fp;
            setAlert(alertBox, "success", `Application submitted. Reference: ${body.application?.reference_code || refCode}.`);
            contactForm.reset();
            return;
          } catch (err) {
            console.error("Career submit error:", err);
            setAlert(alertBox, "danger", "Network error submitting application.");
            return;
          }
        }

        if (supaCfg?.enabled && supaCfg.url && supaCfg.anonKey) {
          try {
            const res = await fetch(`${supaCfg.url.replace(/\/$/, "")}/rest/v1/contact_enquiries`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                apikey: supaCfg.anonKey,
                Authorization: `Bearer ${supaCfg.anonKey}`,
                Prefer: "return=minimal"
              },
              body: JSON.stringify({
                reference_code: refCode,
                full_name: nameVal,
                email: emailVal,
                message: msgVal
              })
            });
            if (!res.ok) {
              setAlert(alertBox, "danger", `Enquiry failed (HTTP ${res.status}). Check anon INSERT RLS policy.`);
              return;
            }
            lastContactFingerprint = fp;
            setAlert(alertBox, "success", `Enquiry recorded. Reference: ${refCode}.`);
            contactForm.reset();
            return;
          } catch (err) {
            console.error("Enquiry submit error:", err);
            setAlert(alertBox, "danger", "Network error submitting enquiry.");
            return;
          }
        }

        lastContactFingerprint = fp;
        setAlert(alertBox, "success", `Demonstration submission validated locally. Reference: DEMO-${refCode}.`);
        contactForm.reset();
      });
    }
  });
})();