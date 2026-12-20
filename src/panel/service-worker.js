self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const title = typeof payload.title === "string" ? payload.title.slice(0, 100) : "Idle Francis";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 240) : "Há uma atualização nas suas contas.";
  const tag = typeof payload.tag === "string" ? payload.tag.slice(0, 32) : "idle-francis-update";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    renotify: false,
    data: { path: "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      await client.focus();
      return;
    }
    await self.clients.openWindow(new URL("/", self.location.origin).href);
  })());
});
