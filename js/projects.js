/**
 * Projects Portfolio Engine (Search, Filters, Pagination, Accessible Lightbox)
 * Uses safe DOM creation rather than raw HTML interpolation for user input.
 */
(function () {
  const PAGE_SIZE = 4;
  let allProjects = [];
  let filteredProjects = [];
  let visibleCount = PAGE_SIZE;
  let modalTrigger = null;

  function currentLang() {
    return document.documentElement.lang === "ar" ? "ar" : "en";
  }

  function setProjectImage(img, src) {
    img.onerror = () => {
      img.onerror = null;
      img.src = "assets/images/banner.png";
    };
    img.src = src;
  }

  function renderProjectGallery(project, title) {
    const gallery = Array.isArray(project.gallery) && project.gallery.length
      ? project.gallery
      : [project.coverImage];
    const mainImage = document.getElementById("modal-image");
    const thumbnails = document.getElementById("modal-thumbnails");

    mainImage.alt = title;
    setProjectImage(mainImage, gallery[0]);
    thumbnails.replaceChildren();
    thumbnails.hidden = gallery.length < 2;

    gallery.forEach((src, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "project-modal__thumbnail";
      button.setAttribute("aria-label", `View project image ${index + 1}`);
      button.setAttribute("aria-pressed", index === 0 ? "true" : "false");

      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      setProjectImage(image, src);
      button.appendChild(image);

      button.addEventListener("click", () => {
        mainImage.alt = `${title} - image ${index + 1}`;
        setProjectImage(mainImage, src);
        thumbnails.querySelectorAll("button").forEach((thumbnail) => {
          thumbnail.setAttribute("aria-pressed", thumbnail === button ? "true" : "false");
        });
      });

      thumbnails.appendChild(button);
    });
  }

  function createProjectCard(project) {
    const lang = currentLang();
    const isAr = lang === "ar";

    const article = document.createElement("article");
    article.className = "card project-card";

    const media = document.createElement("div");
    media.className = "project-card__media";
    const img = document.createElement("img");
    img.alt = isAr ? project.titleAr : project.titleEn;
    img.loading = "lazy";
    setProjectImage(img, project.coverImage);
    media.appendChild(img);

    const body = document.createElement("div");
    body.className = "project-card__body";

    const badgeRow = document.createElement("div");
    const badge = document.createElement("span");
    badge.className = "badge";
    const cat = isAr ? project.categoryAr : project.categoryEn;
    const status = isAr ? project.statusAr : project.statusEn;
    const demoLabel = isAr ? "تجريبي" : "Demo";
    badge.textContent = `${cat} · ${status} · ${demoLabel}`;
    badgeRow.appendChild(badge);

    const h3 = document.createElement("h3");
    h3.className = "project-card__title";
    h3.textContent = isAr ? project.titleAr : project.titleEn;

    const loc = document.createElement("p");
    loc.className = "project-card__location";
    loc.textContent = isAr ? project.locationAr : project.locationEn;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-outline-dark btn-sm project-card__button";
    btn.textContent = isAr ? "عرض التفاصيل" : "View Details";
    btn.addEventListener("click", () => openModal(project));

    body.append(badgeRow, h3, loc, btn);
    article.append(media, body);
    return article;
  }

  function renderGrid() {
    const grid = document.getElementById("portfolio-grid");
    const emptyMsg = document.getElementById("portfolio-empty");
    const loadMoreBtn = document.getElementById("load-more-btn");
    if (!grid) return;

    grid.innerHTML = "";
    const slice = filteredProjects.slice(0, visibleCount);
    slice.forEach((p) => grid.appendChild(createProjectCard(p)));

    if (emptyMsg) {
      emptyMsg.hidden = filteredProjects.length > 0;
    }
    if (loadMoreBtn) {
      loadMoreBtn.hidden = visibleCount >= filteredProjects.length;
    }
  }

  function applyFilters() {
    const searchInput = document.getElementById("project-search");
    const categorySelect = document.getElementById("filter-category");
    const statusSelect = document.getElementById("filter-status");
    const locationSelect = document.getElementById("filter-location");

    const q = (searchInput?.value || "").trim().toLowerCase();
    const cat = categorySelect?.value || "all";
    const status = statusSelect?.value || "all";
    const loc = locationSelect?.value || "all";

    filteredProjects = allProjects.filter((p) => {
      const matchesCat = cat === "all" || p.categoryKey === cat;
      const matchesStatus = status === "all" || p.statusKey === status;
      const matchesLoc =
        loc === "all" ||
        p.locationEn.toLowerCase().includes(loc.toLowerCase()) ||
        p.locationAr.includes(loc);

      const haystack = `${p.titleEn} ${p.titleAr} ${p.categoryEn} ${p.categoryAr} ${p.locationEn} ${p.locationAr} ${p.descriptionEn} ${p.descriptionAr}`.toLowerCase();
      const matchesQuery = !q || haystack.includes(q);
      return matchesCat && matchesStatus && matchesLoc && matchesQuery;
    });

    visibleCount = PAGE_SIZE;
    renderGrid();
  }

  function openModal(project) {
    const modal = document.getElementById("project-modal");
    if (!modal) return;
    const isAr = currentLang() === "ar";
    modalTrigger = document.activeElement;

    document.getElementById("modal-title").textContent = isAr ? project.titleAr : project.titleEn;
    document.getElementById("modal-meta").textContent =
      `${isAr ? project.categoryAr : project.categoryEn} · ${isAr ? project.statusAr : project.statusEn} · ${isAr ? project.locationAr : project.locationEn}`;
    document.getElementById("modal-desc").textContent = isAr ? project.descriptionAr : project.descriptionEn;
    document.getElementById("modal-area").textContent = project.builtUpArea;
    document.getElementById("modal-duration").textContent = project.duration;
    document.getElementById("modal-client").textContent = project.client;

    renderProjectGallery(project, isAr ? project.titleAr : project.titleEn);

    const scopeList = document.getElementById("modal-scope");
    scopeList.innerHTML = "";
    const scopes = isAr ? project.scopeAr : project.scopeEn;
    (scopes || []).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      scopeList.appendChild(li);
    });

    modal.hidden = false;
    modal.querySelector(".modal-card").scrollTop = 0;
    document.body.classList.add("modal-open");
    document.getElementById("modal-close")?.focus();
  }

  function closeModal() {
    const modal = document.getElementById("project-modal");
    if (modal && !modal.hidden) {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      modalTrigger?.focus();
      modalTrigger = null;
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const grid = document.getElementById("portfolio-grid");
    if (!grid) return;

    try {
      const res = await fetch("data/projects.json");
      allProjects = await res.json();
      filteredProjects = [...allProjects];
      renderGrid();
    } catch (err) {
      console.error("Failed to load projects.json:", err);
    }

    ["project-search", "filter-category", "filter-status", "filter-location"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", applyFilters);
      document.getElementById(id)?.addEventListener("change", applyFilters);
    });

    document.getElementById("load-more-btn")?.addEventListener("click", () => {
      visibleCount += PAGE_SIZE;
      renderGrid();
    });

    document.getElementById("modal-close")?.addEventListener("click", closeModal);
    document.getElementById("project-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "project-modal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  });
})();