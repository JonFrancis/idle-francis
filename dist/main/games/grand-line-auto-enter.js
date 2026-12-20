"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.grandLineAutoEnterScript = grandLineAutoEnterScript;
/** Enters the game only when a restored session is authenticated and the exact entry button is visible. */
function grandLineAutoEnterScript(enabled) {
    return `(() => {
    const key = "__idleFrancisGrandLineAutoEnter";
    const previous = window[key];
    previous?.dispose?.();
    const state = { enabled: ${JSON.stringify(enabled)}, attempts: 0, timer: 0, disposed: false };
    window[key] = state;
    state.dispose = () => {
      if (state.disposed) return;
      state.disposed = true;
      if (state.timer) window.clearInterval(state.timer);
      state.timer = 0;
    };
    if (!state.enabled) return true;

    const onGameOrigin = () => {
      try {
        const url = new URL(window.location.href);
        return url.protocol === "https:" && url.hostname.toLowerCase() === "grandline.idleverse.online";
      } catch { return false; }
    };
    const hasRestoredSession = () => {
      try { return Boolean(window.sessionStorage.getItem("gla.token")); } catch { return false; }
    };
    const visible = (element) => {
      if (!element || element.disabled || element.getAttribute("aria-disabled") === "true") return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return element.getClientRects().length > 0 && rect.width > 0 && rect.height > 0
        && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
    };
    const normalize = (value) => String(value ?? "").replace(/\\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
    const isInternalGameEntry = (candidate) => {
      if (String(candidate.tagName ?? "").toLowerCase() !== "a") return true;
      if (candidate.target && candidate.target.toLowerCase() !== "_self") return false;
      try {
        const destination = new URL(candidate.href || candidate.getAttribute("href") || "", window.location.href);
        return destination.origin === window.location.origin && destination.pathname === "/play/index.html";
      } catch { return false; }
    };
    const attempt = () => {
      if (state.disposed || !state.enabled || window[key] !== state) return false;
      if (!onGameOrigin() || !hasRestoredSession()) { state.dispose(); return false; }

      const authForm = document.querySelector(".auth-card");
      if (authForm && visible(authForm)) return false;

      const buttons = [...document.querySelectorAll('button,[role="button"],a[href]')].filter((candidate) =>
        visible(candidate) && isInternalGameEntry(candidate) && !candidate.closest(".auth-card")
          && normalize(candidate.innerText || candidate.textContent) === "jogar"
      );
      if (buttons.length !== 1) return false;
      state.dispose();
      buttons[0].click();
      return true;
    };

    if (attempt()) return true;
    if (!state.disposed) {
      state.timer = window.setInterval(() => {
        state.attempts += 1;
        if (attempt() || state.attempts >= 60) state.dispose();
      }, 500);
    }
    return false;
  })()`;
}
//# sourceMappingURL=grand-line-auto-enter.js.map