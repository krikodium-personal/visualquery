/*
 * Questella embed launcher.
 * Reads its settings from data-* attributes on its own <script> tag and shows the survey as a
 * popup, a side panel or a chat bubble. The survey itself runs inside an iframe.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var data = script.dataset || {};
  var url = data.url;
  if (!url) return;

  var mode = data.mode || "popup";
  var text = data.text || (mode === "popover" ? "" : "Responder");
  var color = data.color || "#2563eb";
  var radius = parseInt(data.radius || "8", 10);
  var size = data.size || "large";
  var side = data.position === "left" ? "left" : "right";
  var src = url + (url.indexOf("?") > -1 ? "&" : "?") + "embed=fill";
  var icon = data.icon || "chat";
  var Z = 2147483000;

  if (!document.getElementById("questella-embed-css")) {
    var style = document.createElement("style");
    style.id = "questella-embed-css";
    style.textContent =
      ".q-btn{font:600 15px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#fff;border:0;cursor:pointer;padding:14px 22px;transition:transform .15s,opacity .15s}" +
      ".q-btn:hover{opacity:.92}.q-btn:active{transform:scale(.98)}" +
      ".q-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .2s;z-index:" + Z + "}" +
      ".q-overlay.q-on{opacity:1;pointer-events:auto}" +
      ".q-panel{position:fixed;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden;opacity:0;pointer-events:none;transition:opacity .2s,transform .25s;z-index:" + (Z + 1) + "}" +
      ".q-panel.q-on{opacity:1;pointer-events:auto;transform:none!important}" +
      ".q-panel iframe{width:100%;height:100%;border:0;display:block}" +
      ".q-close{position:absolute;top:10px;right:10px;width:32px;height:32px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font:400 20px/32px sans-serif;cursor:pointer;z-index:2;padding:0}" +
      ".q-bubble{position:fixed;bottom:20px;min-width:56px;height:56px;border-radius:28px;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 16px;color:#fff;font:600 15px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);z-index:" + (Z + 2) + ";transition:transform .15s}" +
      ".q-bubble.q-text{padding:0 22px 0 18px}" +
      ".q-ico{position:relative;width:26px;height:26px;flex:none}" +
      ".q-ico svg{position:absolute;inset:0;transition:transform .35s cubic-bezier(.4,0,.2,1),opacity .25s}" +
      ".q-ico .q-x{opacity:0;transform:rotate(-180deg) scale(.5)}" +
      ".q-bubble.q-open .q-ico .q-i{opacity:0;transform:rotate(180deg) scale(.5)}" +
      ".q-bubble.q-open .q-ico .q-x{opacity:1;transform:none}" +
      ".q-bubble:hover{transform:scale(1.06)}" +
      "@media (max-width:640px){.q-full{inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border-radius:0!important;transform:none!important}}";
    document.head.appendChild(style);
  }

  var ICONS = {
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    clipboard: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    thumbs: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'
  };

  var sizes = { small: [480, 560], medium: [640, 720], large: [900, 800] };
  var frame = null;
  var isOpen = false;
  var bubbleEl = null;

  var panel = document.createElement("div");
  panel.className = "q-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", mode === "popover" ? "false" : "true");
  panel.setAttribute("aria-label", "Encuesta");

  var overlay = null;
  if (mode !== "popover") {
    overlay = document.createElement("div");
    overlay.className = "q-overlay";
    overlay.addEventListener("click", close);
  }

  if (mode === "popup") {
    var dims = sizes[size] || sizes.large;
    panel.className += " q-full";
    panel.style.cssText =
      "top:50%;left:50%;width:min(" + dims[0] + "px,94vw);height:min(" + dims[1] + "px,90vh);border-radius:16px;transform:translate(-50%,-46%)";
  } else if (mode === "slider") {
    panel.className += " q-full";
    panel.style.cssText =
      "top:0;bottom:0;" + side + ":0;width:min(460px,100vw);border-radius:0;transform:translateX(" + (side === "left" ? "-" : "") + "40px)";
  } else {
    panel.className += " q-full";
    panel.style.cssText =
      "bottom:88px;" + side + ":20px;width:min(380px,calc(100vw - 40px));height:min(600px,calc(100vh - 110px));border-radius:16px;transform:translateY(12px)";
  }

  var closeBtn = document.createElement("button");
  closeBtn.className = "q-close";
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Cerrar");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", close);
  // The bubble itself closes the chat panel, so the extra X is only for popup and slider.
  if (mode !== "popover") panel.appendChild(closeBtn);

  function open() {
    if (isOpen) return;
    isOpen = true;
    if (!frame) {
      frame = document.createElement("iframe");
      frame.src = src;
      frame.title = "Encuesta";
      panel.appendChild(frame);
    }
    if (overlay) overlay.classList.add("q-on");
    panel.classList.add("q-on");
    if (bubbleEl) {
      bubbleEl.classList.add("q-open");
      bubbleEl.setAttribute("aria-expanded", "true");
    }
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (overlay) overlay.classList.remove("q-on");
    panel.classList.remove("q-on");
    if (bubbleEl) {
      bubbleEl.classList.remove("q-open");
      bubbleEl.setAttribute("aria-expanded", "false");
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") close();
  });

  function build() {
    if (overlay) document.body.appendChild(overlay);
    document.body.appendChild(panel);

    if (mode === "popover") {
      var bubble = document.createElement("button");
      bubble.className = "q-bubble";
      bubble.type = "button";
      bubble.style.background = color;
      bubble.style[side] = "20px";
      bubble.setAttribute("aria-label", text || "Abrir la encuesta");
      if (text) bubble.className += " q-text";
      var attrs = 'width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
      var ico = document.createElement("span");
      ico.className = "q-ico";
      ico.innerHTML =
        "<svg class=\"q-i\" " + attrs + ">" + (ICONS[icon] || ICONS.chat) + "</svg>" +
        "<svg class=\"q-x\" " + attrs + "><path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/></svg>";
      bubble.appendChild(ico);
      bubbleEl = bubble;
      if (text) {
        var label = document.createElement("span");
        label.textContent = text;
        bubble.appendChild(label);
      }
      bubble.addEventListener("click", function () {
        if (isOpen) close();
        else open();
      });
      document.body.appendChild(bubble);
    } else {
      var button = document.createElement("button");
      button.className = "q-btn";
      button.type = "button";
      button.textContent = text;
      button.style.background = color;
      button.style.borderRadius = radius + "px";
      button.addEventListener("click", open);
      if (script.parentNode) script.parentNode.insertBefore(button, script);
      else document.body.appendChild(button);
    }
  }

  if (document.body) build();
  else document.addEventListener("DOMContentLoaded", build);
})();
