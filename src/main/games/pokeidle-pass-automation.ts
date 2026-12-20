export type PokeIdlePassClaimResult =
  | "claimed"
  | "claim-sent"
  | "already-claimed"
  | "already-attempted"
  | "unavailable"
  | "another-panel-open"
  | "not-ready"
  | "not-running"
  | "failed";

export function pokeIdlePassClaimScript(keepPassOpen: boolean): string {
  return `(() => {
    const result = async () => {
      if (location.origin !== "https://pokeidle.io" || !location.pathname.startsWith("/app")) return "not-ready";

      const key = "idle-francis:pokeidle:free-pass:last-attempt:v1";
      const date = new Date();
      const today = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
      try {
        if (localStorage.getItem(key) === today) return "already-attempted";
      } catch {
        return "not-ready";
      }

      const modal = () => document.getElementById("modal");
      const passIsOpen = () => {
        const root = modal();
        return Boolean(root && !root.classList.contains("hidden") && root.querySelector("#ps-corpo"));
      };
      let openedHere = false;
      const keepPassOpen = ${JSON.stringify(keepPassOpen)};

      if (!passIsOpen()) {
        const currentModal = modal();
        if (currentModal && !currentModal.classList.contains("hidden")) return "another-panel-open";
        const passTab = document.querySelector('button[data-modal="passe"]');
        if (!passTab || passTab.disabled) return "not-ready";
        openedHere = true;
        passTab.click();
        const deadline = Date.now() + 8000;
        while (!passIsOpen() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 250));
        if (!passIsOpen()) {
          openedHere = false;
          return "unavailable";
        }
      }

      const closeIfOpenedHere = () => {
        if (keepPassOpen || !openedHere || !passIsOpen()) return;
        document.querySelector("#ps-abrir-ok")?.click();
        document.querySelector("#modal-fechar")?.click();
      };

      try {
        const button = document.querySelector("#ps-corpo #ps-resgatar");
        if (!button) return "unavailable";
        if (button.classList.contains("vip")) return "already-claimed";
        if (button.disabled || button.getAttribute("aria-disabled") === "true") return "unavailable";

        try {
          localStorage.setItem(key, today);
        } catch {
          return "not-ready";
        }
        button.click();
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const freshButton = document.querySelector("#ps-corpo #ps-resgatar");
        const claimed = Boolean(freshButton?.classList.contains("vip"));
        closeIfOpenedHere();
        return claimed ? "claimed" : "claim-sent";
      } finally {
        closeIfOpenedHere();
      }
    };
    return result();
  })()`;
}
