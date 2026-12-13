(function () {
  /* Match the shop header behavior on every platform page. */
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const dropdowns = Array.from(document.querySelectorAll("details.dd"));
    dropdowns.forEach((dropdown) => dropdown.addEventListener("toggle", () => {
      if (dropdown.open) dropdowns.forEach((other) => { if (other !== dropdown) other.open = false; });
    }));
    document.addEventListener("click", (event) => {
      dropdowns.forEach((dropdown) => { if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false; });
    });
  }
  const canonical = document.querySelector('link[rel="canonical"]');
  const pagePath = canonical ? new URL(canonical.href).pathname : "/truckstop/";
  const pathParts = pagePath.split("/").filter(Boolean);
  const basePath = "/" + (pathParts[0] || "truckstop");
  const language = pathParts.includes("ru") ? "ru" : pathParts.includes("ka") ? "ka" : "en";
  const feedUrl = (name) => location.origin + basePath + "/data/" + name + ".json";
  const safeExternalUrl = (value) => {
    try { const u = new URL(value); return u.protocol === "https:" ? u.href : ""; }
    catch { return ""; }
  };
  const translated = (item, field) =>
    item?.translations?.[language]?.[field] ||
    item?.translations?.en?.[field] ||
    item?.[field] || "";

  function makeCard(title, meta, description, imageUrl, imageSourceUrl, imageCredit, imageLicenseUrl, imageLicense) {
    const article = document.createElement("article");
    article.className = "listing-card";
    article.dataset.search = [title, meta, description].filter(Boolean).join(" ").toLowerCase();
    const image = safeExternalUrl(imageUrl);
    if (image) {
      const img = document.createElement("img");
      img.src = image; img.alt = title || "TRUCK STOP"; img.loading = "lazy";
      article.appendChild(img);
      const source = safeExternalUrl(imageSourceUrl);
      if (source && imageCredit) {
        const credit = document.createElement("a");
        credit.className = "image-credit"; credit.href = source; credit.target = "_blank";
        credit.rel = "noopener noreferrer"; credit.textContent = "Photo: " + imageCredit;
        article.appendChild(credit);
      }
      const license = safeExternalUrl(imageLicenseUrl);
      if (license && imageLicense) {
        const licenseLink = document.createElement("a");
        licenseLink.className = "image-credit";
        licenseLink.href = license;
        licenseLink.target = "_blank";
        licenseLink.rel = "noopener noreferrer";
        licenseLink.textContent = imageLicense;
        licenseLink.style.display = "block";
        article.appendChild(licenseLink);
      }
    }
    const heading = document.createElement("h3");
    heading.textContent = title || "TRUCK STOP";
    article.appendChild(heading);
    const metadata = document.createElement("p");
    metadata.className = "muted"; metadata.textContent = meta || "";
    article.appendChild(metadata);
    if (description) {
      const paragraph = document.createElement("p");
      paragraph.textContent = description;
      article.appendChild(paragraph);
    }
    return article;
  }

  function addAction(card, url, label) {
    const safeUrl = safeExternalUrl(url);
    if (!safeUrl) return;
    const link = document.createElement("a");
    link.className = "btn ghost"; link.href = safeUrl;
    link.target = "_blank"; link.rel = "noopener noreferrer";
    link.textContent = label;
    card.appendChild(link);
  }

  async function fetchFeed(name) {
    const response = await fetch(feedUrl(name), { cache: "no-store" });
    if (!response.ok) throw new Error("Feed unavailable: " + name);
    return response.json();
  }

  async function loadListings(name, selector, collection) {
    const target = document.querySelector(selector);
    if (!target) return;
    try {
      const data = await fetchFeed(name);
      const rows = (data[collection] || []).filter((item) =>
        item.status === "published" &&
        (!item.expires_at || new Date(item.expires_at).getTime() > Date.now())
      );
      if (!rows.length) return;
      target.replaceChildren();
      const empty = target.parentElement.querySelector(".empty");
      if (empty) empty.hidden = true;

      rows.forEach((item) => {
        const title = translated(item, "title") ||
          [item.make_name, item.model_name].filter(Boolean).join(" ");
        const salary = item.salary_min || item.salary_max
          ? [item.salary_min, item.salary_max].filter(Boolean).join("–") +
            " " + (item.salary_currency || "") + "/" + (item.pay_period || "month")
          : "Salary on request";
        const meta = collection === "listings"
          ? [item.year, item.city, item.price_amount ? item.price_amount + " " + item.price_currency : null].filter(Boolean).join(" · ")
          : [item.country, item.city, salary].filter(Boolean).join(" · ");
        const card = makeCard(title, meta, translated(item, "description"), item.image_urls?.[0]);
        if (collection === "listings") {
          card.dataset.vehicleType = item.vehicle_type || "";
          card.dataset.make = item.make_name || "";
          card.dataset.city = item.city || "";
          addAction(card, "https://wa.me/995511493394?text=" + encodeURIComponent("Hello TRUCK STOP, I am interested in " + title), "Contact TRUCK STOP");
        } else {
          card.dataset.country = item.country || "";
          addAction(card, item.source_url, "View vacancy");
        }
        target.appendChild(card);
      });

      if (collection === "jobs") {
        const search = document.querySelector("[data-job-search]");
        const country = document.querySelector("[data-job-country]");
        const filter = () => target.querySelectorAll(".listing-card").forEach((card) => {
          const matchesText = !search || card.dataset.search.includes(search.value.toLowerCase());
          const matchesCountry = !country || !country.value || card.dataset.country === country.value;
          card.hidden = !(matchesText && matchesCountry);
        });
        search?.addEventListener("input", filter);
        country?.addEventListener("change", filter);
      }

      if (collection === "listings") {
        const type = document.querySelector("[data-filter-type]");
        const make = document.querySelector("[data-filter-make]");
        const city = document.querySelector("[data-filter-city]");
        const filter = () => target.querySelectorAll(".listing-card").forEach((card) => {
          card.hidden = !!(
            (type?.value && card.dataset.vehicleType !== type.value) ||
            (make?.value && card.dataset.make !== make.value) ||
            (city?.value && card.dataset.city !== city.value)
          );
        });
        [type, make, city].forEach((control) => control?.addEventListener("change", filter));
      }
    } catch (error) {
      console.warn("TRUCK STOP public content feed unavailable.", error);
    }
  }

  async function loadModels() {
    const target = document.querySelector("[data-vehicle-models]");
    if (!target) return;
    try {
      const data = await fetchFeed("vehicles");
      (data.models || []).filter((item) => item.is_published).forEach((item) => {
        const make = item.vehicle_makes?.name || item.make_name || "";
        const title = [make, translated(item, "name") || item.name].filter(Boolean).join(" ");
        const years = [item.model_year_from, item.model_year_to].filter(Boolean).join("–");
        const specs = Object.entries(item.specs || {}).slice(0, 4)
          .map(([key, value]) => key + ": " + String(value)).join(" · ");
        const typeLabel = item.vehicle_type === "trailer" ? (language === "ru" ? "Прицеп / полуприцеп" : language === "ka" ? "მისაბმელი" : "Trailer") : (language === "ru" ? "Грузовик" : language === "ka" ? "სატვირთო" : "Truck");
        const meta = [typeLabel, years, item.generation, specs].filter(Boolean).join(" · ");
        const card = makeCard(title, meta, translated(item, "description"), item.image_urls?.[0], item.image_source_url, item.image_credit, item.image_license_url, item.image_license);
        card.dataset.vehicleType = item.vehicle_type || "truck";
        card.dataset.make = make;
        if (item.source_url) {
          const label = language === "ru" ? "Информация производителя" : language === "ka" ? "მწარმოებლის ინფორმაცია" : "Manufacturer information";
          addAction(card, item.source_url, label);
        }
        target.appendChild(card);
      });
      const type = document.querySelector("[data-model-type]");
      const makeButtons = Array.from(document.querySelectorAll("[data-make-filter]"));
      let selectedMake = "";
      const filter = () => {
        target.querySelectorAll(".listing-card").forEach((card) => {
          card.hidden = !!(
            (type?.value && card.dataset.vehicleType !== type.value) ||
            (selectedMake && card.dataset.make !== selectedMake)
          );
        });
        makeButtons.forEach((button) => {
          const active = (button.dataset.makeFilter || "") === selectedMake;
          button.classList.toggle("is-active", active);
          button.setAttribute("aria-pressed", active ? "true" : "false");
        });
      };
      makeButtons.forEach((button) => button.addEventListener("click", () => {
        selectedMake = button.dataset.makeFilter || "";
        filter();
      }));
      type?.addEventListener("change", filter);
      filter();
    } catch (error) {
      console.warn("Vehicle model catalogue unavailable.", error);
    }
  }

  function localizedCategory(category) {
    const labels = {
      "Loading & pallets": { en: "Loading & pallets", ru: "Загрузка и палеты", ka: "დატვირთვა და პალეტები" },
      "Documents & CMR": { en: "Documents & CMR", ru: "Документы и CMR", ka: "დოკუმენტები და CMR" },
      "Navigation": { en: "Navigation", ru: "Навигация", ka: "ნავიგაცია" },
      "Good to Know": { en: "Good to Know", ru: "Полезно знать", ka: "სასარგებლო ინფორმაცია" }
    };
    return labels[category]?.[language] || category || "";
  }

  async function loadArticles() {
    const target = document.querySelector("[data-hub-articles]");
    if (!target) return;
    try {
      const data = await fetchFeed("hub");
      (data.articles || []).filter((item) => item.status === "published").forEach((item) => {
        const title = translated(item, "title") || item.title;
        const card = makeCard(title, localizedCategory(item.category), translated(item, "excerpt") || item.excerpt, item.cover_image_url);
        const illustration = safeExternalUrl(item.illustration_url ? new URL(item.illustration_url, location.origin).href : "");
        if (illustration) {
          const figure = document.createElement("figure");
          figure.className = "guide-illustration";
          figure.style.margin = "16px 0";
          const img = document.createElement("img");
          img.src = illustration;
          img.alt = item.illustration_alt?.[language] || translated(item, "title") || title;
          img.loading = "lazy";
          img.style.width = "100%";
          img.style.height = "auto";
          img.style.display = "block";
          img.style.borderRadius = "12px";
          figure.appendChild(img);
          card.appendChild(figure);
        }
        const body = translated(item, "body") || item.body;
        if (body) {
          const details = document.createElement("details");
          const summary = document.createElement("summary");
          summary.textContent = language === "ru" ? "Читать материал" : language === "ka" ? "მასალის წაკითხვა" : "Read guide";
          const content = document.createElement("p");
          content.textContent = body;
          content.style.whiteSpace = "pre-line";
          details.append(summary, content);
          card.appendChild(details);
        }
        (item.source_urls || []).forEach((source, index) => {
          const label = item.source_labels?.[language]?.[index] || (language === "ru" ? "Источник " : language === "ka" ? "წყარო " : "Source ") + (index + 1);
          addAction(card, source, label);
        });
        target.appendChild(card);
      });
    } catch (error) {
      console.warn("Hub articles unavailable.", error);
    }
  }

  loadModels();
  loadArticles();
  loadListings("vehicles", "[data-vehicle-listings]", "listings");
  loadListings("jobs", "[data-job-listings]", "jobs");
})();