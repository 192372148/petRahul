// Firebase Cloud Messaging background worker for Save the Paws
/* eslint-disable no-undef */
self.addEventListener('push', function (event) {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'Save the Paws', body: event.data.text() } };
  }

  const notification = payload.notification || {};
  const title = notification.title || 'Save the Paws';
  const options = {
    body: notification.body || 'You have a new rescue update.',
    icon: '/paw.svg',
    badge: '/paw.svg',
    data: payload.data || {},
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/dashboard'));
});
