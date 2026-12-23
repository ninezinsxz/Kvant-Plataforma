# Filme promocional Kvant

Peça de motion de 58 segundos sobre a plataforma Kvant: checkout, Pix, cartão, boleto, painel ao vivo, saque e apps.

## Prévia

Abra `promo/index.html` no navegador. A animação roda em loop, sem áudio.

## Renderizar o MP4

Pré-requisitos: Google Chrome, FFmpeg, Python 3 com NumPy, Node.js e a narração em `/tmp/kvant-vo`.

```bash
python3 promo/make_audio.py
cd promo
npm install puppeteer-core
node render.mjs
```

O arquivo final sai em `promo/out/kvant-promo.mp4`.
