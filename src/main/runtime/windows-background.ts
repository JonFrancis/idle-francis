interface PreventableEvent {
  preventDefault(): void;
}

interface WindowVisibilityEvents {
  minimize(listener: () => void): void;
  restore(listener: () => void): void;
  focus(listener: () => void): void;
  blur(listener: () => void): void;
  close(listener: (event: PreventableEvent) => void): void;
  hide(): void;
}

export function bindWindowsBackgroundBehavior(
  window: WindowVisibilityEvents,
  setBackgrounded: (backgrounded: boolean) => void,
  isQuitting: () => boolean,
  setWindowFocused: (focused: boolean) => void = () => {},
): void {
  window.minimize(() => setBackgrounded(true));
  window.restore(() => setBackgrounded(false));
  window.focus(() => setWindowFocused(true));
  window.blur(() => setWindowFocused(false));
  window.close((event) => {
    if (isQuitting()) return;
    event.preventDefault();
    setBackgrounded(true);
    window.hide();
  });
}
