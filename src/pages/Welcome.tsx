import { useState } from "react";
import { assetUrl } from "../lib/runtime";
import { loginAccount, registerAccount } from "../lib/session";
import { useApp } from "../context/store";
import { Button, Input, Label } from "../components/ui";

const SLIDES = [
  {
    kicker: "Checkout",
    title: "Páginas que convertem de verdade",
    body: "Checkout rápido, order bump, cupom e experiência pensada para o celular.",
  },
  {
    kicker: "Pix instantâneo",
    title: "Receba na hora, acompanhe ao vivo",
    body: "Pix, cartão em até 12x e boleto com status claro para você e para o comprador.",
  },
  {
    kicker: "Infoprodutos",
    title: "Catálogo, links e operação completa",
    body: "Cadastre produtos, compartilhe o checkout e acompanhe cada venda no painel.",
  },
  {
    kicker: "Saques",
    title: "Saldo, pendências e Pix de saída",
    body: "Veja o disponível, o que ainda vai liberar e solicite saque quando quiser.",
  },
];

export default function Welcome() {
  const { setUser } = useApp();
  const [slide, setSlide] = useState(0);
  const [mode, setMode] = useState<"intro" | "login" | "register">("intro");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError("");
    try {
      const session =
        mode === "register"
          ? await registerAccount({ name, email, password, phone })
          : await loginAccount({ email, password });
      setUser(session.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível continuar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="welcome-shell">
      <div className="welcome-hero">
        <img src={assetUrl("logo.svg")} alt="Kvant" className="h-12 w-12" />
        <p className="mt-5 text-xs uppercase tracking-[0.28em] text-emerald-300">Plataforma Kvant</p>
        <h1 className="mt-2 max-w-md text-4xl font-semibold leading-tight">Venda infoprodutos com cara de fintech.</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">
          Checkout de alta conversão, Pix instantâneo, gestão completa e saques rápidos em um painel moderno.
        </p>
      </div>

      {mode === "intro" ? (
        <div className="welcome-card">
          <div className="mb-5 flex gap-2">
            {SLIDES.map((item, index) => (
              <button
                key={item.kicker}
                onClick={() => setSlide(index)}
                className={`h-1.5 flex-1 rounded-full ${index === slide ? "bg-emerald-400" : "bg-white/10"}`}
              />
            ))}
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">{SLIDES[slide].kicker}</p>
          <h2 className="mt-2 text-2xl font-semibold">{SLIDES[slide].title}</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">{SLIDES[slide].body}</p>
          <div className="mt-6 grid gap-2">
            <Button onClick={() => setMode("register")}>Criar conta</Button>
            <Button variant="ghost" onClick={() => setMode("login")}>
              Fazer login
            </Button>
          </div>
          <button className="mt-4 w-full text-center text-xs text-zinc-500" onClick={() => setSlide((slide + 1) % SLIDES.length)}>
            Próximo destaque
          </button>
        </div>
      ) : (
        <div className="welcome-card space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">{mode === "register" ? "Nova conta" : "Acesse sua conta"}</p>
          <h2 className="text-2xl font-semibold">{mode === "register" ? "Criar conta" : "Fazer login"}</h2>
          {mode === "register" && (
            <>
              <div>
                <Label>Nome completo</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" />
              </div>
              <div>
                <Label>Celular</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-0000" />
              </div>
            </>
          )}
          <div>
            <Label>E-mail</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
          </div>
          <div>
            <Label>Senha</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
          </div>
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <Button className="w-full" disabled={loading} onClick={() => void submit()}>
            {loading ? "Aguarde..." : mode === "register" ? "Criar conta e entrar" : "Entrar"}
          </Button>
          <button className="w-full text-sm text-zinc-400" onClick={() => setMode(mode === "register" ? "login" : "register")}>
            {mode === "register" ? "Já tenho conta" : "Quero criar uma conta"}
          </button>
          <button className="w-full text-xs text-zinc-500" onClick={() => setMode("intro")}>
            Voltar à apresentação
          </button>
        </div>
      )}
    </div>
  );
}
