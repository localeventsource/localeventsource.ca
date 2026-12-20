// Local Event Source: city page filters (date, type, area, search). No libraries.
(function () {
  "use strict";
  // Today's date in Atlantic time, as yyyy-mm-dd.
  function ymd(d) {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Halifax", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }
  function addDays(s, n) {
    var d = new Date(s + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  var today = ymd(new Date());
  var dow = new Date(today + "T12:00:00Z").getUTCDay(); // 0 Sun .. 6 Sat

  // Drop days that have passed (the page is rebuilt nightly, this covers the gap).
  var events = Array.prototype.slice.call(document.querySelectorAll(".event"));
  events.forEach(function (ev) {
    if (ev.getAttribute("data-date") < today) ev.remove();
  });
  document.querySelectorAll(".day").forEach(function (sec) {
    if (sec.getAttribute("data-date") < today) sec.remove();
    else if (sec.getAttribute("data-date") === today) {
      var h = sec.querySelector(".day-h");
      if (h) h.insertAdjacentHTML("beforeend", ' <span class="today">Today</span>');
    }
  });
  events = Array.prototype.slice.call(document.querySelectorAll(".event"));

  var filters = document.getElementById("filters");
  if (!filters) return; // home page: only the past-day clean-up above

  // Keep the filter bar flush under the sticky header, whatever the header's height.
  var top = document.querySelector(".top");
  function stick() { if (top) filters.style.top = top.getBoundingClientRect().height + "px"; }
  stick();
  window.addEventListener("resize", stick);

  // types: the type buttons that are on. Several can be on at once; an event shows if it has any of them.
  var state = { when: "all", date: "", types: [], town: "", q: "" };
  var q = document.getElementById("q");
  var town = document.getElementById("town");
  var pick = document.getElementById("pickdate");
  var countEl = document.getElementById("count");
  var empty = document.getElementById("empty");
  if (pick && !pick.min) pick.min = today;
  if (pick && pick.min < today) pick.min = today;

  function range() {
    switch (state.when) {
      case "today": return [today, today];
      case "tomorrow": var t = addDays(today, 1); return [t, t];
      case "week": return [today, addDays(today, 6)];
      case "weekend":
        // Mon-Thu: the coming Fri-Sun. Fri-Sun: today to Sunday.
        if (dow >= 1 && dow <= 4) return [addDays(today, 5 - dow), addDays(today, 7 - dow)];
        return [today, addDays(today, dow === 0 ? 0 : 7 - dow)];
      case "date": return [state.date, state.date];
      default: return ["0000", "9999"];
    }
  }

  function apply() {
    var r = range(), n = 0, needle = state.q.trim().toLowerCase();
    events.forEach(function (ev) {
      var d = ev.getAttribute("data-date");
      var ok = d >= r[0] && d <= r[1];
      if (ok && state.types.length) {
        var has = " " + ev.getAttribute("data-types") + " ";
        ok = state.types.some(function (t) { return has.indexOf(" " + t + " ") >= 0; });
      }
      if (ok && state.town) ok = ev.getAttribute("data-town") === state.town;
      if (ok && needle) ok = ev.getAttribute("data-q").indexOf(needle) >= 0;
      ev.hidden = !ok;
      if (ok) n++;
    });
    document.querySelectorAll(".day").forEach(function (sec) {
      sec.hidden = !sec.querySelector(".event:not([hidden])");
    });
    if (countEl) countEl.textContent = n === 1 ? "1 event" : n + " events";
    if (empty) empty.hidden = n > 0;
    document.querySelectorAll("[data-when]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-when") === state.when); });
    document.querySelectorAll("[data-type]").forEach(function (b) {
      var t = b.getAttribute("data-type");
      var on = t ? state.types.indexOf(t) >= 0 : !state.types.length;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (pick) pick.classList.toggle("on", state.when === "date");
    var h = [];
    if (state.when !== "all") h.push("when=" + (state.when === "date" ? state.date : state.when));
    if (state.types.length) h.push("type=" + state.types.join(","));
    if (state.town) h.push("area=" + encodeURIComponent(state.town));
    var hash = h.length ? "#" + h.join("&") : "";
    if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
  }

  // Read a shared link (#when=weekend&type=music,theatre&area=Hampton).
  location.hash.replace(/^#/, "").split("&").forEach(function (kv) {
    var p = kv.split("="), k = p[0], v = decodeURIComponent(p[1] || "");
    if (k === "when" && /^\d{4}-\d{2}-\d{2}$/.test(v)) { state.when = "date"; state.date = v; if (pick) pick.value = v; }
    else if (k === "when" && /^(today|tomorrow|weekend|week)$/.test(v)) state.when = v;
    else if (k === "type") v.split(",").forEach(function (t) {
      t = t.replace(/[^a-z]/g, "");
      if (t && state.types.indexOf(t) < 0 && document.querySelector('[data-type="' + t + '"]')) state.types.push(t);
    });
    else if (k === "area") { state.town = v; if (town) town.value = v; }
  });

  filters.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-when")) { state.when = b.getAttribute("data-when"); state.date = ""; if (pick) pick.value = ""; }
    if (b.hasAttribute("data-type")) {
      var t = b.getAttribute("data-type"), i = state.types.indexOf(t);
      // A type button turns on or off by itself; "All types" clears them all.
      if (!t) state.types = [];
      else if (i >= 0) state.types.splice(i, 1);
      else state.types.push(t);
    }
    apply();
  });
  if (pick) pick.addEventListener("change", function () {
    if (pick.value) { state.when = "date"; state.date = pick.value; } else { state.when = "all"; state.date = ""; }
    apply();
  });
  if (town) town.addEventListener("change", function () { state.town = town.value; apply(); });
  if (q) q.addEventListener("input", function () { state.q = q.value; apply(); });
  apply();
})();

// Dec 20, 2026: gentle weekly-email bar on city pages. Shows after 8 seconds, never while the sign-up box
// is on screen, and stays away for 30 days once closed or clicked (remembered in this browser only, no cookie).
(function () {
  "use strict";
  var bar = document.getElementById("nudge"), box = document.getElementById("weekly");
  if (!bar || !box) return;
  var KEY = "les-nudge", DAYS = 30, boxSeen = false;
  function get() { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } }
  function set() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  if (/[?&]nudge=off\b/.test(location.search) || Date.now() - get() < DAYS * 864e5) return;
  function hide() { bar.hidden = true; document.body.classList.remove("has-nudge"); }
  function show() { if (boxSeen || get()) return; bar.hidden = false; document.body.classList.add("has-nudge"); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      boxSeen = es[0].isIntersecting;
      if (boxSeen) hide();
    }).observe(box);
  }
  bar.addEventListener("click", function (e) {
    var t = e.target.closest("[data-nudge]");
    if (!t) return;
    set(); hide();
    if (t.getAttribute("data-nudge") === "close") return;
    e.preventDefault();
    // land the box just under the sticky header and filter bar
    var over = 0;
    [document.querySelector(".top"), document.getElementById("filters")].forEach(function (el) { if (el) over += el.getBoundingClientRect().height; });
    window.scrollTo({ top: box.getBoundingClientRect().top + window.pageYOffset - over - 8 });
    var f = box.querySelector("iframe");
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (x) {} }, 600);
  });
  setTimeout(show, 8000);
})();
