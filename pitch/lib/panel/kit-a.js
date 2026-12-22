// What the searches, improvements, knowledge and settings screens draw alike, as LETS's views draw it: the screen's
// heading row (merchant/screen-head.blade.php), the period control (merchant/period.blade.php), the settings bits
// (components/*.blade.php: card, row, toggle, chips, num, save), and the presses LETS answers with Livewire, answered
// here in the page itself (inline handlers: they work when panel.js brings a screen in, where a <script> would not).
// No words here: every label is given by the screen, from LETS's lang.

import { t } from "../lang.js";
import { esc, MARK } from "./shell.js";

export { esc, MARK };
export const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
export const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
export const MORE = '<svg class="lp-d-flip" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
export const ARROW = '<svg class="lp-d-flip" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export const nf = (n) => Number(n || 0).toLocaleString("en-US");
export const img = (src, alt = "") => (src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onerror="this.classList.add('is-missing')">` : `<span class="lp-d-tile">${MARK}</span>`);

// a tab or a side-menu item that shows its own part: [data-pane-to] → [data-pane], inside the nearest [data-lp-tabs]
export const TAB_JS = "var s=this.closest('[data-lp-tabs]'),k=this.getAttribute('data-pane-to');s.querySelectorAll('[data-pane-to]').forEach(function(b){var on=b.getAttribute('data-pane-to')===k;if(b.hasAttribute('aria-selected'))b.setAttribute('aria-selected',on);b.classList.toggle('is-on',on)});s.querySelectorAll('[data-pane]').forEach(function(p){p.hidden=p.getAttribute('data-pane')!==k});return false";
// one chip of a row of chips (components/chips: one of them)
export const CHIP_JS = "[].forEach.call(this.parentNode.children,function(b){var on=b===this;b.classList.toggle('is-on',on);if(b.hasAttribute('aria-checked'))b.setAttribute('aria-checked',on)},this)";
// a choice card (components/choice-cards)
export const CHOICE_JS = "[].forEach.call(this.parentNode.children,function(b){var on=b===this;b.classList.toggle('is-on',on);b.setAttribute('aria-checked',on)},this)";
const numJs = (min, max, step) => `var v=this.parentNode.querySelector('span'),n=(+v.textContent||0)+(${step});v.textContent=Math.min(${max},Math.max(${min},n))`;

// the heading row of a redesigned screen: its name, one sentence, and the period when it counts over one
export function screenHead(title, lede, { period = false } = {}) {
  const days = (d) => t("admin::home.days", { n: d }).replace(/\{n:([^/]+)\/([^}]+)\}/, (x, one, many) => (d === 1 ? one : many));
  const tools = period
    ? `<div class="lp-d-top-tools"><div class="lp-period"><div class="lp-tabs" role="group" aria-label="${esc(t("admin::home.period"))}">${[7, 30, 90].map((d) => `<button type="button" class="${d === 7 ? "is-on" : ""}" aria-pressed="${d === 7}">${esc(days(d))}</button>`).join("")}<button type="button">${esc(t("admin::home.dates"))}</button></div></div></div>`
    : "";
  return `<header class="lp-d-top" data-screen-head><div><h1 class="lp-d-hello">${esc(title)}</h1>${lede ? `<p class="lp-d-lede">${esc(lede)}</p>` : ""}</div>${tools}</header>`;
}

// Filament's own heading (pages that keep it: the settings)
export const filamentHead = (title, sub) => `<header class="fi-header"><div><h1 class="fi-header-heading">${esc(title)}</h1>${sub ? `<p class="fi-header-subheading">${esc(sub)}</p>` : ""}</div></header>`;

// a change against the period before, as ShopOverview::change() reads it
export function change(now, before) {
  if (!before) return now ? { dir: "new", pct: 0 } : { dir: "same", pct: 0 };
  const pct = Math.round((Math.abs(now - before) / before) * 100);
  return { dir: now > before ? "up" : now < before ? "down" : "same", pct };
}

// ---------------------------------------------------------------- the settings components
export const toggle = (on, label) => `<button type="button" role="switch" class="lp-toggle${on ? " is-on" : ""}" aria-checked="${on}" aria-label="${esc(label)}"></button>`;
export function chips(options, current, { sm = true, label = "" } = {}) {
  return `<div class="lp-chips lp-set-chips" role="radiogroup"${label ? ` aria-label="${esc(label)}"` : ""}>${Object.entries(options).map(([value, text]) => `<button type="button" role="radio" class="lp-chip${sm ? " lp-chip-sm" : ""}${String(value) === String(current) ? " is-on" : ""}" aria-checked="${String(value) === String(current)}" onclick="${CHIP_JS}">${esc(text)}</button>`).join("")}</div>`;
}
export const num = (value, { min = 0, max = 99, step = 1, label = "" } = {}) =>
  `<span class="lp-num" role="group" aria-label="${esc(label)}"><button type="button" aria-label="−" onclick="${numJs(min, max, -step)}">−</button><span dir="ltr">${value}</span><button type="button" aria-label="+" onclick="${numJs(min, max, step)}">+</button></span>`;
export const field = (value, { ltr = false, placeholder = "", width = null, type = "text", label = "" } = {}) =>
  `<div class="lp-set-field"${width ? ` style="max-width: ${width}px"` : ""}><input type="${type}" value="${esc(value)}"${ltr ? ' dir="ltr"' : ""}${placeholder ? ` placeholder="${esc(placeholder)}"` : ""}${label ? ` aria-label="${esc(label)}"` : ""}></div>`;
export const row = (title, control, { sub = null, tip = null, cls = "" } = {}) =>
  `<div class="lp-set-row${cls ? " " + cls : ""}"><div class="lp-grow"><div class="lp-set-t">${esc(title)}${tip ? `<span class="lp-tip" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">i</span>` : ""}</div>${sub != null ? `<div class="lp-set-s">${sub}</div>` : ""}</div><div class="lp-set-control">${control}</div></div>`;
export const card = (title, body, { help = null, master = null } = {}) =>
  `<section class="lp-card lp-set-card"><div class="lp-card-t"><h2>${esc(title)}</h2><div class="lp-set-head">${master == null ? "" : toggle(master, title)}</div></div>${help ? `<p class="lp-set-help">${esc(help)}</p>` : ""}${body}</section>`;
export const save = () => `<div class="lp-set-save"><button type="button" class="lp-btn lp-btn-primary" data-saved>${esc(t("admin::shop_settings.save"))}</button><span class="lp-set-note">${esc(t("admin::shop_settings.save_note"))}</span></div>`;
export const label = (text) => `<div class="lp-set-label">${esc(text)}</div>`;
