import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.kvant.plataforma",
  appName: "Kvant",
  webDir: "dist",
  backgroundColor: "#07090c",
  server: {
    androidScheme: "https",
    iosScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#07090c",
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_kvant",
      iconColor: "#34d399",
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#07090c",
    },
  },
};

export default config;
