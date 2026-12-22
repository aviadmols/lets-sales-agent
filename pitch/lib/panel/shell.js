// The merchant panel's frame, as Let's draws it: the ink sidebar (the brand, the store, the screens, the plan),
// the light top bar, and the screen. Markup and class names follow LETS's own views (Admin/resources/views/panel/
// merchant-*.blade.php); the look comes from LETS's own stylesheets, served from its repo (see serve.js /panel/css/).
// Only Filament's base layout, which is not in LETS's repo, is drawn here (public/panel/shell.css).

import { t, tc } from "../lang.js";
import { letsFile } from "../lets.js";
import { w } from "./words.js";
import { screenLang, screenDir } from "../language.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// the Let's mark, as every LETS view draws it
export const MARK = '<svg viewBox="0 0 225 225" fill="currentColor" aria-hidden="true"><path d="m0,225c0-62.13,50.37-112.5,112.5-112.5s112.5,50.37,112.5,112.5H0Z"/><path d="m225,0c0,62.13-50.37,112.5-112.5,112.5S0,62.13,0,0h225Z"/></svg>';

// Heroicons (outline), the set Filament draws the sidebar with
const HERO = {
  home: '<path d="m2.25 12 8.954-8.955a1.126 1.126 0 0 1 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"/>',
  search: '<path d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"/>',
  sparkles: '<path d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z"/>',
  users: '<path d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"/>',
  book: '<path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"/>',
  route: '<path d="M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z"/>',
  bulb: '<path d="M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18"/>',
  heart: '<path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"/>',
  cog: '<path d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"/><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/>',
};
const icon = (name) => `<svg class="fi-sidebar-item-icon fi-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HERO[name]}</svg>`;

// a label from the panel's own words, or the label the panel shows when its key is elsewhere
const word = (key, fallback) => {
  const v = t(key);
  return v === key ? fallback : v;
};

// The screens, in the sidebar's order (MerchantNavigation). Each draws itself: screens/<id>.js.
export const SCREENS = [
  { id: "home", icon: "home", label: () => word("admin::home.nav", w("shell", "nav_home")) },
  { id: "searches", icon: "search", label: () => word("admin::searches.nav", w("shell", "nav_searches")) },
  { id: "improvements", icon: "sparkles", label: () => word("admin::improvements.nav", w("shell", "nav_improvements")) },
  { id: "shoppers", icon: "users", label: () => word("admin::shoppers.nav", w("shell", "nav_shoppers")) },
  { id: "flow", icon: "route", label: () => w("shell", "nav_flow") },
  { id: "insights", icon: "bulb", label: () => w("shell", "nav_insights") },
  { id: "saved", icon: "heart", label: () => word("admin::shoppers.inbox.title", w("shell", "nav_saved")) },
  { id: "knowledge", icon: "book", label: () => word("assistant::store_knowledge.nav", w("shell", "nav_knowledge")) },
  { id: "settings", icon: "cog", label: () => word("admin::settings.nav", w("shell", "nav_settings")) },
];

// the design's icons, once a page (Admin/resources/views/panel/icons.blade.php is plain SVG under one comment)
let iconsSvg;
function iconSprite() {
  if (iconsSvg == null) {
    try {
      iconsSvg = letsFile("apps/api/app/Modules/Admin/resources/views/panel/icons.blade.php").replace(/\{\{--[\s\S]*?--\}\}/g, "").trim();
    } catch {
      iconsSvg = "";
    }
  }
  return iconsSvg;
}

export function panelPage({ m, screen, body, href }) {
  const nav = SCREENS.map((s) => {
    const on = s.id === screen;
    const badge = s.id === "improvements" ? `<span class="fi-badge fi-color">${m.sample.fixesTotal}</span>` : "";
    return `<li class="fi-sidebar-item fi-sidebar-item-has-url${on ? " fi-active" : ""}"><a class="fi-sidebar-item-btn" href="${esc(href(s.id))}" data-screen="${s.id}"${on ? ' aria-current="page"' : ""}>${icon(s.icon)}<span class="fi-sidebar-item-label">${esc(s.label())}</span>${badge}</a></li>`;
  }).join("");
  const trialDays = 14;
  return `<!DOCTYPE html>
<html lang="${screenLang()}" dir="${screenDir()}" class="fi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.store.name)} · Let’s</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/panel/css/panel.css">
<link rel="stylesheet" href="/panel/css/merchant.css">
<link rel="stylesheet" href="/panel/css/shoppers.css">
<link rel="stylesheet" href="/panel/shell.css">
</head>
<body class="fi-body fi-panel-merchant" dir="${screenDir()}" data-screen="${esc(screen)}">
${iconSprite()}
<div class="fi-layout">
  <aside class="fi-sidebar" aria-label="${esc(w("shell", "aria_menu"))}">
    <div class="fi-sidebar-header"><span class="lp-brand">${MARK.replace("<svg ", '<svg class="lp-brand-mark" ')}<b dir="ltr">Let’s</b></span></div>
    <nav class="fi-sidebar-nav">
      <div class="lp-store" data-live="0"><div class="lp-store-in"><span class="lp-store-logo" aria-hidden="true">${esc(m.store.initials)}</span><span class="lp-store-text"><span class="lp-store-name" title="${esc(m.store.name)}">${esc(m.store.name)}</span><span class="lp-store-live" data-tone="off"><i></i><span>${esc(t("admin::panels.top.preview"))}</span></span></span></div></div>
      <ul class="fi-sidebar-nav-groups">${nav}</ul>
    </nav>
    <div class="lp-side-foot">
      <div class="lp-plan" data-plan><b>${esc(t("admin::panels.top.plan_trial", { plan: "Growth" }))}</b><span>${esc(tc("admin::panels.top.trial_left", trialDays))}</span><div class="lp-plan-bar" aria-hidden="true"><i style="width: 4%"></i></div><a href="https://bylets.com/he/pricing/" target="_blank" rel="noopener">${esc(t("admin::panels.top.choose_plan"))}</a></div>
      <nav class="lp-side-lang" aria-label="${esc(w("shell", "aria_lang"))}">${screenLang() === "he" ? `<a href="#" lang="en">EN</a><span aria-current="true" lang="he">${esc(w("shell", "lang_he"))}</span>` : `<span aria-current="true" lang="en">EN</span><a href="#" lang="he">${esc(w("shell", "lang_he"))}</a>`}</nav>
    </div>
  </aside>
  <div class="fi-main-ctn">
    <main class="fi-main">
      <div class="lp-topbar" data-merchant-topbar>
        <div class="lp-top-shop"><span class="lp-pill" data-tone="warn" data-sample><i></i>${esc(w("shell", "sample_pill"))}</span></div>
        <div class="lp-top-end">
          <a class="lp-btn lp-btn-sm lp-top-store" href="${esc(m.store.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v6H4V5h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${esc(t("admin::panels.top.open_store"))}</span></a>
          <div class="lp-drop lp-user"><button type="button" class="lp-user-btn"><span class="lp-top-av lp-top-av-ink" aria-hidden="true">${esc((m.owner || m.store.name).slice(0, 1))}</span><span class="lp-user-who"><b>${esc(m.owner || m.store.name)}</b><span>${esc(t("admin::users.roles.owner"))}</span></span></button></div>
        </div>
      </div>
      <div class="fi-page" data-page="${esc(screen)}">${body}</div>
    </main>
  </div>
</div>
<script src="/panel/panel.js"></script>
</body>
</html>`;
}
