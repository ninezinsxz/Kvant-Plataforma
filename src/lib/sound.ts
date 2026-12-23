let ctx: AudioContext | null = null;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

export async function unlockAudio(): Promise<void> {
  const context = audio();
  if (context.state === "suspended") await context.resume();
}

export function playSaleSound(kind: "approved" | "pix" = "approved"): void {
  const context = audio();
  const now = context.currentTime;
  const notes = kind === "approved" ? [523.25, 659.25, 783.99] : [392, 523.25];
  notes.forEach((freq, index) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + index * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.12, now + index * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.09 + 0.22);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now + index * 0.09);
    osc.stop(now + index * 0.09 + 0.24);
  });
}
