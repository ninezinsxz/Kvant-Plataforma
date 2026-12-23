/// <reference types="vite/client" />

interface KvantDesktop {
  notify: (title: string, body: string) => void;
  platform: string;
}

interface Window {
  kvantDesktop?: KvantDesktop;
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}
