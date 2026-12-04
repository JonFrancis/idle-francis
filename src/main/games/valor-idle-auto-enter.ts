/** Clicks the game-entry button only when Valor Idle already identifies the authenticated account. */
export function valorIdleAutoEnterScript(): string {
  return `(() => {
    const text = document.body?.innerText ?? "";
    if (!/Conectado\\s+como\\s+\\S+/i.test(text)) return false;
    if (!text.includes("Continuar com o Google") || !text.includes("Entrar com e-mail")) return false;
    const button = [...document.querySelectorAll('button,[role="button"]')].find((candidate) =>
      candidate.getClientRects().length > 0 && (candidate.innerText || candidate.textContent || "").trim().toLowerCase() === "entrar"
    );
    if (!button) return false;
    button.click();
    return true;
  })()`;
}
