export async function requestNativePermission(): Promise<void> {
  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.requestPermissions();
      return;
    }
  } catch {
    /* web fallback */
  }
  if ("Notification" in window && Notification.permission === "default") {
    await Notification.requestPermission();
  }
}

export async function sendNativeNotification(title: string, body: string): Promise<void> {
  try {
    if (window.kvantDesktop?.notify) {
      window.kvantDesktop.notify(title, body);
      return;
    }
    if (window.Capacitor?.isNativePlatform?.()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Date.now() % 100000,
            title,
            body,
            smallIcon: "ic_stat_kvant",
            iconColor: "#34d399",
          },
        ],
      });
      return;
    }
  } catch {
    /* ignore native failures */
  }
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body, icon: "./icons/icon-192.png" });
  }
}
