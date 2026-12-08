/* Firebase Cloud Messaging Service Worker for LPU Smart Lost & Found */
importScripts("https://www.gstatic.com/firebasejs/11.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.0/firebase-messaging-compat.js");

self.addEventListener("push", function (event) {
  if (!event.data) return;
  try {
    const payload = event.data.json();
    const title = payload.notification?.title || "LPU Smart Lost & Found";
    const options = {
      body: payload.notification?.body || "You have a new update on your report.",
      icon: "/lpu-crest.svg",
      data: payload.data || {},
    };
    event.waitUntil(self.registration.showNotification(title, options));
  } catch {
    // Ignore malformed push payloads
  }
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const targetUrl = event.notification?.data?.actionUrl || "/notifications";
  event.waitUntil(clients.openWindow(targetUrl));
});
