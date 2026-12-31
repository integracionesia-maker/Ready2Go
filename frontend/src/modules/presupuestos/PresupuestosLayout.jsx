import { lazy, Suspense, useState, useEffect, useCallback } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import UploadTicketModal from "./components/UploadTicketModal";
import BarraMovil from "@/shell/barra/BarraMovil";
import MarcoDePagina from "@/shell/pagina/MarcoDePagina";
import ProtectedRoute from "./components/ProtectedRoute";
import LoadingScreen from "./components/LoadingScreen";
import { NotFoundPage, EsqueletoDePantalla } from "@/design";
import { useAuth } from "@/context/AuthContext";
import { fetchCreators, fetchCreatorsKpi, fetchBrands, fetchTickets, isNetworkError } from "@/api";
import {
  ADMIN_ROLES,
  ADMINISTRACION_ROLES,
  PRESUPUESTOS_ROLES,
  SUPERADMIN_ONLY,
  puedeAdministrarUsuarios,
  TICKETS_ROLES,
  puedeValidarTickets,
} from "./roles";

// React.lazy por ruta (B-I03, I1 commit 4): el dashboard y sus 5 gráficos
// ApexCharts salen del chunk inicial. Mientras tanto, y mientras llegan los
// datos, se ve el esqueleto de la pantalla; LoadingScreen queda para «sin conexión».
const HomePage = lazy(() => import("./pages/HomePage"));
const Dashboard = lazy(() => import("./components/Dashboard"));
const CreatorList = lazy(() => import("./components/CreatorList"));
const GastosPage = lazy(() => import("./pages/GastosPage"));
const AdminView = lazy(() => import("./components/AdminView"));
const ValidationQueue = lazy(() => import("./components/ValidationQueue"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ForbiddenPage = lazy(() => import("./pages/ForbiddenPage"));
const SystemAdminPage = lazy(() => import("./pages/SystemAdminPage"));
const AuditLogPage = lazy(() => import("./pages/AuditLogPage"));

/** Redirige una ruta retirada a «Gastos», conservando sus parámetros (p. ej. `?nuevo=1`). */
function IrAGastos({ ver }) {
  const params = new URLSearchParams(useLocation().search);
  if (ver) params.set("ver", ver);
  const consulta = params.toString();
  return <Navigate to={consulta ? `/gastos?${consulta}` : "/gastos"} replace />;
}

function firstOfMonth(y, m) {
  return new Date(y, m, 1);
}

function today() {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
}

// Renombrado de AppShell (B-I04): este componente NO es el chrome del shell
// (eso es src/shell/AppShell.jsx) — es el contenedor de datos y rutas de
// Presupuestos (loadData, creators, brands, kpi, pendingCount, dateRange,
// UploadTicketModal). Movido tal cual desde App.jsx, sin cambiar su lógica.
const ESQUELETO_DE = {
  "/": "inicio",
  "/dashboard": "dashboard",
  "/creadores": "creadores",
  "/gastos": "gastos",
  "/administracion": "administracion",
  "/administracion-sistema": "administracion",
};

export default function PresupuestosLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  // Dos flags distintos a propósito: el KPI alimenta Dashboard/Creadores (que
  // marketing_admin sí ve) y el conteo de pendientes alimenta el badge de
  // Validación (que no ve). Con un solo flag se pedía la cola de validación
  // para pintar un item de menú inexistente.
  const canSeeReports = user && PRESUPUESTOS_ROLES.includes(user.role);
  const canValidate = puedeValidarTickets(user);

  const [modalOpen, setModalOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("sidebar-collapsed") === "true"
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [creators, setCreators] = useState([]);
  const [brands, setBrands] = useState([]);
  const [kpi, setKpi] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [networkError, setNetworkError] = useState(false);

  const [dateRange, setDateRange] = useState(() => {
    const t = today();
    return { start: firstOfMonth(t.getFullYear(), t.getMonth()), end: t };
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", next ? "true" : "false");
      return next;
    });
  };

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setNetworkError(false);
    }
    setError(null);
    try {
      const [c, k, b, pending] = await Promise.all([
        fetchCreators(),
        canSeeReports ? fetchCreatorsKpi() : Promise.resolve(null),
        fetchBrands(false), // incluye marcas inactivas para la vista de administración
        canValidate ? fetchTickets({ status: "pendiente" }) : Promise.resolve([]),
      ]);
      setCreators(c);
      setKpi(k);
      setBrands(b);
      setPendingCount(pending.length);
    } catch (e) {
      if (isNetworkError(e)) {
        // Una recarga "silent" (después de crear/aprobar/editar algo) nunca debe
        // tapar la página con la pantalla de sin conexión — desmontaría un
        // formulario abierto por una falla transitoria. Se degrada al banner
        // de error normal, igual que cualquier otro error en una carga silent.
        if (!silent) {
          setNetworkError(true);
        } else {
          setError("Se perdió la conexión con el servidor. Los datos podrían estar desactualizados.");
        }
      } else {
        setError(e.message);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [canSeeReports, canValidate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTicketCreated = () => {
    loadData();
    setModalOpen(false);
  };

  return (
    <div className="min-h-screen">
      <Header onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)} mobileMenuOpen={mobileMenuOpen} subtitle="Control de Presupuestos" />
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={handleToggleSidebar}
        onNewTicket={() => setModalOpen(true)}
        pendingCount={pendingCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <MarcoDePagina contraido={sidebarCollapsed}>
        {error && (
          <div
            className="mb-6 rounded-go border px-4 py-3 font-body text-sm"
            style={{
              background: "rgba(229,62,62,0.08)",
              borderColor: "rgba(229,62,62,0.25)",
              color: "var(--go-error)",
            }}
          >
            {error}
          </div>
        )}

        <Suspense fallback={<EsqueletoDePantalla tipo={ESQUELETO_DE[pathname] || "tabla"} />}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                creators={creators}
                onNewTicket={() => setModalOpen(true)}
                ticketsPendientes={pendingCount}
                puedeValidar={canValidate}
                cargando={loading}
                fallo={networkError || Boolean(error)}
                onReintentar={() => loadData()}
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={PRESUPUESTOS_ROLES}>
                {networkError ? (
                  <LoadingScreen isOffline onRetry={loadData} />
                ) : loading ? (
                  <EsqueletoDePantalla tipo="dashboard" />
                ) : (
                  <Dashboard
                    kpi={kpi}
                    dateRange={dateRange}
                    onDateRangeChange={(start, end) =>
                      setDateRange({ start, end })
                    }
                  />
                )}
              </ProtectedRoute>
            }
          />
          <Route
            path="/creadores"
            element={
              <ProtectedRoute roles={PRESUPUESTOS_ROLES}>
                {networkError ? (
                  <LoadingScreen isOffline onRetry={loadData} />
                ) : loading ? (
                  <EsqueletoDePantalla tipo="creadores" />
                ) : (
                  <CreatorList creators={creators} />
                )}
              </ProtectedRoute>
            }
          />
          <Route
            path="/gastos"
            element={
              <ProtectedRoute roles={TICKETS_ROLES}>
                {/* Con `loading`, un ticket nuevo desde el menú remonta la lista y aparece. */}
                {networkError ? (
                  <LoadingScreen isOffline onRetry={loadData} />
                ) : loading ? (
                  <EsqueletoDePantalla tipo="gastos" />
                ) : (
                  <GastosPage brands={brands} onChange={() => loadData({ silent: true })} />
                )}
              </ProtectedRoute>
            }
          />
          {/* Pantallas que «Gastos» sustituyó: siguen en favoritos y en correos ya enviados. */}
          <Route path="/transacciones" element={<IrAGastos ver="tickets" />} />
          <Route path="/gastos-generales" element={<IrAGastos />} />
          <Route path="/todos-los-gastos" element={<IrAGastos />} />
          <Route
            path="/administracion"
            element={
              <ProtectedRoute roles={ADMINISTRACION_ROLES}>
                {networkError ? (
                  <LoadingScreen isOffline onRetry={loadData} />
                ) : loading ? (
                  <EsqueletoDePantalla tipo="administracion" />
                ) : (
                  <AdminView
                    creators={creators}
                    brands={brands}
                    onChange={() => loadData({ silent: true })}
                  />
                )}
              </ProtectedRoute>
            }
          />
          <Route
            path="/validacion"
            element={
              <ProtectedRoute roles={ADMIN_ROLES} allow={canValidate}>
                <ValidationQueue onChange={() => loadData({ silent: true })} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/administracion-sistema"
            element={
              <ProtectedRoute roles={SUPERADMIN_ONLY} allow={puedeAdministrarUsuarios(user)}>
                {networkError ? (
                  <LoadingScreen isOffline onRetry={loadData} />
                ) : loading ? (
                  <EsqueletoDePantalla tipo="administracion" />
                ) : (
                  <SystemAdminPage
                    creators={creators}
                    onCreatorsChange={() => loadData({ silent: true })}
                  />
                )}
              </ProtectedRoute>
            }
          />
          <Route
            path="/auditoria"
            element={
              <ProtectedRoute roles={SUPERADMIN_ONLY}>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
      </MarcoDePagina>

      <BarraMovil
        modulo="presupuestos"
        menuAbierto={mobileMenuOpen}
        onMenu={() => setMobileMenuOpen((v) => !v)}
        onCerrarMenu={() => setMobileMenuOpen(false)}
        onTicket={() => setModalOpen(true)}
        insignias={{ validacion: pendingCount }}
      />

      {modalOpen && (
        <UploadTicketModal
          creators={creators}
          brands={brands}
          onClose={() => setModalOpen(false)}
          onSuccess={handleTicketCreated}
        />
      )}
    </div>
  );
}
