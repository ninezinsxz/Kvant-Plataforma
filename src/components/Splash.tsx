import { useEffect } from "react";
import { assetUrl } from "../lib/runtime";

export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 1600);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="splash-screen">
      <div className="splash-glow" />
      <div className="splash-stack">
        <div className="splash-mark">
          <img src={assetUrl("logo.svg")} alt="Kvant" className="splash-logo" />
          <div className="splash-ring" />
        </div>
        <p className="splash-word">KVANT</p>
        <p className="splash-tag">Checkout, Pix e gestão em um só lugar</p>
      </div>
    </div>
  );
}
