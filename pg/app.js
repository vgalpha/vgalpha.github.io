(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "pgcompare.shortlist", THEME = "pgcompare.theme";
  var pgs = [], view = "cards", shortOnly = false;
  var form = $("filters"), q = $("q"), sort = $("sort");

  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: keep in memory */ } }
  var stars = new Set();
  try { stars = new Set(JSON.parse(load(KEY)) || []); } catch (e) { stars = new Set(); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function link(href, text, cls, label) {
    var a = el("a", cls, text);
    a.href = href;
    if (!/^tel:/.test(href)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    if (label) a.setAttribute("aria-label", label);
    return a;
  }
  var tel = function (p) { return "tel:+91" + p.replace(/\D/g, "").replace(/^0/, ""); };
  var inr = function (n) { return "₹" + n.toLocaleString("en-IN"); };

  function rentText(p) {
    if (p.rentMin == null) return "Unknown";
    if (p.rentMax == null) return "From " + inr(p.rentMin);
    return p.rentMin === p.rentMax ? inr(p.rentMin) : inr(p.rentMin) + "-" + p.rentMax.toLocaleString("en-IN");
  }
  function webLink(p, cls) {
    if (!p.websiteUrl) return null;
    var own = p.websiteType === "own";
    return link(p.websiteUrl, own ? "Website" : "Listing", cls, (own ? "Website of " : "Listing page for ") + p.name);
  }

  var LABEL = {
    single: { yes: ["Yes", "good"], listed: ["Listed", "mid"], weak: ["Weak evidence", "mid"], unknown: ["Unknown", ""] },
    wash: { yes: ["Yes", "good"], partial: ["Partial", "mid"], no: ["No", "bad"], unknown: ["Unknown", ""] },
    noise: { quieter: ["Quieter", "good"], moderate: ["Moderate", "mid"], noisy: ["Noisy", "bad"], unknown: ["Unknown", ""] },
    gym: { yes: ["Yes", "good"], nearby: ["Nearby", "mid"], no: ["No", "bad"], unknown: ["Unknown", ""] }
  };
  function tag(kind, value, prefix) {
    var l = LABEL[kind][value];
    return el("span", "tag " + l[1], (prefix ? prefix + ": " : "") + l[0]);
  }

  function paintStar(b, on) {
    b.textContent = on ? "★" : "☆";
    b.setAttribute("aria-pressed", String(on));
  }
  function starButton(p) {
    var b = el("button", "star");
    b.type = "button";
    b.dataset.id = p.placeId;
    b.setAttribute("aria-label", "Shortlist " + p.name);
    paintStar(b, stars.has(p.placeId));
    return b;
  }

  function card(p) {
    var li = el("li", "card" + (stars.has(p.placeId) ? " starred" : ""));
    var rank = add(el("span", "rank"), el("span", "vh", "Best fit rank "), document.createTextNode(p.rank));
    var meta = el("p", "meta", "★ " + p.rating.toFixed(1) + " (" + p.reviews + " reviews)" + (p.withinThreeKm ? "" : " · Over 3 km"));
    add(li, add(el("div", "head"), rank, add(el("div", "title"), el("h2", null, p.name), meta), starButton(p)));

    var facts = el("dl", "facts");
    [["Walk", p.walkMinutes == null ? "Unknown" : p.walkMinutes + " min"], ["Distance", p.walkKm + " km"], ["Rent / month", rentText(p)]].forEach(function (f) {
      add(facts, add(el("div"), el("dt", null, f[0]), el("dd", null, f[1])));
    });
    add(li, facts);

    var tags = el("ul", "tags");
    [tag("single", p.singleRoom.status, "Single"), tag("wash", p.washroom.status, "Washroom"),
     tag("noise", p.noise, "Noise"), tag("gym", p.gym, "Gym")].forEach(function (t) { add(tags, add(el("li"), t)); });
    add(li, tags);

    var more = add(el("details", "more"), el("summary", null, p.cautions.length ? "Details and " + p.cautions.length + " to ask about" : "Details"));
    var single = [p.singleRoom.source ? "Source: " + p.singleRoom.source + "." : "", p.singleRoom.note || ""].join(" ").trim();
    [["Single room", single || "No source found"],
     ["Washroom", p.washroom.note || "No source found"],
     ["Noise (map estimate, low confidence)", p.noiseNote || "Not checked"],
     ["Gym", p.gymNote || "No source found"],
     ["Rent", p.rentNote || "Ask the PG"],
     ["Walk", p.walkNote]].forEach(function (r) {
      if (r[1]) add(more, el("h3", null, r[0]), el("p", null, r[1]));
    });
    add(more, el("h3", null, "Ask about"));
    if (p.cautions.length) {
      var ul = el("ul");
      p.cautions.forEach(function (c) { add(ul, el("li", null, c)); });
      add(more, ul);
    } else {
      add(more, el("p", null, (p.reviewsChecked ? "" : "Reviews not checked yet. ") + "Use the checklist at the top of the page."));
    }
    add(li, more);

    var acts = el("div", "acts");
    p.phones.forEach(function (n) { add(acts, link(tel(n), "Call " + n, "btn primary", "Call " + p.name + " on " + n)); });
    if (!p.phones.length) add(acts, el("span", "meta", "No phone number found"));
    add(acts, link(p.mapUrl, "Map", "btn", "Map of " + p.name), webLink(p, "btn"));
    return add(li, acts);
  }

  function row(p) {
    var tr = el("tr");
    var name = el("th", null, p.rank + ". " + p.name);
    name.scope = "row";
    var contact = el("td");
    p.phones.forEach(function (n) { add(contact, link(tel(n), n, null, "Call " + p.name + " on " + n)); });
    add(contact, link(p.mapUrl, "Map", null, "Map of " + p.name), webLink(p));
    function cell(x) { return typeof x === "string" ? el("td", null, x) : add(el("td"), x); }
    return add(tr, cell(starButton(p)), name,
      cell(add(el("span", "nw"), el("span", null, p.walkMinutes == null ? "" : p.walkMinutes + " min · "), el("span", null, p.walkKm + " km"))),
      cell(rentText(p)), cell(p.rating.toFixed(1) + " (" + p.reviews + ")"),
      cell(tag("single", p.singleRoom.status)), cell(tag("wash", p.washroom.status)),
      cell(tag("noise", p.noise)), cell(tag("gym", p.gym)), contact);
  }

  var NAMES = ["single", "wash", "gym", "noise", "walk", "rent", "rating"];
  var TEST = {
    single: function (p, v) { var s = p.singleRoom.status; return v === "maybe" ? s === "listed" || s === "weak" : s === v; },
    wash: function (p, v) { var s = p.washroom.status; return v === "nou" ? s === "no" || s === "unknown" : s === v; },
    gym: function (p, v) { return v === "nou" ? p.gym === "no" || p.gym === "unknown" : p.gym === v; },
    noise: function (p, v) { return p.noise === v; },
    walk: function (p, v, s) { return p.walkMinutes == null ? s.unkwalk : p.walkMinutes <= +v; },
    rent: function (p, v, s) { return p.rentMin == null ? s.unkrent : p.rentMin <= +v; },
    rating: function (p, v) { return p.rating >= +v; }
  };
  function state() {
    var f = form.elements, s = { unkwalk: f.unkwalk.checked, unkrent: f.unkrent.checked };
    NAMES.forEach(function (n) { s[n] = f[n].value; });
    return s;
  }
  function matches(p, s) {
    var term = q.value.trim().toLowerCase();
    if (shortOnly && !stars.has(p.placeId)) return false;
    if (term && p.name.toLowerCase().indexOf(term) < 0) return false;
    return NAMES.every(function (n) { return !s[n] || TEST[n](p, s[n], s); });
  }

  var rentKey = function (p) { return p.rentMin == null ? 1e9 : p.rentMin; };
  var SORT = {
    rank: function (a, b) { return a.rank - b.rank; },
    walk: function (a, b) { return a.walkKm - b.walkKm || a.rank - b.rank; },
    rating: function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; },
    rent: function (a, b) { return rentKey(a) - rentKey(b) || a.rank - b.rank; }
  };

  function optionText(input) { return input.nextElementSibling.firstChild.textContent.trim(); }
  function renderCounts(s) {
    form.querySelectorAll('input[type="radio"]').forEach(function (input) {
      var t = Object.assign({}, s);
      t[input.name] = input.value;
      var n = pgs.filter(function (p) { return matches(p, t); }).length;
      input.nextElementSibling.lastElementChild.textContent = n;
      input.parentNode.classList.toggle("zero", !n);
    });
  }
  function renderChips() {
    var box = $("chips");
    box.textContent = "";
    NAMES.forEach(function (n) {
      var input = form.querySelector('input[name="' + n + '"]:checked');
      if (!input || !input.value) return;
      var text = input.closest("fieldset").firstElementChild.textContent + ": " + optionText(input);
      var b = el("button", "chip", text + " ✕");
      b.type = "button";
      b.dataset.name = n;
      b.setAttribute("aria-label", "Remove filter: " + text);
      add(box, add(el("li"), b));
    });
    box.hidden = !box.children.length;
  }

  function render() {
    if (!pgs.length) return;
    var s = state();
    var list = pgs.filter(function (p) { return matches(p, s); }).sort(SORT[sort.value]);
    var cards = $("cards"), rows = $("rows");
    cards.textContent = "";
    rows.textContent = "";
    list.forEach(function (p) { if (view === "cards") add(cards, card(p)); else add(rows, row(p)); });
    cards.hidden = view !== "cards" || !list.length;
    $("tablewrap").hidden = view !== "table" || !list.length;
    $("empty").hidden = !!list.length;
    $("emptytext").textContent = shortOnly && !stars.size ? "Your shortlist is empty. Tap a star to add a place." : "No PG matches all of these. Remove a filter or clear them all.";
    $("live").textContent = "Showing " + list.length + " of " + pgs.length;
    var n = NAMES.filter(function (k) { return s[k]; }).length;
    var dirty = !!(n || q.value || shortOnly || s.unkrent || s.unkwalk);
    $("fcount").textContent = n;
    $("fcount").hidden = !n;
    $("scount").textContent = stars.size;
    $("clear").disabled = !dirty;
    $("reset").hidden = !dirty;
    $("show").textContent = "Show " + list.length + (list.length === 1 ? " place" : " places");
    renderCounts(s);
    renderChips();
  }

  function clearAll() {
    form.reset();
    q.value = "";
    shortOnly = false;
    $("shortonly").setAttribute("aria-pressed", "false");
    render();
    $("fhead").focus();
  }

  $("chips").addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b) return;
    form.querySelector('input[name="' + b.dataset.name + '"][value=""]').checked = true;
    render();
    ($("chips").querySelector(".chip") || $("fhead")).focus();
  });
  $("show").addEventListener("click", function () {
    $("status").scrollIntoView();
    $("status").focus({ preventScroll: true });
  });
  $("filterbtn").addEventListener("click", function () {
    form.scrollIntoView();
    $("fhead").focus({ preventScroll: true });
  });
  form.addEventListener("change", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  q.addEventListener("input", render);
  sort.addEventListener("change", render);
  document.querySelectorAll("[data-view]").forEach(function (b) {
    b.addEventListener("click", function () {
      view = b.dataset.view;
      document.querySelectorAll("[data-view]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      render();
    });
  });
  $("shortonly").addEventListener("click", function () {
    shortOnly = !shortOnly;
    this.setAttribute("aria-pressed", String(shortOnly));
    render();
  });
  ["reset", "clear", "emptyclear"].forEach(function (id) { $(id).addEventListener("click", clearAll); });
  $("results").addEventListener("click", function (e) {
    var b = e.target.closest(".star");
    if (!b) return;
    var id = b.dataset.id, on = !stars.has(id);
    if (on) stars.add(id); else stars.delete(id);
    save(KEY, JSON.stringify(Array.from(stars)));
    paintStar(b, on);
    var c = b.closest(".card");
    if (c) c.classList.toggle("starred", on);
    $("scount").textContent = stars.size;
    if (shortOnly) { render(); $("shortonly").focus(); }
  });

  var root = document.documentElement, saved = load(THEME);
  if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  function isDark() { return root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
  function themeLabel() { $("theme").textContent = isDark() ? "Light mode" : "Dark mode"; }
  $("theme").addEventListener("click", function () {
    root.dataset.theme = isDark() ? "light" : "dark";
    save(THEME, root.dataset.theme);
    themeLabel();
  });
  themeLabel();

  fetch("data.json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (d) {
    pgs = d.pgs;
    render();
  }).catch(function (e) {
    $("live").textContent = "Could not load the list. Reload the page to try again.";
    console.error(e);
  });
})();
