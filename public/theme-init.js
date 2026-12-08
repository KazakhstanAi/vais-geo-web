// Sets the theme before first paint to avoid a flash. Kept external for a strict CSP (no inline scripts).
try {
  var p = JSON.parse(localStorage.getItem("vais-geo-prefs") || "{}").state || {};
  var t =
    p.theme && p.theme !== "system" ? p.theme : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", t);
  if (p.locale) document.documentElement.lang = p.locale;
} catch (e) {}
