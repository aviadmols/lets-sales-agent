/* The store pages (lib/landing.js): make one from a store's address, and the ones made, with their link and visits.
   On a server the admin key comes with the address (?key=), as the admin panel's. */
(function () {
  "use strict";
  var key = new URLSearchParams(location.search).get("key") || "";
  var k = key ? "?key=" + encodeURIComponent(key) : "";
  var form = document.getElementById("make"), msg = document.getElementById("msg"), list = document.getElementById("list");
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  var when = function (iso) { return iso ? new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""; };

  function copy(text, b) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { b.textContent = "הועתק"; }, function () { window.prompt("", text); });
  }
  function draw() {
    fetch("/api/admin/landings" + k).then(function (r) { return r.json(); }).then(function (pages) {
      list.textContent = "";
      (Array.isArray(pages) ? pages : []).forEach(function (p) {
        var li = el("li");
        var url = location.origin + p.path;
        var a = el("a", null, "לפתוח");
        a.href = p.path;
        a.target = "_blank";
        a.rel = "noopener";
        var head = el("b", null, p.name + " · " + p.domain);
        var b = el("button", "copy", "להעתיק לינק");
        b.type = "button";
        b.addEventListener("click", function () { copy(url, b); });
        var line = el("small", null, "נוצר " + when(p.at) + " · " + p.views + " צפיות · " + p.visitors + " מבקרים" + (p.lastView ? " · אחרונה " + when(p.lastView) : ""));
        li.append(head, a, line, b);
        list.appendChild(li);
      });
    });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var url = form.url.value.trim();
    if (!url) return;
    var go = form.querySelector("button");
    go.disabled = true;
    msg.className = "msg";
    msg.textContent = "קורא את החנות, בודק חיפושים ובונה את הדף. זה לוקח עד שתי דקות...";
    fetch("/api/admin/landing" + k, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: url }) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || r.status); return d; }); })
      .then(function (d) {
        msg.textContent = "";
        msg.append(document.createTextNode("הדף של " + d.name + " מוכן: "));
        var a = el("a", null, location.origin + d.path);
        a.href = d.path;
        a.target = "_blank";
        a.rel = "noopener";
        msg.appendChild(a);
        form.reset();
        draw();
      })
      .catch(function (err) { msg.className = "msg err"; msg.textContent = err.message; })
      .finally(function () { go.disabled = false; });
  });
  draw();
})();
