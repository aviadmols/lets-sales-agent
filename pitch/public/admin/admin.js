/* The admin panel: every visitor, their visits (who came back), the whole conversation. Words from
   /api/admin/words (content/admin.json); on a server the data needs the admin key, kept in this tab only. */
(function () {
  "use strict";
  var $ = function (k) { return document.querySelector('[data-k="' + k + '"]'); };
  var W = {};
  var key = sessionStorage.getItem("lp-admin-key") || "";
  var state = { rows: [], filter: "all", find: "", open: null };

  var fill = function (s, p) { return String(s || "").replace(/:([a-z_]+)/g, function (m, k) { return p && p[k] != null ? p[k] : m; }); };
  var w = function (k, p) { return fill(W[k] || k, p); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var when = function (iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }) + " · " + d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  };
  function api(path) {
    return fetch(path + (path.indexOf("?") === -1 ? "?" : "&") + "key=" + encodeURIComponent(key)).then(function (r) {
      if (r.status === 404 && path.indexOf("/api/admin/lead") !== 0) throw new Error("key");
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }

  function words() {
    document.querySelectorAll("[data-w]").forEach(function (e) { e.textContent = w(e.getAttribute("data-w")); });
    document.querySelectorAll("[data-w-placeholder]").forEach(function (e) { e.placeholder = w(e.getAttribute("data-w-placeholder")); });
  }

  function askKey(wrong) {
    $("app").hidden = true;
    $("keyForm").hidden = false;
    $("keyErr").hidden = !wrong;
    $("key").focus();
  }
  $("keyForm").addEventListener("submit", function (e) {
    e.preventDefault();
    key = $("key").value.trim();
    sessionStorage.setItem("lp-admin-key", key);
    load();
  });

  function totals(t) {
    var box = $("totals");
    box.textContent = "";
    [["visitors", "t_visitors"], ["returning", "t_returning"], ["talked", "t_talked"], ["withStore", "t_with_store"], ["rated", "t_rated"], ["calls", "t_calls"], ["today", "t_today"]].forEach(function (x) {
      var c = el("div", "ad-total");
      c.append(el("b", null, String(t[x[0]])), el("span", null, w(x[1])));
      box.appendChild(c);
    });
  }

  var FILTERS = [["all", "filter_all"], ["returning", "filter_returning"], ["talked", "filter_talked"], ["link", "filter_link"]];
  function filters() {
    var box = $("filters");
    box.textContent = "";
    FILTERS.forEach(function (f) {
      var b = el("button", f[0] === state.filter ? "is-on" : "", w(f[1]));
      b.type = "button";
      b.addEventListener("click", function () { state.filter = f[0]; filters(); rows(); });
      box.appendChild(b);
    });
  }

  function rows() {
    var list = $("rows");
    list.textContent = "";
    var q = state.find.toLowerCase();
    var shown = state.rows.filter(function (r) {
      if (state.filter === "returning" && r.visits < 2) return false;
      if (state.filter === "talked" && !r.said) return false;
      if (state.filter === "link" && !r.link) return false;
      if (!q) return true;
      return [r.name, r.store, r.storeName, r.lastWords].some(function (x) { return x && String(x).toLowerCase().indexOf(q) !== -1; });
    });
    if (!shown.length) { list.appendChild(el("li", "ad-pick", w("empty"))); return; }
    shown.forEach(function (r) {
      var li = el("li");
      var b = el("button", "ad-row" + (r.id === state.open ? " is-on" : ""));
      b.type = "button";
      var top = el("span", "ad-row__top");
      top.append(el("b", null, r.name || w("anon")), el("span", "ad-row__when", when(r.last)));
      var meta = el("span", "ad-row__meta");
      meta.appendChild(el("span", "ad-chip", r.storeName || r.store || w("no_store")));
      if (r.visits > 1) meta.appendChild(el("span", "ad-chip ad-chip--back", w("visits_many", { n: r.visits })));
      if (r.link) meta.appendChild(el("span", "ad-chip ad-chip--link", w("filter_link")));
      // how they rated it (the "rate" module), as stars
      if (r.rating) { var rt = el("span", "ad-chip ad-chip--rate", r.rating.shown); rt.title = w("rated", { n: r.rating.stars }); meta.appendChild(rt); }
      // a call asked for in the chat (lib/call.js): set, still being set, or let go
      if (r.call) meta.appendChild(el("span", "ad-chip ad-chip--call" + (r.call.done ? "" : " is-open"), w(r.call.done ? "call_chip" : r.call.dropped ? "call_dropped" : "call_open")));
      meta.appendChild(el("span", null, w("seen", { n: r.seen }) + " · " + w("said", { n: r.said })));
      b.append(top, meta);
      // where the last visit stopped, in a word
      if (r.stop) b.appendChild(el("span", "ad-row__stop ad-stop--" + r.stop.kind, r.stop.label));
      if (r.lastWords) b.appendChild(el("span", "ad-row__last", r.lastWords));
      b.addEventListener("click", function () { openLead(r.id); });
      li.appendChild(b);
      list.appendChild(li);
    });
  }

  function openLead(id) {
    state.open = id;
    rows();
    api("/api/admin/lead?id=" + encodeURIComponent(id)).then(talk).catch(function () { askKey(true); });
  }

  function talk(l) {
    var box = $("talk");
    box.textContent = "";
    var who = el("div", "ad-who");
    var left = el("div");
    left.appendChild(el("h2", null, l.name || w("anon")));
    var sub = [l.storeName || l.store || w("no_store")];
    if (l.name && l.nameSource) sub.push(w(l.nameSource === "link" ? "name_link" : "name_chat"));
    sub.push(l.visits.filter(function (v) { return v.n; }).length > 1 ? w("visits_many", { n: l.visits.filter(function (v) { return v.n; }).length }) : w("visits_one"));
    if (l.rating) sub.push(l.rating.shown + " " + w("rated", { n: l.rating.stars }));
    left.appendChild(el("p", null, sub.join(" · ")));
    var seen = el("div", "ad-seen");
    seen.appendChild(el("span", null, w("seen_title")));
    l.seen.forEach(function (m) { seen.appendChild(el("span", "ad-chip", m.name)); });
    who.append(left, seen);
    box.appendChild(who);
    // the call they asked for: when suits them and how to reach them
    if (l.call) {
      var call = el("div", "ad-call");
      call.appendChild(el("b", null, w("call_title") + (l.call.done ? "" : " · " + w(l.call.dropped ? "call_dropped" : "call_open"))));
      [["call_when", l.call.when], ["call_phone", l.call.phone], ["call_email", l.call.email]].forEach(function (x) {
        if (!x[1]) return;
        var row = el("span");
        row.append(el("span", null, w(x[0]) + ": "));
        var v = x[0] === "call_when" ? el("strong", null, x[1]) : el("a", null, x[1]);
        if (x[0] === "call_phone") v.href = "tel:" + x[1];
        if (x[0] === "call_email") v.href = "mailto:" + x[1];
        v.dir = "auto";
        row.appendChild(v);
        call.appendChild(row);
      });
      box.appendChild(call);
    }

    l.visits.forEach(function (v) {
      var sec = el("section", "ad-visit");
      var head = el("div", "ad-visit__head");
      if (v.n) {
        head.appendChild(el("b", null, w("visit_n", { n: v.n })));
        head.appendChild(el("span", null, when(v.at) + " · " + w(v.how === "link" ? "came_link" : "came_page") + (v.n > 1 ? " · " + w("returned") : "")));
      } else head.appendChild(el("b", null, w("before_visits")));
      sec.appendChild(head);
      // what happened, and where and likely why it stopped (rules on the data: lib/admin.js)
      if (v.summary || v.stop) {
        var info = el("div", "ad-info");
        if (v.summary) {
          var s = el("div", "ad-info__sum");
          s.append(el("b", null, w("summary_title")), el("span", null, v.summary));
          info.appendChild(s);
        }
        if (v.stop) {
          var st = el("div", "ad-info__stop ad-stop--" + v.stop.kind);
          st.append(el("b", null, w("stop_title")), el("strong", null, v.stop.label), el("span", null, v.stop.last));
          if (v.stop.evidence.length) {
            var ul = el("ul");
            v.stop.evidence.forEach(function (x) { ul.appendChild(el("li", null, x)); });
            st.appendChild(ul);
          }
          st.appendChild(el("small", null, w("likely_note")));
          info.appendChild(st);
        }
        sec.appendChild(info);
      }
      if (v.n && !v.recorded) sec.appendChild(el("p", "ad-norec", w("no_events")));
      v.items.forEach(function (m) {
        if (m.gap) sec.appendChild(el("div", "ad-gap", m.gap));
        if (m.kind === "event") {
          var ev = el("div", "ad-ev ad-ev--" + m.tone);
          ev.append(el("span", null, m.text), el("time", null, when(m.at)));
          sec.appendChild(ev);
          return;
        }
        var row = el("div", "ad-msg" + (m.kind === "me" ? " ad-msg--me" : ""));
        var bubble = el("div", "ad-msg__b", m.text);
        var meta = when(m.at) + (m.kind !== "me" && m.by ? " · " + w(m.by === "claude" ? "by_claude" : "by_rules") : "");
        bubble.appendChild(el("span", "ad-msg__t", meta));
        if (m.module && m.mkind === "module") bubble.appendChild(el("span", "ad-msg__mod", w("module", { name: m.module })));
        row.appendChild(bubble);
        sec.appendChild(row);
      });
      box.appendChild(sec);
    });
  }

  function load() {
    api("/api/admin/list").then(function (d) {
      $("keyForm").hidden = true;
      $("app").hidden = false;
      totals(d.totals);
      state.rows = d.rows;
      filters();
      rows();
      if (state.open) openLead(state.open);
    }).catch(function () { askKey(!!key); });
  }

  $("find").addEventListener("input", function (e) { state.find = e.target.value; rows(); });
  $("refresh").addEventListener("click", load);
  fetch("/api/admin/words").then(function (r) { return r.json(); }).then(function (d) { W = d; words(); load(); });
})();
