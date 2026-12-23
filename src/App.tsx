import { useCallback, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Splash } from "./components/Splash";
import { useApp } from "./context/store";
import Admin from "./pages/Admin";
import Checkout from "./pages/Checkout";
import Customers from "./pages/Customers";
import Dashboard from "./pages/Dashboard";
import Finance from "./pages/Finance";
import Integrations from "./pages/Integrations";
import Notifications from "./pages/Notifications";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Settings from "./pages/Settings";
import ThankYou from "./pages/ThankYou";
import Welcome from "./pages/Welcome";

export default function App() {
  const location = useLocation();
  const { user, ready } = useApp();
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const publicRoute = location.pathname.startsWith("/checkout") || location.pathname.startsWith("/obrigado");

  if (!splashDone) return <Splash onDone={finishSplash} />;
  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-zinc-400">
        Preparando a Kvant...
      </div>
    );
  }

  const routes = (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/produtos" element={<Products />} />
      <Route path="/vendas" element={<Sales />} />
      <Route path="/clientes" element={<Customers />} />
      <Route path="/financeiro" element={<Finance />} />
      <Route path="/integracoes" element={<Integrations />} />
      <Route path="/configuracoes" element={<Settings />} />
      <Route path="/notificacoes" element={<Notifications />} />
      <Route path="/painel" element={<Admin />} />
      <Route path="/auto-vendas" element={<Navigate to="/painel" replace />} />
      <Route path="/checkout/:slug" element={<Checkout />} />
      <Route path="/obrigado/:id" element={<ThankYou />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  if (publicRoute) return routes;
  if (!user) return <Welcome />;
  return <Layout>{routes}</Layout>;
}
