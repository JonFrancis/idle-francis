interface PreventableEvent {
  preventDefault(): void;
}

interface WindowVisibilityEvents {
  minimize(listener: () => void): void;
  restore(listener: () => void): void;
  close(listener: (event: PreventableEvent) => void): void;
  hide(): void;
}

export function bindWindowsBackgroundBehavior(
  window: WindowVisibilityEvents,
  setBackgrounded: (backgrounded: boolean) => void,
  isQuitting: () => boolean,
): void {
  window.minimize(() => setBackgrounded(true));
  window.restore(() => setBackgrounded(false));
  window.close((event) => {
    if (isQuitting()) return;
    event.preventDefault();
    setBackgrounded(true);
    window.hide();
  });
}
