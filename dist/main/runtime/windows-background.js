"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bindWindowsBackgroundBehavior = bindWindowsBackgroundBehavior;
function bindWindowsBackgroundBehavior(window, setBackgrounded, isQuitting, setWindowFocused = () => { }) {
    window.minimize(() => setBackgrounded(true));
    window.restore(() => setBackgrounded(false));
    window.focus(() => setWindowFocused(true));
    window.blur(() => setWindowFocused(false));
    window.close((event) => {
        if (isQuitting())
            return;
        event.preventDefault();
        setBackgrounded(true);
        window.hide();
    });
}
//# sourceMappingURL=windows-background.js.map