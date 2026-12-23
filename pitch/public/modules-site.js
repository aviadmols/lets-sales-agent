/* The modules drawn like bylets.com's personal pages (e.g. /for-howler/), with the site's own classes and rules
   (/site/page.css, read live from bylets.com by lib/site.js) and small chat overrides (site-modules.css):
   - found: the searches checked on the visitor's live store (#found, .kk-cards);
   - page/together: how we work with a store (.steps) and what every store gets (.ticks);
   - page/us: who we are (.ag-people, .kk-us).
   The words come from the server (content/site-modules.json); nothing is written here. Each returns { card, ready }. */
(function () {
  "use strict";
  var M = (window.LetsPitchModules = window.LetsPitchModules || {});
  var sized = function (src, w) { return src ? src + (src.indexOf("?") === -1 ? "?" : "&") + "width=" + w : ""; };

  // the section, as the page opens one: its title and lede, the parts rise in one after another (site-modules.css).
  // Our own page, so in the chat's language: it takes the chat's direction (pitch.js speak), not the store's.
  function section(kit, d, extra) {
    var s = kit.el("section", "lp-site lp-page chapter" + (extra ? " " + extra : ""));
    if (d.title) s.appendChild(kit.el("h2", "chapter__title", d.title));
    if (d.lede) s.appendChild(kit.el("p", "chapter__lede", d.lede));
    return s;
  }
  var order = function (node, i) { node.style.setProperty("--i", i); return node; };
  function img(kit, src, w, cls) {
    var i = kit.el("img", cls || null);
    i.src = sized(src, w);
    i.alt = "";
    i.loading = "lazy";
    i.decoding = "async";
    return i;
  }
  // ready once the pictures are in (or after a moment), so the chat scrolls to the whole card
  function whenLoaded(card) {
    var imgs = Array.prototype.slice.call(card.querySelectorAll("img"));
    return Promise.race([
      Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); })),
      new Promise(function (r) { setTimeout(r, 1500); }),
    ]);
  }

  // ---------------------------------------------------------------- found: their searches, as a shopper types them
  M.found = function (kit, d) {
    if (!d || !d.items || !d.items.length) return {};
    var s = section(kit, d, "lp-page--found");
    var cards = kit.el("ul", "kk-cards");
    d.items.forEach(function (it, n) {
      var card = order(kit.el("li", "kk-card"), n);
      var q = kit.el("p", "kk-q");
      q.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-lets-search"/></svg>';
      q.appendChild(kit.el("span", null, it.query)).setAttribute("dir", "auto");
      var rows = kit.el("ol", "kk-rows");
      // what their search returned: nothing (a showcase is a search their store answered with 0), or its own words when
      // it returned products, not the ones asked for (a search with a price: its label, serve.js foundItem)
      var off = kit.el("li", "is-off");
      off.append(kit.el("span", null, it.theirs.label || d.theirsZero), kit.el("b", null, String(it.theirs.count)));
      rows.appendChild(off);
      // what Let's returned: how many, and the first
      if (it.lets.first) {
        var hit = kit.el("li", "is-hit");
        if (it.lets.first.image) hit.appendChild(img(kit, it.lets.first.image, 80));
        hit.append(kit.el("span", null, it.lets.first.title), kit.el("i", null, d.letsFound.replace(":count", it.lets.count)));
        rows.appendChild(hit);
      }
      card.append(q, rows, kit.el("h3", null, it.verdict.title), kit.el("p", null, it.verdict.text));
      cards.appendChild(card);
    });
    s.appendChild(cards);
    return { card: s, ready: whenLoaded(s) };
  };

  // ---------------------------------------------------------------- page: a section of the personal pages
  var SECTIONS = {
    // how we work with a store, and what every store gets
    together: function (kit, d, s) {
      var steps = kit.el("ol", "steps");
      (d.steps || []).forEach(function (st, n) {
        var li = order(kit.el("li", "step"), n);
        li.append(kit.el("span", "step__n", String(n + 1)), kit.el("h3", null, st.title), kit.el("p", null, st.text));
        li.firstChild.setAttribute("aria-hidden", "true");
        steps.appendChild(li);
      });
      s.appendChild(steps);
      var get = kit.el("div", "lp-page__get");
      if (d.offer_title) get.appendChild(kit.el("h3", "lp-page__sub", d.offer_title));
      var ticks = kit.el("ul", "ticks");
      (d.ticks || []).forEach(function (t, n) {
        var li = order(kit.el("li"), n + (d.steps || []).length);
        var span = kit.el("span");
        span.appendChild(kit.el("b", null, t.b));
        if (t.text) span.appendChild(document.createTextNode(" " + t.text));
        li.appendChild(span);
        ticks.appendChild(li);
      });
      get.appendChild(ticks);
      s.appendChild(get);
    },
    // who we are: the founders and the years behind them
    us: function (kit, d, s) {
      var people = kit.el("div", "ag-people lp-page__people");
      (d.people || []).forEach(function (p, n) {
        var f = order(kit.el("figure"), n);
        var cap = kit.el("figcaption");
        cap.append(kit.el("b", null, p.name), kit.el("span", null, p.role));
        cap.firstChild.setAttribute("dir", "auto");
        f.append(img(kit, p.photo, 192), cap);
        people.appendChild(f);
      });
      s.appendChild(people);
      var story = order(kit.el("p", "kk-us"), (d.people || []).length);
      story.append(kit.el("b", null, d.story_b), document.createTextNode(" " + d.story));
      s.appendChild(story);
    },
  };
  M.page = function (kit, d) {
    var draw = d && SECTIONS[d.section];
    if (!draw) return {};
    var s = section(kit, d, "lp-page--" + d.section);
    draw(kit, d, s);
    return { card: s, ready: whenLoaded(s) };
  };
})();
