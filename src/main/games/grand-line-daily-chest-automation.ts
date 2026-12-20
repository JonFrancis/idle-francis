/** Results from the normal Grand Line daily reward interface. */
export type GrandLineDailyChestClaimResult =
  | "claimed"
  | "claim-sent"
  | "already-claimed"
  | "already-attempted"
  | `unavailable:no-visible-daily-target${string}`
  | "unavailable:multiple-daily-targets"
  | "unavailable:daily-button-disabled"
  | `unavailable:cost-or-choice${string}`
  | "unavailable:click-error"
  | "unavailable:button-unchanged"
  | "not-ready"
  | "not-running"
  | "failed";

/** Finds and claims only the free daily chest shown by the game's regular UI. */
export function grandLineDailyChestClaimScript(): string {
  return `(() => {
    const key = "idle-francis:grandline:daily-chest:last-attempt:v1";
    let today;
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
      }).formatToParts(new Date());
      const part = (type) => parts.find((item) => item.type === type)?.value ?? "";
      today = [part("year"), part("month"), part("day")].join("-");
    } catch { return "not-ready"; }

    try {
      const url = new URL(window.location.href);
      if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "grandline.idleverse.online"
        || !url.pathname.startsWith("/play")) return "not-ready";
    } catch { return "not-ready"; }

    const normalize = (value) => String(value ?? "").normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "").replace(/\\s+/g, " ").trim().toLowerCase();
    const rendered = (element) => {
      if (!element) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return element.getClientRects().length > 0 && rect.width > 0 && rect.height > 0
        && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
    };
    const visible = (element) => rendered(element) && !element.disabled
      && element.getAttribute?.("aria-disabled") !== "true";
    const isDailyOpenLabel = (element) => /^abrir\\s*[-–—:·]?\\s*dia\\s+\\d{1,2}$/.test(
      normalize(element.innerText || element.textContent),
    );
    const isSupportedTarget = (element) => {
      if (String(element.tagName ?? "").toUpperCase() !== "A") return true;
      try {
        const target = new URL(element.getAttribute("href") ?? "", window.location.href);
        return target.origin === window.location.origin && target.pathname.startsWith("/play");
      } catch { return false; }
    };
    const hasClass = (element, className) => String(element.className?.baseVal ?? element.className ?? "")
      .split(/\\s+/).includes(className);
    const dailyChestContext = (button) => {
      for (let current = button; current && current !== document.body; current = current.parentElement) {
        if (!visible(current)) continue;
        if (!hasClass(current, "gla-rota-pe")) continue;
        const text = normalize(current.innerText || current.textContent);
        if (text.length > 1000) return null;
        for (let route = current.parentElement; route && route !== document.body; route = route.parentElement) {
          if (!visible(route) || !hasClass(route, "gla-rota")) continue;
          const routeText = normalize(route.innerText || route.textContent);
          if (routeText.length <= 5000 && /\\bberries?\\b/.test(routeText)) return { current, text };
          return null;
        }
        return null;
      }
      return null;
    };
    const summarizeAncestors = (element) => {
      const path = [];
      for (let current = element, depth = 0; current && current !== document.body && depth < 5; current = current.parentElement, depth += 1) {
        const text = normalize(current.innerText || current.textContent);
        const className = String(current.className?.baseVal ?? current.className ?? "")
          .split(/\\s+/).filter(Boolean).slice(0, 2).join(".") || "?";
        const unsafe = [...new Set(text.match(/\\b(custo|comprar|pagar|gastar|chaves?|gemas?|escolher|escolha|selecionar)\\b/g) ?? [])];
        path.push(String(depth) + ":" + className + ":"
          + (text.includes("bau diario") ? "d" : "-")
          + (/\\bberries?\\b/.test(text) ? "b" : "-")
          + ":" + (unsafe.join(",") || "-"));
      }
      return path.join("/") || "none";
    };
    const describeMissingTarget = () => {
      const bodyText = normalize(document.body?.innerText || document.body?.textContent);
      const labels = [...document.querySelectorAll('button,[role="button"],a[href],[tabindex]')]
        .filter((element) => rendered(element))
        .map((element) => normalize(element.innerText || element.textContent))
        .filter((label) => /abrir|bau|daily|berries?/.test(label))
        .slice(0, 5)
        .map((label) => label.slice(0, 80));
      const contexts = [...document.querySelectorAll('button,[role="button"],a[href],[tabindex]')]
        .filter((element) => rendered(element) && isDailyOpenLabel(element) && isSupportedTarget(element))
        .slice(0, 3)
        .map((element) => {
          const levels = [];
          for (let current = element.parentElement, depth = 1; current && current !== document.body && depth <= 4; current = current.parentElement, depth += 1) {
            const text = normalize(current.innerText || current.textContent);
            levels.push(String(depth) + ":" + (text.includes("bau diario") ? "d" : "-")
              + (/\\bberries?\\b/.test(text) ? "b" : "-") + ":" + text.length);
          }
          return levels.join("/") || "none";
        });
      const hasDailyText = bodyText.includes("bau diario");
      const hasBerriesText = /\\bberries?\\b/.test(bodyText);
      if (!hasDailyText && !hasBerriesText) {
        return "unavailable:no-visible-daily-target";
      }
      return "unavailable:no-visible-daily-target:daily-text=" + hasDailyText
        + ":berries-text=" + hasBerriesText + ":controls=" + (labels.join("|") || "none")
        + ":contexts=" + (contexts.join(",") || "none");
    };

    let previousAttempt;
    try {
      const saved = localStorage.getItem(key);
      previousAttempt = saved ? JSON.parse(saved) : null;
    }
    catch { return "not-ready"; }

    const buttons = [...document.querySelectorAll('button,[role="button"],a[href],[tabindex]')]
      .filter((element) => rendered(element) && isDailyOpenLabel(element) && isSupportedTarget(element));
    const matches = buttons.map((button) => ({ button, context: dailyChestContext(button) }))
      .filter((item) => item.context);
    if (previousAttempt?.date === today) {
      if (matches.length !== 1) return "already-attempted";
      const currentLabel = normalize(matches[0].button.innerText || matches[0].button.textContent);
      if (currentLabel !== normalize(previousAttempt.label)) return "already-attempted";
      if (matches[0].button.disabled || matches[0].button.getAttribute?.("aria-disabled") === "true") {
        return "claim-sent";
      }
      // The same enabled reward is still visible, so the prior click did not change the UI.
      try { localStorage.removeItem(key); } catch { return "already-attempted"; }
    }
    if (matches.length === 0) return describeMissingTarget();
    if (matches.length > 1) return "unavailable:multiple-daily-targets";

    const { button, context } = matches[0];
    if (button.disabled || button.getAttribute?.("aria-disabled") === "true") {
      return "unavailable:daily-button-disabled";
    }
    // Skip any chest UI that indicates a cost, currency spend, or a user choice.
    const unsafeTerms = context.text.match(/\\b(custo|comprar|pagar|gastar|chaves?|gemas?|escolher|escolha|selecionar)\\b/g) ?? [];
    if (unsafeTerms.length > 0) {
      return "unavailable:cost-or-choice:" + [...new Set(unsafeTerms)].join(",")
        + ":ancestors=" + summarizeAncestors(button);
    }

    const label = normalize(button.innerText || button.textContent);
    try { localStorage.setItem(key, JSON.stringify({ date: today, label })); }
    catch { return "not-ready"; }
    try { button.click(); }
    catch {
      try { localStorage.removeItem(key); } catch { /* Keep the game available if storage fails. */ }
      return "unavailable:click-error";
    }

    return new Promise((resolve) => setTimeout(() => {
      const stillOpen = visible(button) && isDailyOpenLabel(button) && dailyChestContext(button);
      if (!stillOpen) { resolve("claimed"); return; }
      if (button.disabled || button.getAttribute?.("aria-disabled") === "true") {
        resolve("claim-sent");
        return;
      }
      // The UI did not change, so permit a later bounded retry.
      try { localStorage.removeItem(key); } catch { /* A repeat is still blocked by the game per day. */ }
      resolve("unavailable:button-unchanged");
    }, 3000));
  })()`;
}
