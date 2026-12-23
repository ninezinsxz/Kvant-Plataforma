# Kvant

Plataforma completa de vendas de produtos digitais e infoprodutos, em português do Brasil e com valores em Real (`R$`). O painel funciona na Web, no Android (`.apk`), no iOS (`.ipa`) e no Windows (`.exe`).

## Arquitetura

- **Frontend:** React + Vite + Tailwind, layout com sidebar no desktop e barra inferior no mobile.
- **Backend:** Node.js + Express + SQLite (Drizzle ORM), com seed automático na primeira execução.
- **Tempo real:** Server-Sent Events (`/api/events`) com reconexão automática. Qualquer venda do checkout ou do motor automático atualiza dashboard, saldo, feed, clientes e notificações.
- **Motor automático:** gera vendas no servidor, grava no banco e dispara notificações ricas.
- **Android / iOS:** Capacitor, com `@capacitor/local-notifications`.
- **Windows:** Electron + `electron-builder`, iniciando o servidor local ou conectando a um servidor remoto.

O banco SQLite fica em `data/kvant.db` no modo web/local e na pasta de dados do usuário no `.exe`.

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

Abra [http://127.0.0.1:8787](http://127.0.0.1:8787). O dashboard já inicia com 4 produtos e vendas recentes.

### Checkout público

Cada produto gera um link em `/checkout/[slug]`, por exemplo:

- `/checkout/metodo-kvant-trafego`
- `/checkout/copy-alta-conversao`

No checkout é possível aplicar o cupom `KVANT10`, incluir order bump, pagar com Pix (com simulação de aprovação), cartão em até 12x ou boleto.

### Apps nativos e servidor remoto

Em **Configurações**, informe a URL da API/Servidor. Os apps `.apk`, `.ipa` e `.exe` usam esse endereço para sincronizar com um servidor Kvant remoto. Sem URL, a Web e o `.exe` usam o servidor local.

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

- Dashboard em tempo real com KPIs, gráfico, metas e feed
- Auto-Vendas & Notificações (motor, rajada, toasts, som e central)
- Produtos, cupons, order bump e links de checkout
- Checkout Pix / Cartão / Boleto e página de obrigado com upsell
- Vendas, clientes, financeiro com saque Pix
- Webhooks, pixels e configurações de servidor
