import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './stores/authStore';
import type { UserRole } from '@carebridge/shared-types';

import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { VerifyEmailPage } from './features/auth/VerifyEmailPage';
import { ForgotResetPasswordPage } from './features/auth/ForgotResetPasswordPage';
import { OAuthCallbackPage } from './features/auth/OAuthCallbackPage';
import { LandingPlatformPage } from './features/platform/LandingPlatformPage';
import { ProviderProfilePage } from './features/platform/ProviderProfilePage';
import { PatientDashboardPage } from './features/patient/PatientDashboardPage';
import { BookingNewPage } from './features/patient/BookingNewPage';
import { BookingTrackingPage } from './features/patient/BookingTrackingPage';
import { NurseDashboardPage } from './features/nurse/NurseDashboardPage';
import { NurseProfilePage } from './features/nurse/NurseProfilePage';
import { AgencyDashboardPage } from './features/agency/AgencyDashboardPage';
import { AgencyRosterPage } from './features/agency/AgencyRosterPage';
import { AdminDashboardPage } from './features/admin/AdminDashboardPage';
import { AdminBookingsPage } from './features/admin/AdminBookingsPage';
import { AdminAuditLogsPage } from './features/admin/AdminAuditLogsPage';
import { AdminHealthSecurityPage } from './features/admin/AdminHealthSecurityPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public & Platform */}
          <Route path="/" element={<LandingPlatformPage />} />
          <Route path="/platform" element={<LandingPlatformPage />} />
          {/* Old address, kept so bookmarks still work */}
          <Route path="/marketplace" element={<Navigate to="/platform" replace />} />
          <Route path="/services" element={<LandingPlatformPage />} />
          <Route path="/nurses/:id" element={<ProviderProfilePage />} />
          <Route path="/agencies/:id" element={<ProviderProfilePage />} />

          {/* Auth */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />
          <Route path="/reset-password" element={<ForgotResetPasswordPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />

          {/* Patient Portal */}
          <Route
            path="/patient/dashboard"
            element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <PatientDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/new"
            element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <BookingNewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingId"
            element={
              <ProtectedRoute>
                <BookingTrackingPage />
              </ProtectedRoute>
            }
          />

          {/* Nurse Portal */}
          <Route
            path="/nurse/dashboard"
            element={
              <ProtectedRoute allowedRoles={['INDEPENDENT_NURSE']}>
                <NurseDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nurse/profile"
            element={
              <ProtectedRoute allowedRoles={['INDEPENDENT_NURSE']}>
                <NurseProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Agency Portal */}
          <Route
            path="/agency/dashboard"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency/roster"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyRosterPage />
              </ProtectedRoute>
            }
          />

          {/* Admin Portal */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute
                allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}
              >
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <ProtectedRoute
                allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}
              >
                <AdminBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit"
            element={
              <ProtectedRoute
                allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}
              >
                <AdminAuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/health"
            element={
              <ProtectedRoute
                allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}
              >
                <AdminHealthSecurityPage />
              </ProtectedRoute>
            }
          />
          {/* Addresses used by the navigation menus and post-login redirect */}
          <Route path="/agencies" element={<LandingPlatformPage />} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <PatientDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nurse"
            element={
              <ProtectedRoute allowedRoles={['INDEPENDENT_NURSE']}>
                <NurseDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nurse/bookings"
            element={
              <ProtectedRoute allowedRoles={['INDEPENDENT_NURSE']}>
                <NurseDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nurse/credentials"
            element={
              <ProtectedRoute allowedRoles={['INDEPENDENT_NURSE']}>
                <NurseDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency/bookings"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency/nurses"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyRosterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agency/profile"
            element={
              <ProtectedRoute allowedRoles={['AGENCY_OWNER', 'AGENCY_STAFF']}>
                <AgencyRosterPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/security"
            element={
              <ProtectedRoute allowedRoles={['PLATFORM_ADMIN', 'FINANCE_ADMIN', 'AUDIT_ADMIN', 'SECURITY_ADMIN']}>
                <AdminHealthSecurityPage />
              </ProtectedRoute>
            }
          />


          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
