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
  | "unavailable:choice-required"
  | "unavailable:unexpected-reward"
  | "unavailable:unexpected-modal-action"
  | "unavailable:modal-not-opened"
  | "unavailable:claim-not-confirmed"
  | "unavailable:click-error"
  | "not-ready"
  | "not-running"
  | "failed";

/** Finds only a free berry reward and completes its chest and collect steps. */
export function grandLineDailyChestClaimScript(): string {
  return `(async () => {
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
    const textOf = (element) => normalize(element?.innerText || element?.textContent || "");
    const queryAll = (root, selector) => {
      try { return [...root.querySelectorAll(selector)]; }
      catch { return []; }
    };
    const rendered = (element) => {
      if (!element || element.hidden) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return element.getClientRects().length > 0 && rect.width > 0 && rect.height > 0
        && style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
    };
    const visible = (element) => rendered(element) && !element.disabled
      && element.getAttribute?.("aria-disabled") !== "true";
    const hasClass = (element, className) => String(element?.className?.baseVal ?? element?.className ?? "")
      .split(/\\s+/).includes(className);
    const isDailyOpenLabel = (element) => /^abrir\\s*[-–—:·]?\\s*dia\\s+\\d{1,2}$/.test(textOf(element));
    const isSupportedTarget = (element) => {
      if (String(element.tagName ?? "").toUpperCase() !== "A") return true;
      try {
        const target = new URL(element.getAttribute("href") ?? "", window.location.href);
        return target.origin === window.location.origin && target.pathname.startsWith("/play");
      } catch { return false; }
    };
    const waitFor = async (find, checks = 100) => {
      for (let index = 0; index < checks; index += 1) {
        const found = find();
        if (found) return found;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return null;
    };
    const unsafeTerms = (value) => [...new Set(
      normalize(value).match(/\\b(custo|comprar|pagar|gastar|chaves?|gemas?|moedas?|escolher|escolha|selecionar|fragmentos?)\\b/g) ?? [],
    )];

    let previousAttempt;
    try {
      const saved = localStorage.getItem(key);
      previousAttempt = saved ? JSON.parse(saved) : null;
    } catch { return "not-ready"; }

    const visibleModal = () => queryAll(document, ".gla-rota-r").filter(rendered);
    const modalResult = async (modal, dayNumber) => {
      const title = queryAll(modal, ".gla-rota-r-titulo").find(rendered);
      if (!title || !textOf(title).includes("bau do dia")) return "unavailable:unexpected-reward";
      const unsafeModalTerms = unsafeTerms(modal.innerText || modal.textContent);
      if (unsafeModalTerms.length > 0) {
        return "unavailable:cost-or-choice:" + unsafeModalTerms.join(",");
      }

      const chestButtons = queryAll(modal, ".gla-rota-r-bau").filter(rendered);
      if (chestButtons.length > 1) return "unavailable:multiple-daily-targets";
      const readRewardTiles = () => queryAll(modal, ".gla-rota-r-tile").filter(rendered);
      let tiles = readRewardTiles();
      if (tiles.length === 0) {
        const chest = chestButtons[0];
        if (!chest) return "unavailable:unexpected-reward";
        if (!chest.disabled && chest.getAttribute?.("aria-disabled") !== "true") {
          try { chest.click(); }
          catch { return "unavailable:click-error"; }
        }
        tiles = await waitFor(() => {
          const current = readRewardTiles();
          return current.length > 0 ? current : null;
        });
      }
      if (!tiles || tiles.length === 0) return "unavailable:claim-not-confirmed";

      const actionContainers = queryAll(modal, ".gla-rota-r-acoes").filter(rendered);
      const actions = actionContainers.length === 1
        ? queryAll(actionContainers[0], ".gla-rota-btn").filter(rendered)
        : [];
      const choiceAction = actions.some((action) => hasClass(action, "azul")
        || /escolher|escolha/.test(textOf(action)));
      if (choiceAction || tiles.some((tile) => tile.dataset?.k === "fragmentos"
        || /fragmentos?/.test(textOf(tile)))) return "unavailable:choice-required";
      if (!tiles.some((tile) => tile.dataset?.k === "berries") || actions.length !== 1) {
        return "unavailable:unexpected-reward";
      }
      const collect = actions[0];
      if (!/^coletar(?:\\s|$)/.test(textOf(collect))) return "unavailable:unexpected-modal-action";

      try { collect.click(); }
      catch { return "unavailable:click-error"; }
      const completed = await waitFor(() => {
        const stillOpen = visibleModal().some((item) => item === modal);
        const routeClaimed = queryAll(document, ".gla-rota-d").some((item) =>
          String(item.dataset?.d ?? "") === String(dayNumber ?? "") && hasClass(item, "resgatado"));
        const footerClaimed = queryAll(document, ".gla-rota-pe-in")
          .flatMap((footer) => queryAll(footer, ".gla-rota-btn"))
          .some((button) => /coletad|resgatad/.test(textOf(button)));
        return !stillOpen && (routeClaimed || footerClaimed);
      });
      return completed ? "claimed" : "unavailable:claim-not-confirmed";
    };

    const openModals = visibleModal();
    if (openModals.length > 1) return "unavailable:multiple-daily-targets";
    if (openModals.length === 1) {
      const dayFromMarker = String(previousAttempt?.label ?? "").match(/\\d{1,2}$/)?.[0];
      const currentDay = queryAll(document, ".gla-rota-d").find((item) => hasClass(item, "hoje"));
      return modalResult(openModals[0], dayFromMarker ?? currentDay?.dataset?.d);
    }

    const buttonSelector = 'button,[role="button"],a[href],[tabindex]';
    const dailyButtons = queryAll(document, buttonSelector)
      .filter((element) => rendered(element) && isDailyOpenLabel(element) && isSupportedTarget(element));
    const buttonAncestors = (button) => {
      const path = [];
      for (let current = button, depth = 0; current && current !== document.body && depth < 5;
        current = current.parentElement, depth += 1) {
        const className = String(current.className?.baseVal ?? current.className ?? "")
          .split(/\\s+/).filter(Boolean).slice(0, 2).join(".") || "?";
        path.push(String(depth) + ":" + className + ":" + textOf(current).slice(0, 60));
      }
      return path.join("/") || "none";
    };
    const visibleControls = () => {
      const labels = [...new Set(queryAll(document, buttonSelector)
      .filter(rendered)
      .map(textOf)
      .filter((label) => label.length > 0 && label.length <= 60))];
      const rewardControls = labels.filter((label) => /rota|recompensa|diari|bau|mes|menu|colet|abrir/.test(label));
      return [...new Set([...rewardControls, ...labels.slice(0, 8)])].slice(0, 16);
    };
    const routeContext = (button) => {
      let card = button;
      while (card && card !== document.body && !hasClass(card, "gla-rota-pe")) card = card.parentElement;
      if (!card || card === document.body) return null;
      const rewardText = textOf(card);
      if (rewardText.length > 1000) return null;
      for (let route = card.parentElement; route && route !== document.body; route = route.parentElement) {
        if (!hasClass(route, "gla-rota")) continue;
        const routeText = textOf(route);
        if (routeText.length > 5000 || !/\\bberries?\\b/.test(routeText)) return null;
        return { route, rewardText, routeText };
      }
      return null;
    };
    const contextDiagnostic = (button) => {
      let card = button;
      while (card && card !== document.body && !hasClass(card, "gla-rota-pe")) card = card.parentElement;
      if (!card || card === document.body) return "card=missing";
      const cardText = textOf(card);
      if (cardText.length > 1000) return "card-text-too-long:" + cardText.length;
      for (let route = card.parentElement; route && route !== document.body; route = route.parentElement) {
        if (!hasClass(route, "gla-rota")) continue;
        const routeText = textOf(route);
        if (routeText.length > 5000) return "route-text-too-long:" + routeText.length;
        if (!/\\bberries?\\b/.test(routeText)) return "route-has-no-berries";
        return "context-present";
      }
      return "route=missing";
    };
    const matches = dailyButtons.map((button) => ({ button, context: routeContext(button) }));
    if (matches.length === 0) {
      const bodyText = normalize(document.body?.innerText || document.body?.textContent || "");
      const controls = visibleControls();
      const contexts = dailyButtons.slice(0, 2).map(buttonAncestors);
      if (bodyText.includes("coletado") || queryAll(document, ".gla-rota-d")
        .some((item) => hasClass(item, "resgatado") && hasClass(item, "hoje"))) return "already-claimed";
      if (!bodyText.includes("bau") && !/\\bberries?\\b/.test(bodyText)) {
        const pagePath = (() => {
          try { return new URL(window.location.href).pathname; }
          catch { return "unknown"; }
        })();
        const pageTitle = textOf({ innerText: document.title ?? "" }).slice(0, 60) || "untitled";
        const pageSummary = bodyText.slice(0, 140).replace(/[|:]/g, " ") || "empty";
        return "unavailable:no-visible-daily-target:path=" + pagePath + ":title=" + pageTitle
          + ":text=" + pageSummary + ":controls=" + (controls.join("|") || "none");
      }
      return "unavailable:no-visible-daily-target:daily-text=" + bodyText.includes("bau")
        + ":berries-text=" + /\\bberries?\\b/.test(bodyText) + ":controls=" + (controls.join("|") || "none")
        + ":contexts=" + (contexts.join(",") || "none");
    }
    if (matches.length > 1) return "unavailable:multiple-daily-targets";

    const { button, context } = matches[0];
    if (!context) return "unavailable:no-visible-daily-target:button=" + textOf(button).slice(0, 60)
      + ":ancestors=" + buttonAncestors(button) + ":diagnostic=" + contextDiagnostic(button);
    const terms = unsafeTerms(context.rewardText);
    if (terms.length > 0) return "unavailable:cost-or-choice:" + terms.join(",");
    if (!/\\bberries?\\b/.test(context.routeText)) return "unavailable:unexpected-reward";
    if (button.disabled || button.getAttribute?.("aria-disabled") === "true") {
      return "unavailable:daily-button-disabled";
    }

    const label = textOf(button);
    const dayNumber = label.match(/\\d{1,2}$/)?.[0];
    if (previousAttempt?.date === today) {
      if (label !== normalize(previousAttempt.label)) return "already-attempted";
      // A visible chest modal was handled above. If the same button remains, retry once.
      try { localStorage.removeItem(key); } catch { return "already-attempted"; }
    }
    try { localStorage.setItem(key, JSON.stringify({ date: today, label, phase: "opening-chest" })); }
    catch { return "not-ready"; }
    try { button.click(); }
    catch {
      try { localStorage.removeItem(key); } catch { /* Keep the game available if storage fails. */ }
      return "unavailable:click-error";
    }

    const modal = await waitFor(() => {
      const current = visibleModal();
      return current.length === 1 ? current[0] : null;
    }, 80);
    if (modal) return modalResult(modal, dayNumber);
    if (visible(button) && isDailyOpenLabel(button)) {
      const currentDayTiles = queryAll(document, ".gla-rota-d").filter((element) =>
        rendered(element) && hasClass(element, "hoje") && hasClass(element, "clicavel")
        && String(element.dataset?.d ?? "") === String(dayNumber ?? ""));
      if (currentDayTiles.length === 1) {
        try { currentDayTiles[0].click(); }
        catch { return "unavailable:click-error"; }
        const tileModal = await waitFor(() => {
          const current = visibleModal();
          return current.length === 1 ? current[0] : null;
        }, 80);
        if (tileModal) return modalResult(tileModal, dayNumber);
      }
      try { localStorage.removeItem(key); } catch { /* The daily game state still limits duplicate claims. */ }
      return "unavailable:button-unchanged";
    }
    return "unavailable:modal-not-opened";
  })()`;
}
