# Kvant

Plataforma de vendas de produtos digitais e infoprodutos, em português do Brasil e com valores em Real (`R$`). O painel funciona na Web, no Android (`.apk`), no iOS (`.ipa`) e no Windows (`.exe`).

## Arquitetura

- **Frontend:** React + Vite + Tailwind, visual mobile-first com sidebar no desktop e barra inferior no celular.
- **Backend web/Electron:** Node.js + Express + SQLite (Drizzle ORM). A dashboard começa zerada.
- **Apps Android e iOS:** funcionam 100% no aparelho, com persistência local. Não dependem de servidor externo.
- **Sincronização opcional:** em Ajustes é possível informar a URL de um servidor Kvant remoto.
- **Tempo real:** no servidor, Server-Sent Events (`/api/events`). No app standalone, o estado local atualiza dashboard, saldo, vendas e notificações na hora.
- **Notificações nativas:** `@capacitor/local-notifications` no iOS/Android, além do banner dentro do app.

O banco SQLite fica em `data/kvant.db` no modo web/local e na pasta de dados do usuário no `.exe`. No `.apk` e no `.ipa`, os dados ficam no armazenamento local do aplicativo.

## Como rodar localmente

Pré-requisitos: Node.js 22+ e npm.

```bash
npm install
npm run icons
npm run dev
```

- Interface de desenvolvimento: [http://127.0.0.1:5173](http://127.0.0.1:5173)
- API: [http://127.0.0.1:8787](http://127.0.0.1:8787)

Para produção local:

```bash
npm run build
npm start
```

Abra [http://127.0.0.1:8787](http://127.0.0.1:8787). Crie uma conta, entre no painel e a dashboard inicia em R$ 0,00.

### Checkout público

Cada produto gera um link em `/checkout/[slug]`. No checkout é possível aplicar cupom, incluir order bump, pagar com Pix (com simulação de aprovação), cartão em até 12x ou boleto.

### Apps nativos

Os apps `.apk` e `.ipa` abrem offline. Crie a conta no próprio aparelho. A dashboard começa zerada e só muda quando uma venda é gerada ou um checkout é concluído.

## Como baixar APK, IPA e EXE

Os instaladores são gerados pelo GitHub Actions em `.github/workflows/build-releases.yml`.

1. Abra a aba **Actions** do repositório.
2. Execute o workflow **Build Kvant Releases** (`workflow_dispatch`) ou publique uma tag `v*` / envie para `main`.
3. Baixe os artifacts:
   - `Kvant-Android` → `Kvant-Android.apk`
   - `Kvant-Windows` → `Kvant-Setup.exe` e `Kvant-Portable.exe`
   - `Kvant-iOS` → `Kvant-iOS.ipa`

Em tags `v*`, os mesmos arquivos também são anexados ao GitHub Release.

### Instalação

- **Android:** permita fontes desconhecidas e instale o `Kvant-Android.apk`.
- **Windows:** execute `Kvant-Setup.exe` ou a versão portable `Kvant-Portable.exe`.
- **iOS:** o `.ipa` é gerado sem assinatura (`CODE_SIGNING_ALLOWED=NO`) para sideload com AltStore ou Sideloadly.

Push na `main` gera artifacts baixáveis. Tags `v*` criam o Release com os arquivos anexados.

## Scripts úteis

| Script | Função |
| --- | --- |
| `npm run dev` | Sobe API + Vite |
| `npm run build` | Typecheck, build web e bundle do servidor |
| `npm start` | Sobe o servidor de produção |
| `npm run electron` | Abre o app desktop local |
| `npm run cap:sync` | Sincroniza o build web com o Capacitor |

## Módulos

- Splash animado, apresentação da plataforma, criar conta e login
- Dashboard zerada com saldo, gráfico, metas e vendas recentes
- Produtos, cupons, order bump e links de checkout
- Checkout Pix / Cartão / Boleto e página de obrigado com upsell
- Vendas, clientes, financeiro com saque Pix
- Webhooks, pixels e ajustes de servidor remoto
- Painel interno para produtos de notificação, disparos e zerar dashboard
