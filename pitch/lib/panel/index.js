// The merchant panel demo, one screen at a time: the model for this store (model.js), the screen
// (screens/<id>.js, its default export draws it from the model) inside Let's frame (shell.js).
// A screen not drawn yet says so, in the panel's own empty state.

import { panelModel } from "./model.js";
import { moreA } from "./model-more-a.js";
import { w } from "./words.js";
import { panelPage, SCREENS, esc, MARK } from "./shell.js";

export async function renderPanel(store, { screen = "home", owner, pages, hour, vid } = {}) {
  const id = SCREENS.some((s) => s.id === screen) ? screen : "home";
  const m = panelModel(store, { owner, pages, hour });
  // the waiting fixes are counted where the improvements screen lists them, so the badge, home and that screen agree
  const more = moreA(m, store);
  m.sample.fixesTotal = more.fixes.length;
  if (more.kpis && "fixes" in more.kpis) more.kpis.fixes = more.fixes.length;
  const href = (to) => `/panel?vid=${encodeURIComponent(vid || "")}&screen=${to}${Number.isFinite(hour) ? `&h=${hour}` : ""}`;
  let body;
  try {
    const mod = await import(`./screens/${id}.js`);
    body = await (mod.default || mod.screen)(m, { store, href });
  } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
    const label = SCREENS.find((s) => s.id === id).label();
    body = `<header class="lp-d-top"><div><h1 class="lp-d-hello">${esc(label)}</h1></div></header><div class="lp-page lp-d"><section class="lp-d-card"><div class="lp-d-zero"><span class="lp-d-zero-mark">${MARK}</span><b>${esc(label)}</b><span>${esc(w("shell", "building"))}</span></div></section></div>`;
  }
  return panelPage({ m, screen: id, body, href });
}
