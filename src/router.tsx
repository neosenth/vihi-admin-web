import { Suspense, type ReactNode } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAction, RequireAuth } from '@/routes/shared/guards';
import { NotFound } from '@/routes/shared/not-found';
import { PageSkeleton } from '@/routes/shared/page-skeleton';
import { RouteErrorBoundary } from '@/routes/shared/route-error';
import { LoginPage } from '@/routes/login/login-page';
import { lazyWithReload } from '@/lib/lazy';
import type { Action } from '@/lib/auth';

// Lazy-load each page so heavy deps (Recharts, hls.js) only load with their route.
// lazyWithReload auto-recovers when a stale tab requests a chunk a new deploy replaced.
const OverviewPage = lazyWithReload('overview', () => import('@/routes/overview/overview-page').then((m) => ({ default: m.OverviewPage })));
const GuestFunnelPage = lazyWithReload('guest-funnel', () => import('@/routes/guest-funnel/guest-funnel-page').then((m) => ({ default: m.GuestFunnelPage })));
const UsersPage = lazyWithReload('users', () => import('@/routes/users/users-page').then((m) => ({ default: m.UsersPage })));
const ContentPage = lazyWithReload('content', () => import('@/routes/content/content-page').then((m) => ({ default: m.ContentPage })));
const PaymentsPage = lazyWithReload('payments', () => import('@/routes/payments/payments-page').then((m) => ({ default: m.PaymentsPage })));
const DisputesPage = lazyWithReload('disputes', () => import('@/routes/disputes/disputes-page').then((m) => ({ default: m.DisputesPage })));
const VerificationPage = lazyWithReload('verification', () => import('@/routes/verification/verification-page').then((m) => ({ default: m.VerificationPage })));
const VerificationUserPage = lazyWithReload('verification-user', () =>
  import('@/routes/verification/verification-user-page').then((m) => ({ default: m.VerificationUserPage })),
);
const CatalogPage = lazyWithReload('catalog', () => import('@/routes/catalog/catalog-page').then((m) => ({ default: m.CatalogPage })));
const BannersPage = lazyWithReload('banners', () => import('@/routes/catalog/banners-page').then((m) => ({ default: m.BannersPage })));
const CitiesPage = lazyWithReload('cities', () => import('@/routes/catalog/cities-page').then((m) => ({ default: m.CitiesPage })));
const ProvidersPage = lazyWithReload('providers', () => import('@/routes/providers/providers-page').then((m) => ({ default: m.ProvidersPage })));
const StaffPage = lazyWithReload('staff', () => import('@/routes/staff/staff-page').then((m) => ({ default: m.StaffPage })));
const AppUpdatePage = lazyWithReload('app-update', () => import('@/routes/app-update/app-update-page').then((m) => ({ default: m.AppUpdatePage })));

function page(action: Action, node: ReactNode) {
  return (
    <RequireAction action={action}>
      <Suspense fallback={<PageSkeleton />}>{node}</Suspense>
    </RequireAction>
  );
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorBoundary /> },
  {
    path: '/',
    errorElement: <RouteErrorBoundary />,
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: 'overview', element: page('metrics.view', <OverviewPage />) },
      { path: 'guest-funnel', element: page('metrics.view', <GuestFunnelPage />) },
      { path: 'users', element: page('users.view', <UsersPage />) },
      { path: 'content', element: page('content.view', <ContentPage />) },
      { path: 'payments', element: page('payments.view', <PaymentsPage />) },
      { path: 'disputes', element: page('payments.view', <DisputesPage />) },
      { path: 'verification', element: page('verification.view', <VerificationPage />) },
      { path: 'verification/users/:userId', element: page('verification.view', <VerificationUserPage />) },
      { path: 'catalog', element: page('catalog.view', <CatalogPage />) },
      { path: 'banners', element: page('catalog.view', <BannersPage />) },
      { path: 'cities', element: page('catalog.view', <CitiesPage />) },
      { path: 'providers', element: page('providers.view', <ProvidersPage />) },
      { path: 'staff', element: page('staff.manage', <StaffPage />) },
      { path: 'app-update', element: page('appUpdate.manage', <AppUpdatePage />) },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
