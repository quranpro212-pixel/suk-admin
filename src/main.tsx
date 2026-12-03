import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from 'sonner';
import './index.css';
import { RequireAdmin } from './layout/app-shell';
import { ApiError } from './lib/errors';
import { AdminAuthProvider } from './lib/auth';
import { AdminsPage } from './pages/admins';
import { AuditLogPage } from './pages/audit-log';
import { CategoriesPage } from './pages/categories';
import { LoginPage } from './pages/login';
import { NotFoundPage } from './pages/not-found';
import { OverviewPage } from './pages/overview';
import { PaymentsPage } from './pages/payments';
import { ProductsPage } from './pages/products';
import { ReportsPage } from './pages/reports';
import { SecurityPage } from './pages/security';
import { UserDetailPage } from './pages/user-detail';
import { UsersPage } from './pages/users';
import { VerificationsPage } from './pages/verifications';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});

// Created once, outside React (per the React Router data-mode docs).
const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <RequireAdmin />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'verifications', element: <VerificationsPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'users/:id', element: <UserDetailPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'payments', element: <PaymentsPage /> },
      { path: 'admins', element: <AdminsPage /> },
      { path: 'audit-log', element: <AuditLogPage /> },
      { path: 'security', element: <SecurityPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <RouterProvider router={router} />
      </AdminAuthProvider>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  </StrictMode>,
);
