"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadGamePage = loadGamePage;
function loadGamePage(contents, url, timeoutMs = 30_000) {
    return new Promise((resolve, reject) => {
        let settled = false;
        let hasFinishedDocument = false;
        let lastAbort;
        let abortTimer;
        const deadline = setTimeout(() => finish(new Error("O jogo não terminou de carregar. Tente abrir a conta novamente.")), timeoutMs);
        function cleanup() {
            clearTimeout(deadline);
            clearTimeout(abortTimer);
            contents.removeListener("did-finish-load", onFinished);
            contents.removeListener("did-start-navigation", onNavigation);
            contents.removeListener("did-fail-load", onFailed);
            contents.removeListener("did-stop-loading", onStopped);
            contents.removeListener("destroyed", onDestroyed);
            contents.removeListener("render-process-gone", onCrashed);
        }
        function finish(error) {
            if (settled)
                return;
            settled = true;
            cleanup();
            if (error)
                reject(error);
            else
                resolve();
        }
        function completeIfReady() {
            // A finish listener can initiate an economy reload. Let that navigation start first.
            setImmediate(() => {
                if (settled || !hasFinishedDocument || contents.isDestroyed() || contents.isLoadingMainFrame())
                    return;
                const currentUrl = contents.getURL();
                if (currentUrl.startsWith("https://") || currentUrl.startsWith("http://"))
                    finish();
            });
        }
        function onFinished() {
            hasFinishedDocument = true;
            completeIfReady();
        }
        function onNavigation(event) {
            if (event.isMainFrame && !event.isSameDocument)
                hasFinishedDocument = false;
        }
        function checkCancelledNavigation() {
            clearTimeout(abortTimer);
            abortTimer = setTimeout(() => {
                if (!settled && !contents.isDestroyed() && !contents.isLoadingMainFrame())
                    finish(lastAbort);
            }, 300);
        }
        function onFailed(_event, code, description, _failedUrl, isMainFrame) {
            if (!isMainFrame)
                return;
            const error = new Error(`Não foi possível carregar o jogo: ${description} (${code}).`);
            if (code === -3) {
                lastAbort = error;
                checkCancelledNavigation();
            }
            else
                finish(error);
        }
        function onStopped() {
            completeIfReady();
            if (lastAbort)
                checkCancelledNavigation();
        }
        function onDestroyed() { finish(new Error("A sessão foi fechada durante o carregamento.")); }
        function onCrashed() { finish(new Error("O navegador do jogo foi encerrado durante o carregamento.")); }
        contents.on("did-finish-load", onFinished);
        contents.on("did-start-navigation", onNavigation);
        contents.on("did-fail-load", onFailed);
        contents.on("did-stop-loading", onStopped);
        contents.once("destroyed", onDestroyed);
        contents.once("render-process-gone", onCrashed);
        void contents.loadURL(url).catch((error) => {
            if (settled)
                return;
            if (isAbortedLoad(error)) {
                lastAbort = error instanceof Error ? error : new Error("O carregamento do jogo foi cancelado.");
                checkCancelledNavigation();
            }
            else
                finish(error instanceof Error ? error : new Error("Falha ao carregar o jogo."));
        });
    });
}
function isAbortedLoad(error) {
    if (typeof error !== "object" || error === null)
        return false;
    return ("errno" in error && error.errno === -3) || ("code" in error && error.code === "ERR_ABORTED");
}
//# sourceMappingURL=load-game-page.js.map