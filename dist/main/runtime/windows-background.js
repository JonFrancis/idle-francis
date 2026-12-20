"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bindWindowsBackgroundBehavior = bindWindowsBackgroundBehavior;
function bindWindowsBackgroundBehavior(window, setBackgrounded, isQuitting) {
    window.minimize(() => setBackgrounded(true));
    window.restore(() => setBackgrounded(false));
    window.close((event) => {
        if (isQuitting())
            return;
        event.preventDefault();
        setBackgrounded(true);
        window.hide();
    });
}
//# sourceMappingURL=windows-background.js.map