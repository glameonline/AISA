/* ContentFellow widgets. Usage:
   <div data-contentfellow="search"></div>
   <script src="https://app.contentfellow.com/widget.js" async></script>
   Other widgets: creators, creator, sponsorships, categories, pricing, buttons.
   Any other data-* attribute is passed on as a setting, for example data-niches="burgers" data-count="6". */
(function () {
  var app = new URL(document.currentScript.src).origin, frames = [];
  var ok = ["niches", "country", "lat", "lon", "miles", "scope", "platforms", "count", "slug"];
  var names = { search: "Find creators", creators: "Featured creators", creator: "Creator", sponsorships: "Sponsorships", categories: "Creator topics", pricing: "Pricing", buttons: "Join ContentFellow" };
  function mount(el) {
    var w = el.getAttribute("data-contentfellow"); if (!names[w] || el.firstChild) return;
    var u = new URL("/embed/" + w, app); ok.forEach(function (k) { if (el.dataset[k]) u.searchParams.set(k, el.dataset[k]); });
    var f = document.createElement("iframe"); f.src = u.href; f.title = names[w]; f.loading = "lazy"; f.style.cssText = "width:100%;border:0;display:block;height:" + (w === "search" ? 620 : 240) + "px"; f.setAttribute("allow", "geolocation 'none'");
    el.appendChild(f); frames.push(f);
  }
  window.addEventListener("message", function (e) {
    if (e.origin !== app || !e.data || e.data.type !== "contentfellow:height") return;
    frames.forEach(function (f) { if (f.contentWindow === e.source) f.style.height = Math.min(4000, Math.max(60, Number(e.data.height) || 0)) + "px"; });
  });
  function all() { document.querySelectorAll("[data-contentfellow]").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", all); else all();
  window.ContentFellow = { mount: all };
})();
