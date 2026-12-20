import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { valorIdleAutoEnterScript } from "../src/main/games/valor-idle-auto-enter.js";

function runAutoEnter(bodyText: string, buttonTexts: string[]) {
  let clicks = 0;
  let pageText = bodyText;
  let currentButtonTexts = buttonTexts;
  let intervalCallback: (() => void) | undefined;
  let intervalCleared = false;
  const intervalId = 1;
  const context = {
    document: {
      get body() { return { get innerText() { return pageText; } }; },
      querySelectorAll: () => currentButtonTexts.map((innerText) => ({
        innerText,
        textContent: innerText,
        getClientRects: () => [1],
        click: () => { clicks += 1; },
      })),
    },
    setInterval: (callback: () => void) => {
      intervalCallback = callback;
      return intervalId;
    },
    clearInterval: (id: number) => {
      if (id === intervalId) intervalCleared = true;
    },
  };
  const result = runInNewContext(valorIdleAutoEnterScript(), context);
  return {
    result,
    get clicks() { return clicks; },
    get intervalCleared() { return intervalCleared; },
    update: (text: string, texts: string[]) => {
      pageText = text;
      currentButtonTexts = texts;
    },
    tick: () => intervalCallback?.(),
  };
}

test("Valor Idle resumes only an authenticated account at its exact game-entry button", () => {
  const page = runAutoEnter("Conectado como JonFrancis Continuar com o Google Entrar com e-mail", ["Entrar com Google", "ENTRAR"]);
  assert.equal(page.result, true);
  assert.equal(page.clicks, 1);
});

test("Valor Idle does not click login buttons when no account is connected", () => {
  const page = runAutoEnter("Entre na sua conta", ["Entrar"]);
  assert.equal(page.result, false);
  page.tick();
  assert.equal(page.clicks, 0);
});

test("Valor Idle waits for the authenticated title screen to render after page load", () => {
  const page = runAutoEnter("Carregando", []);
  assert.equal(page.result, false);
  page.update("Conectado como JonFrancis Continuar com o Google Entrar com e-mail", ["ENTRAR"]);
  page.tick();
  assert.equal(page.clicks, 1);
  assert.equal(page.intervalCleared, true);
});

test("Valor Idle ignores hidden or differently named entry buttons", () => {
  let clicks = 0;
  const buttons = [
    { innerText: "Entrar", textContent: "Entrar", getClientRects: () => [], click: () => { clicks += 1; } },
    { innerText: "Entrar no torneio", textContent: "Entrar no torneio", getClientRects: () => [1], click: () => { clicks += 1; } },
  ];
  const result = runInNewContext(valorIdleAutoEnterScript(), {
    document: { body: { innerText: "Conectado como JonFrancis Continuar com o Google Entrar com e-mail" }, querySelectorAll: () => buttons },
    setInterval: () => 1,
    clearInterval: () => {},
  });
  assert.equal(result, false);
  assert.equal(clicks, 0);
});
