(function () {
  let articles = [];

  function isAr() {
    return document.documentElement.lang === "ar";
  }

  function render() {
    const grid = document.getElementById("news-list-grid");
    const empty = document.getElementById("news-empty");
    if (!grid) return;

    const q = (document.getElementById("news-search")?.value || "").trim().toLowerCase();
    const cat = document.getElementById("news-category")?.value || "all";

    const filtered = articles.filter((a) => {
      const matchCat = cat === "all" || a.categoryKey === cat;
      const text = `${a.titleEn} ${a.titleAr} ${a.descEn} ${a.descAr} ${a.categoryEn} ${a.categoryAr}`.toLowerCase();
      return matchCat && (!q || text.includes(q));
    });

    grid.innerHTML = "";
    filtered.forEach((a) => {
      const card = document.createElement("article");
      card.className = "card news-card";

      const media = document.createElement("div");
      const isInfographic = a.imageFit === "contain";
      media.className = `news-card__media${isInfographic ? " news-card__media--infographic" : ""}`;
      const img = document.createElement("img");
      img.src = a.img;
      img.alt = isAr() ? a.titleAr : a.titleEn;
      img.loading = "lazy";
      img.className = isInfographic ? "news-card__image news-card__image--contain" : "news-card__image";
      media.appendChild(img);

      const body = document.createElement("div");
      body.className = "news-card__body";

      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = isAr() ? a.categoryAr : a.categoryEn;

      const date = document.createElement("small");
      date.style.color = "var(--color-text-muted)";
      date.style.display = "block";
      date.style.marginBottom = "0.35rem";
      date.textContent = a.date;

      const h3 = document.createElement("h3");
      h3.textContent = isAr() ? a.titleAr : a.titleEn;

      const p = document.createElement("p");
      p.textContent = isAr() ? a.descAr : a.descEn;

      body.append(badge, date, h3, p);
      card.append(media, body);
      grid.appendChild(card);
    });

    if (empty) empty.hidden = filtered.length > 0;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!document.getElementById("news-list-grid")) return;
    try {
      const prefix = window.location.pathname.replace(/\\/g, "/").includes("/services/") ? "../" : "";
      const res = await fetch(`${prefix}data/news.json`);
      articles = await res.json();
      render();
    } catch (err) {
      console.error("Failed to load news.json:", err);
    }

    document.getElementById("news-search")?.addEventListener("input", render);
    document.getElementById("news-category")?.addEventListener("change", render);
    window.addEventListener("fbc:langchange", render);
  });
})();