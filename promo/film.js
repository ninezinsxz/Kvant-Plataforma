const DURATION = 58;
const SCENES = [
  { id: "logo", start: 0, end: 4.4 },
  { id: "promise", start: 4.15, end: 10.8 },
  { id: "checkout", start: 10.55, end: 18.4 },
  { id: "pay", start: 18.15, end: 29.2 },
  { id: "dash", start: 28.95, end: 38.2 },
  { id: "finance", start: 37.95, end: 43.8 },
  { id: "devices", start: 43.55, end: 50.2 },
  { id: "end", start: 49.95, end: 58 },
];

const CAPTIONS = [
  { start: 1.1, end: 3.1, text: "Kvant." },
  { start: 4.7, end: 9.7, text: "A plataforma para vender produtos digitais com cara de fintech." },
  { start: 11.1, end: 17.3, text: "O checkout é rápido, com cupom, order bump e uma experiência feita para o celular." },
  { start: 18.7, end: 28.1, text: "Pix na hora, cartão em até 12x ou boleto. Status claro para você e para o comprador." },
  { start: 29.5, end: 37.0, text: "No painel, cada venda entra ao vivo. Saldo, gráfico, metas e o que ainda vai liberar." },
  { start: 38.5, end: 42.6, text: "Quando quiser, solicite o saque via Pix." },
  { start: 44.1, end: 49.1, text: "Tudo isso na web, no Android, no iOS e no Windows." },
  { start: 50.7, end: 56.2, text: "Kvant. Checkout, Pix e gestão em um só lugar." },
];

const canvas = document.getElementById("fx");
const ctx = canvas.getContext("2d");
const qr = document.getElementById("qr");
const qctx = qr.getContext("2d");

const particles = Array.from({ length: 70 }, (_, i) => {
  const seed = (i + 1) * 17.13;
  return {
    x: (Math.sin(seed) * 0.5 + 0.5) * 1920,
    y: (Math.cos(seed * 1.7) * 0.5 + 0.5) * 1080,
    r: 1.2 + (i % 5) * 0.45,
    s: 8 + (i % 9) * 3,
    a: 0.12 + (i % 4) * 0.05,
  };
});

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function fade(t, start, end, inn = 0.45, out = 0.4) {
  if (t < start || t > end) return 0;
  const a = clamp((t - start) / inn);
  const b = clamp((end - t) / out);
  return ease(Math.min(a, b));
}

function local(t, start, end) {
  return clamp((t - start) / Math.max(0.001, end - start));
}

function money(cents) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function typed(text, p) {
  return text.slice(0, Math.round(text.length * clamp(p)));
}

function drawQr() {
  const n = 21;
  const size = 168;
  const cell = size / n;
  qctx.fillStyle = "#fff";
  qctx.fillRect(0, 0, size, size);
  qctx.fillStyle = "#07110e";
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const finder =
        (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const ring = finder && (x === 0 || y === 0 || x === 6 || y === 6 || x === 14 || y === 14 || x === 20 || y === 20);
      const core = finder && x > 1 && x < 5 && y > 1 && y < 5;
      const coreR = finder && x > 15 && x < 19 && y > 1 && y < 5;
      const coreB = finder && x > 1 && x < 5 && y > 15 && y < 19;
      const noise = ((x * 13 + y * 29 + x * y) % 7) > 3;
      if (ring || core || coreR || coreB || (!finder && noise)) {
        qctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }
}

function drawChart(progress) {
  const svg = document.getElementById("chart");
  const values = [8, 14, 11, 22, 18, 31, 27, 44, 39, 58, 52, 71];
  const w = 640;
  const h = 180;
  const max = 80;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 16 - (v / max) * (h - 32);
    return [x, y];
  });
  const count = Math.max(2, Math.floor(lerp(2, pts.length, progress)));
  const shown = pts.slice(0, count);
  const line = shown.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const area = `${line} L${shown[shown.length - 1][0]},${h} L0,${h} Z`;
  svg.innerHTML = `
    <defs>
      <linearGradient id="kvantArea" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="#34d399" stop-opacity="0.45" />
        <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    <path d="${area}" fill="url(#kvantArea)" />
    <path d="${line}" fill="none" stroke="#6ee7b7" stroke-width="3" stroke-linejoin="round" />
  `;
}

function drawFx(t) {
  ctx.clearRect(0, 0, 1920, 1080);
  const g1 = ctx.createRadialGradient(280 + Math.sin(t * 0.4) * 40, 160, 20, 280, 160, 520);
  g1.addColorStop(0, "rgba(52,211,153,0.16)");
  g1.addColorStop(1, "rgba(52,211,153,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 1920, 1080);

  const g2 = ctx.createRadialGradient(1600 + Math.cos(t * 0.3) * 50, 180, 10, 1600, 180, 480);
  g2.addColorStop(0, "rgba(34,211,238,0.14)");
  g2.addColorStop(1, "rgba(34,211,238,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, 1920, 1080);

  particles.forEach((p, i) => {
    const x = (p.x + Math.sin(t * 0.25 + i) * 18) % 1920;
    const y = (p.y - t * p.s * 0.35 + 1080) % 1080;
    ctx.beginPath();
    ctx.fillStyle = i % 3 === 0 ? `rgba(34,211,238,${p.a})` : `rgba(110,231,183,${p.a})`;
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  });

  SCENES.forEach((scene) => {
    const d = Math.abs(t - scene.start);
    if (d < 0.28) {
      ctx.fillStyle = `rgba(255,255,255,${(1 - d / 0.28) * 0.08})`;
      ctx.fillRect(0, 0, 1920, 1080);
    }
  });
}

function setScene(id, opacity, t) {
  const el = document.querySelector(`[data-scene="${id}"]`);
  el.style.opacity = String(opacity);
  el.style.transform = `translateY(${(1 - opacity) * 18}px) scale(${0.985 + opacity * 0.015})`;
  el.style.pointerEvents = "none";
}

function renderAt(t) {
  t = clamp(t, 0, DURATION);
  drawFx(t);

  SCENES.forEach((scene) => {
    setScene(scene.id, fade(t, scene.start, scene.end), t);
  });

  const logoT = local(t, 0, 4.4);
  const mark = document.querySelector(".logo-mark");
  const ring = document.querySelector(".logo-ring");
  const glow = document.querySelector(".logo-glow");
  mark.style.transform = `scale(${lerp(0.72, 1, ease(clamp(logoT / 0.35)))}) rotate(${lerp(-8, 0, ease(clamp(logoT / 0.35)))}deg)`;
  mark.style.opacity = String(ease(clamp(logoT / 0.28)));
  ring.style.transform = `scale(${lerp(0.7, 1.08 + Math.sin(t * 2) * 0.02, ease(clamp(logoT / 0.45)))})`;
  ring.style.opacity = String(ease(clamp((logoT - 0.08) / 0.3)));
  glow.style.opacity = String(ease(clamp(logoT / 0.4)));
  document.querySelector(".logo-word").style.opacity = String(ease(clamp((logoT - 0.22) / 0.25)));
  document.querySelector(".logo-tag").style.opacity = String(ease(clamp((logoT - 0.34) / 0.25)));

  const promiseT = local(t, 4.15, 10.8);
  document.querySelectorAll(".hero-title .line").forEach((line, i) => {
    const p = ease(clamp((promiseT - 0.08 - i * 0.08) / 0.22));
    line.style.opacity = String(p);
    line.style.transform = `translateY(${(1 - p) * 28}px)`;
  });
  document.querySelector(".hero-sub").style.opacity = String(ease(clamp((promiseT - 0.16) / 0.18)));
  document.querySelectorAll(".promise-pills span").forEach((pill, i) => {
    const p = ease(clamp((promiseT - 0.24 - i * 0.04) / 0.14));
    pill.style.opacity = String(p);
    pill.style.transform = `translateY(${(1 - p) * 16}px)`;
  });
  document.querySelectorAll(".promise-cards article").forEach((card, i) => {
    const p = ease(clamp((promiseT - 0.34 - i * 0.05) / 0.16));
    card.style.opacity = String(p);
    card.style.transform = `translateY(${(1 - p) * 22}px)`;
  });

  const ck = local(t, 10.55, 18.4);
  document.getElementById("type-name").textContent = typed("Marina Alves", clamp((ck - 0.12) / 0.16));
  document.getElementById("type-email").textContent = typed("marina@email.com", clamp((ck - 0.26) / 0.16));
  const bumpOn = ck > 0.42;
  document.getElementById("bump").style.borderColor = bumpOn ? "#34d399" : "rgba(255,255,255,0.1)";
  document.getElementById("bump").style.background = bumpOn ? "rgba(52,211,153,0.1)" : "transparent";
  document.getElementById("type-coupon").textContent = typed("KVANT10", clamp((ck - 0.5) / 0.1)) || "Cupom";
  document.getElementById("coupon-ok").style.opacity = ck > 0.6 ? "1" : "0";
  const total = ck > 0.6 ? 21930 : ck > 0.42 ? 24400 : 19700;
  document.getElementById("ck-total").textContent = money(total);
  document.getElementById("ck-btn").style.transform = ck > 0.66 && ck < 0.72 ? "scale(0.97)" : "scale(1)";
  const pix = ease(clamp((ck - 0.7) / 0.08));
  const sheet = document.getElementById("pix-sheet");
  sheet.style.opacity = String(pix * (ck < 0.9 ? 1 : 1 - ease(clamp((ck - 0.9) / 0.06))));
  sheet.style.transform = `translateY(${(1 - pix) * 24}px)`;
  const paid = ease(clamp((ck - 0.9) / 0.06));
  document.getElementById("paid-toast").style.opacity = String(paid);
  document.getElementById("checkout-phone").style.transform = `translateY(${Math.sin(t * 1.4) * 8}px) rotate(${Math.sin(t * 0.7) * 0.6}deg)`;

  const pay = local(t, 18.15, 29.2);
  document.querySelectorAll(".pay-card").forEach((card, i) => {
    const p = ease(clamp((pay - 0.08 - i * 0.08) / 0.18));
    card.style.opacity = String(p);
    card.style.transform = `translateY(${(1 - p) * 40}px) rotateX(${(1 - p) * 12}deg)`;
  });
  document.querySelector(".pay-meter i").style.width = `${ease(clamp((pay - 0.28) / 0.3)) * 100}%`;

  const dash = local(t, 28.95, 38.2);
  const grow = ease(clamp((dash - 0.18) / 0.45));
  document.getElementById("dash-balance").textContent = money(Math.round(482000 * grow));
  document.getElementById("dash-pending").textContent = money(Math.round(86400 * grow));
  document.getElementById("kpi-sales").textContent = String(Math.round(27 * grow));
  document.getElementById("kpi-conv").textContent = `${Math.round(78 * grow)}%`;
  document.getElementById("kpi-ticket").textContent = money(Math.round(17850 * grow));
  document.getElementById("kpi-rev").textContent = money(Math.round(482000 * grow));
  document.getElementById("goal-fill").style.width = `${48.2 * grow}%`;
  drawChart(grow);
  const saleIn = ease(clamp((dash - 0.62) / 0.12));
  const live = document.getElementById("live-sale");
  live.style.opacity = String(saleIn);
  live.style.transform = `translateY(${(1 - saleIn) * 12}px)`;
  document.getElementById("desktop").style.transform = `perspective(1600px) rotateY(${lerp(8, 0, ease(clamp(dash / 0.25)))}deg)`;

  const fin = local(t, 37.95, 43.8);
  const finGrow = ease(clamp(fin / 0.28));
  document.getElementById("fin-avail").textContent = money(Math.round(482000 * finGrow));
  document.getElementById("fin-pend").textContent = money(Math.round(86400 * finGrow));
  document.getElementById("fin-out").textContent = money(Math.round(fin > 0.78 ? 150000 : 0));
  document.getElementById("type-pix").textContent = typed("marina@email.com", clamp((fin - 0.28) / 0.16)) || " ";
  document.getElementById("type-amount").textContent = typed("1.500,00", clamp((fin - 0.46) / 0.12)) || " ";
  document.getElementById("wd-btn").style.transform = fin > 0.64 && fin < 0.7 ? "scale(0.97)" : "scale(1)";
  document.getElementById("wd-ok").style.opacity = String(ease(clamp((fin - 0.72) / 0.1)));

  const devices = local(t, 43.55, 50.2);
  document.querySelectorAll(".dev").forEach((dev, i) => {
    const p = ease(clamp((devices - 0.1 - i * 0.1) / 0.22));
    dev.style.opacity = String(p);
    dev.style.transform = `translateY(${(1 - p) * 36}px)`;
  });

  const end = local(t, 49.95, 58);
  document.querySelector(".end-wrap").style.transform = `scale(${lerp(0.92, 1, ease(clamp(end / 0.25)))})`;
  document.querySelector(".end-wrap").style.opacity = String(ease(clamp(end / 0.2)));

  const caption = CAPTIONS.find((item) => t >= item.start && t <= item.end);
  const cap = document.getElementById("caption");
  if (caption) {
    const inn = clamp((t - caption.start) / 0.25);
    const out = clamp((caption.end - t) / 0.25);
    cap.textContent = caption.text;
    cap.style.opacity = String(ease(Math.min(inn, out)));
  } else {
    cap.style.opacity = "0";
  }

  const bar = 28 + Math.sin(Math.min(t, 1) * Math.PI) * 0;
  document.querySelector(".letterbox.top").style.height = `${bar}px`;
  document.querySelector(".letterbox.bottom").style.height = `${bar}px`;
}

drawQr();
window.renderAt = renderAt;
window.FILM_DURATION = DURATION;
renderAt(0);

if (!window.__RENDER__) {
  const start = performance.now();
  const loop = (now) => {
    const t = ((now - start) / 1000) % DURATION;
    renderAt(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
