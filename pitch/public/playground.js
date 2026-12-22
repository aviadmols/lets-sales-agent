(function () {
  "use strict";
  var form = document.getElementById("scenario");
  var status = document.getElementById("status");
  var params = new URLSearchParams(location.search);

  if (params.get("name")) {
    form.how.value = "link";
    form.name.value = params.get("name");
    form.store.value = params.get("store") || "";
  } else if (localStorage.getItem("lp_vid") && sessionStorage.getItem("lp_back")) {
    form.how.value = "back";
  }
  sessionStorage.removeItem("lp_back");

  window.LetsPitchStatus = function (out) {
    var how = { new: "מבקר חדש", link: "לינק אישי", back: "מבקר חוזר" }[out.how];
    var lines = [
      "כניסה: " + how + (out.name ? " · " + out.name : ""),
      "חנות: " + (out.store ? out.store.name : out.pendingStore || "עוד לא"),
      out.claude.on ? "Claude: מחובר, או ייבדק בהודעה הראשונה" : "Claude: לא מחובר, הצ'אט עונה לפי כללים פשוטים",
    ];
    status.textContent = lines.join("\n");
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var how = form.how.value;
    var go = function () {
      if (how === "link") {
        var q = new URLSearchParams({ name: form.name.value.trim() });
        if (form.store.value.trim()) q.set("store", form.store.value.trim());
        location.href = "/?" + q.toString();
      } else {
        location.href = "/";
      }
    };
    if (how === "back") {
      sessionStorage.setItem("lp_back", "1");
      location.href = "/";
      return;
    }
    // new visitor and personal link start from an empty memory
    window.LetsPitch.reset().then(go, go);
  });
})();
