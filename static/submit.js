// Local Event Source: submit form. Sends to a Google Form (responses land in a Google Sheet).
// Nothing publishes from here: each submission is checked first.
(function () {
  "use strict";
  var form = document.getElementById("submit-form");
  if (!form) return;
  var cfg = {};
  try { cfg = JSON.parse(form.getAttribute("data-config") || "{}"); } catch (e) {}
  var fields = cfg.fields || {};
  var err = document.getElementById("form-error");
  var thanks = document.getElementById("thanks");
  var send = document.getElementById("send");
  var frame = document.getElementById("lesform");
  var $ = function (id) { return document.getElementById(id); };

  // Show/hide the follow-up questions.
  function sync() {
    var rep = $("f-repeats").value;
    form.querySelector(".if-repeat").hidden = rep === "One time";
    form.querySelector(".if-other").hidden = rep !== "Other";
    form.querySelector(".if-paid").hidden = $("f-price").value !== "Paid";
    $("desc-left").textContent = 300 - $("f-desc").value.length;
  }
  form.addEventListener("input", sync);
  form.addEventListener("change", sync);
  sync();

  function showError(msg, el) {
    err.textContent = msg;
    err.hidden = false;
    if (el) { el.classList.add("bad"); el.focus(); }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    err.hidden = true;
    form.querySelectorAll(".bad").forEach(function (el) { el.classList.remove("bad"); });
    var bad = Array.prototype.find.call(form.querySelectorAll("[required]"), function (el) {
      if (el.closest("[hidden]")) return false;
      return el.type === "checkbox" ? !el.checked : !el.value.trim() || (el.validity && !el.validity.valid);
    });
    if (bad) {
      var label = form.querySelector('label[for="' + bad.id + '"]');
      var name = bad.type === "checkbox" ? "the permission box" : (label ? label.textContent.replace("*", "").trim() : "this field");
      return showError("Please fill in " + name + ".", bad.type === "checkbox" ? null : bad);
    }
    var bads = ["f-link", "f-poster", "f-email"].map($).filter(function (el) { return el.value && !el.validity.valid; });
    if (bads.length) return showError("Please check this: " + (bads[0].type === "email" ? "your email address" : "the link (start it with https://)") + ".", bads[0]);

    if (!cfg.action) {
      return showError("The form isn't switched on yet. Please email your event to events@localeventsource.ca for now.");
    }

    // Build a plain form aimed at the hidden frame, so the page never leaves.
    var out = document.createElement("form");
    out.method = "POST";
    out.action = cfg.action;
    out.target = "lesform";
    out.hidden = true;
    var data = new FormData(form);
    Object.keys(fields).forEach(function (key) {
      if (!fields[key]) return;
      var v = key === "permission" ? (data.get("permission") ? "I agree" : "") : (data.get(key) || "");
      if (key === "price_details" && data.get("price_type") !== "Paid") v = "";
      if ((key === "last_date" || key === "repeats_other") && data.get("repeats") === "One time") v = "";
      if (!v) return;
      var i = document.createElement("input");
      i.type = "hidden"; i.name = fields[key]; i.value = String(v).slice(0, 1000);
      out.appendChild(i);
    });
    document.body.appendChild(out);
    send.disabled = true;
    send.textContent = "Sending...";
    var done = false;
    frame.onload = function () {
      if (done) return;
      done = true;
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
      window.scrollTo({ top: thanks.offsetTop - 90, behavior: "smooth" });
    };
    out.submit();
    setTimeout(function () {
      if (!done) { send.disabled = false; send.textContent = "Send my event"; showError("That didn't go through. Please try again, or email your event to events@localeventsource.ca."); }
    }, 20000);
  });
})();
