(function () {
  "use strict";
  var T = window.TS || {}, root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var CART_KEY = "ts_cart_v1";
  var cards = $$("#grid .card");
  var specsByLang = {};
  function money(n) { return "₾ " + (Math.round(n * 100) / 100).toString(); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---------- language preference + first-visit redirect (root page only) ---------- */
  $$(".lang-dd a, .menu-dd a[hreflang]").forEach(function (a) { a.addEventListener("click", function () { store("ts_lang", a.getAttribute("hreflang")); }); });
  if (root.getAttribute("data-root") === "1" && !/[?&]nolang/.test(location.search)) {
    var pref = store("ts_lang");
    if (!pref) { var nl = (navigator.language || "").toLowerCase(); pref = nl.indexOf("ru") === 0 ? "ru" : nl.indexOf("ka") === 0 ? "ka" : "en"; }
    var fromSite = document.referrer && document.referrer.indexOf(location.origin) === 0;
    if ((pref === "ru" || pref === "ka") && !fromSite) { store("ts_lang", pref); location.replace(pref + "/"); }
  }

  /* ---------- header: solid bar after scroll, dropdowns ---------- */
  var hdr = $(".site-header");
  function onScroll() { hdr.classList.toggle("scrolled", window.scrollY > 40); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  var dds = $$("details.dd");
  dds.forEach(function (d) { d.addEventListener("toggle", function () { if (d.open) dds.forEach(function (o) { if (o !== d) o.open = false; }); }); });
  document.addEventListener("click", function (e) { dds.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; }); });

  /* ---------- card data (stock / voltage / price) ---------- */
  function paint(c) {
    var stock = c.dataset.stock, volt = c.dataset.volt, price = c.dataset.price;
    var st = $(".tag-stock", c); if (st) { st.className = "tag tag-stock " + stock; st.textContent = stock === "in" ? T.stockIn : T.stockOrder; }
    var vt = $(".tag-volt", c);
    if (volt) { if (!vt) { vt = document.createElement("span"); vt.className = "tag tag-volt"; $(".card-img", c).appendChild(vt); } vt.textContent = volt; }
    else if (vt) vt.remove();
    var pr = $(".price", c); if (pr) pr.textContent = price !== "" ? money(+price) : "";
  }
  function loadData() {
    if (!T.dataUrl || !window.fetch) return;
    fetch(T.dataUrl, { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      var items = j.items || {};
      cards.forEach(function (c) {
        var d = items[c.dataset.id]; if (!d) return;
        if (d.stock) c.dataset.stock = d.stock;
        c.dataset.volt = d.volt || "";
        c.dataset.price = (d.price === null || d.price === undefined) ? "" : String(d.price);
        if (d.brands) c.dataset.brands = d.brands.join(",");
        if (d.specs && d.specs[T.lang]) specsByLang[c.dataset.id] = d.specs[T.lang];
        paint(c);
      });
      var anyPrice = cards.some(function (c) { return c.dataset.price !== ""; });
      var s = $("#sort"); if (s) s.hidden = !anyPrice;
      refresh(); renderCart();
    }).catch(function () {});
  }

  /* ---------- search / truck brand / category / voltage / sort ---------- */
  var st = { q: "", cat: "all", brand: "all", volt: false, sort: "default" };
  var expandedCatalog = false;
  var catalogPageSize = 16;
  var order = cards.slice();
  function refresh() {
    var shown = 0, matched = [], list = cards.slice();
    if (st.sort !== "default") {
      list.sort(function (a, b) {
        var pa = a.dataset.price === "" ? Infinity : +a.dataset.price, pb = b.dataset.price === "" ? Infinity : +b.dataset.price;
        return st.sort === "asc" ? pa - pb : (pb === Infinity ? -1 : pa === Infinity ? 1 : pb - pa);
      });
    } else list = order.slice();
    var grid = $("#grid"); list.forEach(function (c) { grid.appendChild(c); });
    var q = st.q.trim().toLowerCase();
    list.forEach(function (c) {
      var okC = st.cat === "all" || c.dataset.cat === st.cat;
      var br = (c.dataset.brands || "all").toLowerCase().split(",").map(function(x){return x.trim().replace(/[^a-z]/g, "");});
      var selectedBrand = st.brand.toLowerCase().replace(/[^a-z]/g, "");
      if (selectedBrand === "mercedesbenz") selectedBrand = "mercedes";
      var okB = st.brand === "all" || br.indexOf("all") > -1 || br.indexOf(selectedBrand) > -1;
      var okV = !st.volt || /(12|24)[ ]*(\/[ ]*(12|24))?[ ]*[vв]/i.test((c.dataset.volt || "").trim());
      var okQ = !q || (c.dataset.name + " " + c.dataset.code + " " + c.dataset.desc).toLowerCase().indexOf(q) > -1;
      var ok = okC && okB && okV && okQ; c.hidden = !ok; if (ok) matched.push(c);
    });
    matched.forEach(function (c, i) { c.hidden = !expandedCatalog && i >= catalogPageSize; if (!c.hidden) shown++; });
    var more = $("#catalog-show-all"); if (more) more.hidden = expandedCatalog || matched.length <= catalogPageSize;
    var e = $("#empty"); if (e) e.hidden = matched.length !== 0;
    var n = $("#brand-note"); if (n) n.textContent = st.brand === "all" ? "" : T.brandNote.replace("{b}", st.brand);
    $$("[data-g=cat]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === st.cat ? "true" : "false"); });
    $$("[data-g=brand]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === st.brand ? "true" : "false"); });
    $$("[data-g=volt]").forEach(function (b) { b.setAttribute("aria-pressed", st.volt ? "true" : "false"); });
  }
  function goCatalog() { var c = $("#catalog"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }
  $$("[data-g]").forEach(function (b) {
    b.addEventListener("click", function () {
      expandedCatalog = false;
      var g = b.dataset.g, v = b.dataset.v;
      if (g === "volt") st.volt = !st.volt; else if (g === "brand") st.brand = (st.brand === v && v !== "all") ? "all" : v; else st[g] = v;
      dds.forEach(function (d) { d.open = false; });
      refresh(); goCatalog();
    });
  });
  var qi = $("#q"); if (qi) qi.addEventListener("input", function () { expandedCatalog = false; st.q = qi.value; refresh(); });
  var so = $("#sort"); if (so) so.addEventListener("change", function () { st.sort = so.value; refresh(); });
  var showAllCatalog = $("#catalog-show-all");
  if (showAllCatalog) showAllCatalog.addEventListener("click", function () { expandedCatalog = true; refresh(); });


  /* ---------- featured product rail + extra product photos ---------- */
  var ft = $("#featured-track");
  var fp = $("#featured-prev"), fn = $("#featured-next");
  if (ft) {
    var originalFeatured = $$(".featured-item", ft);
    if (originalFeatured.length) {
      var featuredGroup = document.createElement("div");
      featuredGroup.className = "featured-group";
      originalFeatured.forEach(function (b) { featuredGroup.appendChild(b); });
      var featuredClone = featuredGroup.cloneNode(true);
      featuredClone.classList.add("featured-group-clone");
      featuredClone.setAttribute("aria-hidden", "true");
      $$(".featured-item", featuredClone).forEach(function (b) { b.tabIndex = -1; });
      ft.appendChild(featuredGroup);
      ft.appendChild(featuredClone);
    }
    if (fp) fp.addEventListener("click", function () {
      ft.style.animationDirection = "reverse";
      ft.style.animationPlayState = "running";
    });
    if (fn) fn.addEventListener("click", function () {
      ft.style.animationDirection = "normal";
      ft.style.animationPlayState = "running";
    });
    ft.addEventListener("click", function (e) {
      var b = e.target.closest("[data-featured]");
      if (!b || !ft.contains(b)) return;
      var c = cards.filter(function (x) { return x.dataset.id === b.dataset.featured; })[0];
      if (c) {
        st.cat = "all"; st.brand = "all"; st.volt = false; st.q = "";
        var search = $("#q"); if (search) search.value = "";
        refresh(); goCatalog();
        c.scrollIntoView({ behavior: "smooth", block: "center" });
        c.classList.add("feature-focus");
        setTimeout(function () { c.classList.remove("feature-focus"); }, 1400);
      }
    });
  }
  $$("#grid .card-thumb").forEach(function(b){
    b.addEventListener("click",function(e){
      e.preventDefault();e.stopPropagation();
      var c=b.closest(".card"), src=b.dataset.thumb, im=$(".card-img img",c), picture=$(".card-img picture",c);
      if(picture){var source=$("source",picture);if(source)source.remove();}
      if(im){im.src=src;c.dataset.img=src;}
      $$(".card-thumb",c).forEach(function(t){t.classList.toggle("selected",t===b);});
    });
  });

  /* ---------- cart ---------- */
  var cart = {};
  try { cart = JSON.parse(store(CART_KEY) || "{}") || {}; Object.keys(cart).forEach(function (id) { var q = Math.floor(Number(cart[id]) || 0); if (q > 0) cart[id] = q; else delete cart[id]; }); if (cart["47_marker_lights_model_02"]) { cart["37_marker_lights_dual_color"] = (cart["37_marker_lights_dual_color"] || 0) + cart["47_marker_lights_model_02"]; delete cart["47_marker_lights_model_02"]; store(CART_KEY, JSON.stringify(cart)); } } catch (e) { cart = {}; }
  function saveCart() { store(CART_KEY, JSON.stringify(cart)); renderCart(); }
  function cardById(id) { return cards.filter(function (c) { return c.dataset.id === id; })[0]; }
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("show"); }, 1600); }
  function addItem(id) { var current = Math.max(0, Math.floor(Number(cart[id]) || 0)); cart[id] = current + 1; saveCart(); toast(T.added); }
  function renderCart() {
    var ids = Object.keys(cart).filter(function (id) { return cart[id] > 0 && cardById(id); });
    var count = ids.reduce(function (s, id) { return s + cart[id]; }, 0);
    $$(".cart-count").forEach(function (b) { b.dataset.n = count; b.textContent = count; });
    var list = $("#cart-list"), foot = $("#cart-foot"); list.innerHTML = "";
    if (!ids.length) { list.innerHTML = '<p class="drawer-empty">' + T.cartEmpty + "</p>"; foot.hidden = true; return; }
    foot.hidden = false; var total = 0, allPriced = true, lines = [T.cartGreeting];
    ids.forEach(function (id) {
      var c = cardById(id), q = cart[id], p = c.dataset.price === "" ? null : +c.dataset.price;
      if (p === null) allPriced = false; else total += p * q;
      var el = document.createElement("div"); el.className = "ci";
      el.innerHTML = '<img alt="" src="' + c.dataset.img + '"><div><b></b><small></small></div><div class="qty"><button type="button" class="qty-minus" aria-label="−">−</button><span>' + q + '</span><button type="button" class="qty-plus" aria-label="+">+</button><button type="button" class="qty-remove" aria-label="Remove item" title="Remove">×</button></div>';
      $("b", el).textContent = c.dataset.name; $("small", el).textContent = c.dataset.code + (p !== null ? " · " + money(p * q) : "");
      var bs = $$("button", el);
      bs[0].onclick = function () { if (q <= 1) delete cart[id]; else cart[id] = q - 1; saveCart(); };
      bs[1].onclick = function () { cart[id] = q + 1; saveCart(); };
      bs[2].onclick = function () { delete cart[id]; saveCart(); };
      list.appendChild(el);
      lines.push("• " + c.dataset.name + " (" + c.dataset.code + ") × " + q + (p !== null ? " — " + money(p * q) : ""));
    });
    var tot = $("#cart-total"); tot.hidden = !allPriced; if (allPriced) { $("#cart-total b").textContent = money(total); lines.push(T.totalLine.replace("{t}", money(total))); }
    $("#cart-send").href = "https://wa.me/" + T.phone + "?text=" + encodeURIComponent(lines.join("\n"));
  }
  $$("#grid .card .add").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); addItem(a.closest(".card").dataset.id); });
  });
  var clr = $("#cart-clear"); if (clr) clr.onclick = function () { cart = {}; saveCart(); };

  /* ---------- overlays ---------- */
  var lastFocus = null, modal = $("#modal"), drawer = $("#drawer"), bg = $("#ov");
  function show(el, f) { lastFocus = document.activeElement; bg.classList.add("open"); el.classList.add("open"); document.body.style.overflow = "hidden"; var x = $(f, el); if (x) x.focus(); }
  function hide() { bg.classList.remove("open"); modal.classList.remove("open"); drawer.classList.remove("open"); document.body.style.overflow = ""; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  bg.addEventListener("click", hide);
  $$("[data-close]").forEach(function (b) { b.addEventListener("click", hide); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { hide(); dds.forEach(function (d) { d.open = false; }); } });
  $$(".cart-btn").forEach(function (b) { b.addEventListener("click", function () { renderCart(); show(drawer, ".x"); }); });
  var current = null;
  function openModal(c) {
    current = c; var im = $("#mimg"); im.src = c.dataset.img; im.alt = c.dataset.name;
    $("#mtitle").textContent = c.dataset.name; $("#msku").textContent = c.dataset.code; $("#mdesc").textContent = c.dataset.desc;
    var tg = $("#mtags"); tg.innerHTML = "";
    function pill(cls, t) { var s = document.createElement("span"); s.className = "pill " + cls; s.textContent = t; tg.appendChild(s); }
    pill(c.dataset.stock, c.dataset.stock === "in" ? T.stockIn : T.stockOrder);
    if (c.dataset.volt) pill("volt", c.dataset.volt);
    if (c.dataset.price !== "") pill("in", money(+c.dataset.price));
    var sp = $("#mspecs"); sp.innerHTML = ""; (specsByLang[c.dataset.id] || []).forEach(function (t) { var li = document.createElement("li"); li.textContent = t; sp.appendChild(li); });
    show(modal, ".x");
  }
  cards.forEach(function (c) { c.addEventListener("click", function (e) { if (e.target.closest(".add, a")) return; openModal(c); }); });
  $$("#grid .card .details").forEach(function (b) { b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); openModal(b.closest(".card")); }); });
  var madd = $("#madd"); if (madd) madd.onclick = function () { if (current) addItem(current.dataset.id); };

  /* ---------- reveal ---------- */
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }); }, { threshold: .08 });
    $$(".reveal").forEach(function (r) { io.observe(r); });
  } else $$(".reveal").forEach(function (r) { r.classList.add("in"); });

  renderCart(); loadData(); refresh();
})();
