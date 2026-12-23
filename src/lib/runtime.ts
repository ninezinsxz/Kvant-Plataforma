export function isNativeApp(): boolean {
  try {
    return Boolean(window.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function isStandaloneShell(): boolean {
  if (isNativeApp()) return true;
  const protocol = window.location.protocol;
  return protocol === "file:" || protocol === "capacitor:" || protocol === "ionic:";
}

export function shouldUseHashRouter(): boolean {
  return isStandaloneShell();
}

export function assetUrl(path: string): string {
  const clean = path.replace(/^\//, "");
  return `${import.meta.env.BASE_URL}${clean}`;
}
