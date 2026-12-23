import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import AutoSales from "./pages/AutoSales";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Customers from "./pages/Customers";
import Finance from "./pages/Finance";
import Integrations from "./pages/Integrations";
import Settings from "./pages/Settings";
import Notifications from "./pages/Notifications";
import Checkout from "./pages/Checkout";
import ThankYou from "./pages/ThankYou";

export default function App() {
  const location = useLocation();
  const publicRoute = location.pathname.startsWith("/checkout") || location.pathname.startsWith("/obrigado");

  const routes = (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/auto-vendas" element={<AutoSales />} />
      <Route path="/produtos" element={<Products />} />
      <Route path="/vendas" element={<Sales />} />
      <Route path="/clientes" element={<Customers />} />
      <Route path="/financeiro" element={<Finance />} />
      <Route path="/integracoes" element={<Integrations />} />
      <Route path="/configuracoes" element={<Settings />} />
      <Route path="/notificacoes" element={<Notifications />} />
      <Route path="/checkout/:slug" element={<Checkout />} />
      <Route path="/obrigado/:id" element={<ThankYou />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  if (publicRoute) return routes;
  return <Layout>{routes}</Layout>;
}
