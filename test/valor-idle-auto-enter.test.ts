import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { valorIdleAutoEnterScript } from "../src/main/games/valor-idle-auto-enter.js";

function runAutoEnter(bodyText: string, buttonTexts: string[]) {
  let clicks = 0;
  const buttons = buttonTexts.map((innerText) => ({
    innerText,
    textContent: innerText,
    getClientRects: () => [1],
    click: () => { clicks += 1; },
  }));
  const result = runInNewContext(valorIdleAutoEnterScript(), {
    document: {
      body: { innerText: bodyText },
      querySelectorAll: () => buttons,
    },
  });
  return { result, clicks };
}

test("Valor Idle resumes only an authenticated account at its exact game-entry button", () => {
  assert.deepEqual(runAutoEnter("Conectado como JonFrancis Continuar com o Google Entrar com e-mail", ["Entrar com Google", "Entrar"]), { result: true, clicks: 1 });
});

test("Valor Idle does not click login buttons when no account is connected", () => {
  assert.deepEqual(runAutoEnter("Entre na sua conta", ["Entrar"]), { result: false, clicks: 0 });
});

test("Valor Idle ignores hidden or differently named entry buttons", () => {
  let clicks = 0;
  const buttons = [
    { innerText: "Entrar", textContent: "Entrar", getClientRects: () => [], click: () => { clicks += 1; } },
    { innerText: "Entrar no torneio", textContent: "Entrar no torneio", getClientRects: () => [1], click: () => { clicks += 1; } },
  ];
  const result = runInNewContext(valorIdleAutoEnterScript(), {
    document: { body: { innerText: "Conectado como JonFrancis Continuar com o Google Entrar com e-mail" }, querySelectorAll: () => buttons },
  });
  assert.equal(result, false);
  assert.equal(clicks, 0);
});
