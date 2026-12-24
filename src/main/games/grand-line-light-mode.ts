export function grandLineLightModeScript(enabled: boolean): string {
  return `(() => {
    const key = "__idleFrancisGrandLineLightMode";
    const previous = window[key];
    if (previous?.timer) window.clearTimeout(previous.timer);
    previous?.observer?.disconnect();
    const state = { enabled: ${JSON.stringify(enabled)}, timer: 0, observer: null, lastClickedTarget: null };
    window[key] = state;
    if (!state.enabled) return false;

    const normalize = (value) => String(value ?? "").replace(/\\s+/g, " ").trim().toLowerCase();
    const visible = (element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0;
    };
    const complete = () => {
      if (state.timer) window.clearTimeout(state.timer);
      state.timer = 0;
    };
    const selected = (element) => {
      for (let current = element; current; current = current.parentElement) {
        if (current.matches('[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], [data-state="checked"], input:checked')) return true;
        const classes = typeof current.className === "string" ? current.className : current.className?.baseVal ?? "";
        if (/(^|[-_\\s])(active|selected|checked)([-_\\s]|$)/i.test(classes)) return true;
      }
      return false;
    };
    const schedule = (delay = 1000) => {
      if (state.timer) return;
      state.timer = window.setTimeout(() => {
        state.timer = 0;
        activate();
      }, delay);
    };
    const activate = () => {
      if (!state.enabled || window[key] !== state) return false;

      for (const select of document.querySelectorAll("select")) {
        const option = Array.from(select.options).find((item) => normalize(item.textContent) === "modo light");
        if (!option) continue;
        if (select.value !== option.value) {
          select.value = option.value;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        complete();
        return true;
      }

      const candidates = Array.from(document.querySelectorAll("button, [role], [tabindex], label, div, span"))
        .filter((element) => normalize(element.textContent) === "modo light" && visible(element));
      for (const candidate of candidates) {
        const target = candidate.closest('button, [role="button"], [role="radio"], [role="option"], [role="menuitemradio"], [tabindex]') ?? candidate;
        if (!visible(target)) continue;
        if (selected(target)) {
          state.lastClickedTarget = null;
          complete();
          return true;
        }
        if (state.lastClickedTarget !== target) {
          target.click();
          state.lastClickedTarget = target;
        }
        complete();
        return true;
      }

      schedule();
      return false;
    };

    if (typeof MutationObserver === "function" && document.documentElement) {
      state.observer = new MutationObserver(() => {
        if (state.timer) window.clearTimeout(state.timer);
        state.timer = window.setTimeout(() => {
          state.timer = 0;
          activate();
        }, 50);
      });
      state.observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
    }

    return activate();
  })()`;
}
