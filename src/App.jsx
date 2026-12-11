import React, { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import NetworkStatus from './components/NetworkStatus';
import FarewellHost from './components/FarewellHost';
import { LogoMark } from './components/brand/Logo';

import { lazyWithRetry } from './utils/lazyWithRetry';
import { prefetchWhenIdle } from './utils/prefetch';
import { Suspense } from 'react';

// Lazy loading sécurisé pour empêcher les erreurs "ChunkLoadError" de Vercel
const Login = lazyWithRetry(() => import('./pages/Login'));
const Register = lazyWithRetry(() => import('./pages/Register'));
const MerchantDashboard = lazyWithRetry(() => import('./pages/MerchantDashboard'));
const PublicShop = lazyWithRetry(() => import('./pages/PublicShop'));
const DriverDashboard = lazyWithRetry(() => import('./pages/DriverDashboard'));
const DriverLauncher = lazyWithRetry(() => import('./pages/DriverLauncher'));
const Landing = lazyWithRetry(() => import('./pages/Landing'));
const AdminDashboard = lazyWithRetry(() => import('./pages/AdminDashboard'));
const Directory = lazyWithRetry(() => import('./pages/Directory'));
const ResetPassword = lazyWithRetry(() => import('./pages/ResetPassword'));
const AppReturn = lazyWithRetry(() => import('./pages/AppReturn'));
const NotFound = lazyWithRetry(() => import('./pages/NotFound'));
const AdminMfaGate = lazyWithRetry(() => import('./components/admin/AdminMfaGate'));

// Écran de chargement aux couleurs de la marque. Espaces sombres (tableau de bord, administration,
// livreurs) : fond de nuit, pour ne pas faire clignoter un écran clair avant la page.
const DARK_PATHS = /^\/(dashboard|admin|livreur)(\/|$)/;
const PageLoader = ({ dark = typeof window !== 'undefined' && DARK_PATHS.test(window.location.pathname) }) => (dark ? (
  <div className="flex min-h-screen items-center justify-center bg-[#07061a] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(106,88,232,0.28),transparent_70%)]" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-5">
      <span className="relative flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-[#f6c768] [animation-duration:1.1s]" />
        <LogoMark className="h-8 w-8" onDark />
      </span>
      <p className="text-sm font-medium text-white/55">Chargement…</p>
    </div>
  </div>
) : (
  <div className="flex min-h-screen items-center justify-center bg-[#f7f6f2]" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-4">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-brand-600/20 border-t-brand-600" />
      <p className="text-sm font-medium text-slate-500">Chargement…</p>
    </div>
  </div>
));

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { user, isAdmin, loading } = useAuth();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin" replace />;

  return children;
};

// Admin Route wrapper
const AdminRoute = ({ children }) => {
  const { user, isAdmin, loading } = useAuth();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  return children;
};


// Changement de page : retour en haut, fondu doux (sauf au premier affichage, pour ne pas
// retarder l'accueil), et préchargement des pages probables depuis l'accueil (connexion, inscription, annuaire).
function PageTransition({ children }) {
  const { pathname } = useLocation();
  const firstRender = useRef(true);

  useEffect(() => {
    if (!firstRender.current) window.scrollTo(0, 0);
    firstRender.current = false;
  }, [pathname]);

  useEffect(() => {
    if (window.location.pathname === '/') prefetchWhenIdle('login', 'register', 'directory');
  }, []);

  return (
    // Fondu d'opacité seulement : une transformation casserait les éléments fixes des pages.
    <motion.div key={pathname} initial={firstRender.current ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
      {children}
    </motion.div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <ErrorBoundary>
          <NetworkStatus />
          <FarewellHost />
          <PageTransition>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/boutiques" element={<Directory />} />
                <Route path="/nouveau-mot-de-passe" element={<ResetPassword />} />
                <Route path="/retour-app" element={<AppReturn />} />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <MerchantDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminMfaGate>
                        <AdminDashboard />
                      </AdminMfaGate>
                    </AdminRoute>
                  }
                />

                <Route path="/boutique/:shopName" element={<PublicShop />} />
                <Route path="/livreur" element={<DriverLauncher />} />
                <Route path="/livreur/:shopName" element={<DriverDashboard />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </PageTransition>
        </ErrorBoundary>
      </Router>
    </AuthProvider>
  );
}
