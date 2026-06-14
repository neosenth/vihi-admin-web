import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAction, RequireAuth } from '@/routes/shared/guards';
import { NotFound } from '@/routes/shared/not-found';
import { PageSkeleton } from '@/routes/shared/page-skeleton';
import { LoginPage } from '@/routes/login/login-page';
import type { Action } from '@/lib/auth';

// Lazy-load each page so heavy deps (Recharts, hls.js) only load with their route.
const OverviewPage = lazy(() => import('@/routes/overview/overview-page').then((m) => ({ default: m.OverviewPage })));
const UsersPage = lazy(() => import('@/routes/users/users-page').then((m) => ({ default: m.UsersPage })));
const ContentPage = lazy(() => import('@/routes/content/content-page').then((m) => ({ default: m.ContentPage })));
const GigsPage = lazy(() => import('@/routes/gigs/gigs-page').then((m) => ({ default: m.GigsPage })));
const VerificationPage = lazy(() => import('@/routes/verification/verification-page').then((m) => ({ default: m.VerificationPage })));
const VerificationUserPage = lazy(() =>
  import('@/routes/verification/verification-user-page').then((m) => ({ default: m.VerificationUserPage })),
);
const StaffPage = lazy(() => import('@/routes/staff/staff-page').then((m) => ({ default: m.StaffPage })));
const AppUpdatePage = lazy(() => import('@/routes/app-update/app-update-page').then((m) => ({ default: m.AppUpdatePage })));

function page(action: Action, node: ReactNode) {
  return (
    <RequireAction action={action}>
      <Suspense fallback={<PageSkeleton />}>{node}</Suspense>
    </RequireAction>
  );
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: 'overview', element: page('metrics.view', <OverviewPage />) },
      { path: 'users', element: page('users.view', <UsersPage />) },
      { path: 'content', element: page('content.view', <ContentPage />) },
      { path: 'gigs', element: page('gigs.view', <GigsPage />) },
      { path: 'verification', element: page('verification.view', <VerificationPage />) },
      { path: 'verification/users/:userId', element: page('verification.view', <VerificationUserPage />) },
      { path: 'staff', element: page('staff.manage', <StaffPage />) },
      { path: 'app-update', element: page('appUpdate.manage', <AppUpdatePage />) },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);
