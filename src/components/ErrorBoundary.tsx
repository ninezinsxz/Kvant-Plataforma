import { Component, type ErrorInfo, type ReactNode } from "react";
import { assetUrl } from "../lib/runtime";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Kvant UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-sm">
          <img src={assetUrl("logo.svg")} alt="Kvant" className="mx-auto h-14 w-14" />
          <h1 className="mt-4 text-2xl font-semibold">Não foi possível abrir o painel</h1>
          <p className="mt-2 text-sm text-zinc-400">Toque em recarregar para tentar de novo.</p>
          <button
            className="mt-5 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-zinc-950"
            onClick={() => window.location.reload()}
          >
            Recarregar
          </button>
        </div>
      </div>
    );
  }
}
