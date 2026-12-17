import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  ClipboardCheck,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '@carebridge/shared-types';
import { useAuthStore } from '../../stores/authStore';
import { signOut } from '../../api/client';

export type PortalType = 'nurse' | 'agency' | 'admin';

export interface PortalNavItem {
  label: string;
  to: string;
  icon?: ReactNode;
  end?: boolean;
}

export interface PortalLayoutProps {
  portalType?: PortalType;
  navItems?: PortalNavItem[];
  title?: string;
  subtitle?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

const DEFAULT_PORTAL_NAV: Record<PortalType, PortalNavItem[]> = {
  nurse: [
    {
      label: 'Overview',
      to: '/nurse',
      end: true,
      icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Bookings & Shifts',
      to: '/nurse/bookings',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Credentials & License',
      to: '/nurse/credentials',
      icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Availability & Rates',
      to: '/nurse/profile',
      icon: <Stethoscope className="h-4 w-4" aria-hidden="true" />,
    },
  ],
  agency: [
    {
      label: 'Agency Dashboard',
      to: '/agency',
      end: true,
      icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Nurse Roster',
      to: '/agency/nurses',
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Booking Assignments',
      to: '/agency/bookings',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Agency Profile',
      to: '/agency/profile',
      icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
    },
  ],
  admin: [
    {
      label: 'Governance Overview',
      to: '/admin',
      end: true,
      icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Verification Queue',
      to: '/admin/verifications',
      icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Bookings & Disputes',
      to: '/admin/bookings',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Audit Trail',
      to: '/admin/audit',
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: 'Security & Roles',
      to: '/admin/security',
      icon: <ShieldAlert className="h-4 w-4" aria-hidden="true" />,
    },
  ],
};

function inferPortalType(role?: UserRole): PortalType {
  if (role === 'AGENCY_OWNER' || role === 'AGENCY_STAFF') return 'agency';
  if (
    role === 'PLATFORM_ADMIN' ||
    role === 'FINANCE_ADMIN' ||
    role === 'AUDIT_ADMIN' ||
    role === 'SECURITY_ADMIN'
  ) {
    return 'admin';
  }
  return 'nurse';
}

const PORTAL_LABELS: Record<PortalType, string> = {
  nurse: 'Nurse Portal',
  agency: 'Agency Portal',
  admin: 'Admin Governance',
};

/** Splits '/admin/audit?tab=logs' or '/admin#users' into the path and the '?…' / '#…' part. */
function splitTarget(to: string) {
  const at = to.search(/[?#]/);
  return at === -1 ? { path: to, suffix: '' } : { path: to.slice(0, at), suffix: to.slice(at) };
}

export function PortalLayout({
  portalType,
  navItems,
  title,
  subtitle,
  headerActions,
  children,
}: PortalLayoutProps) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname, search, hash, key: locationKey } = useLocation();

  const resolvedPortal = portalType ?? inferPortalType(user?.role);
  const resolvedNavItems = navItems ?? DEFAULT_PORTAL_NAV[resolvedPortal];

  // Menu links such as /nurse/credentials or /admin#users point at a section of a page.
  useEffect(() => {
    const sectionId = hash.slice(1) || pathname.split('/')[2];
    if (!sectionId) {
      window.scrollTo(0, 0);
      return;
    }
    // The section appears only once its data has loaded, so keep looking for a few seconds.
    let attempts = 0;
    const timer = window.setInterval(() => {
      const section = document.getElementById(sectionId);
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (section || ++attempts > 30) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [locationKey, pathname, hash]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // An entry with a '?…' or '#…' part wins over the plain entry for the same page.
  const matchesSuffix = (to: string) => {
    const { path, suffix } = splitTarget(to);
    return suffix !== '' && pathname === path && (search === suffix || hash === suffix);
  };
  const isNavActive = (item: PortalNavItem) => {
    if (splitTarget(item.to).suffix) return matchesSuffix(item.to);
    const onPage = pathname === item.to || (!item.end && pathname.startsWith(`${item.to}/`));
    return onPage && !resolvedNavItems.some((other) => matchesSuffix(other.to));
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E8492] text-white">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <span className="font-display text-base font-bold text-[#1E3C66]">
              Care<span className="text-[#0E8492]">Bridge</span>
            </span>
            <p className="text-[11px] font-medium text-slate-500 leading-none">
              {PORTAL_LABELS[resolvedPortal]}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Portal sidebar navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {resolvedNavItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            aria-current={isNavActive(item) ? 'page' : undefined}
            onClick={() => setSidebarOpen(false)}
            className={[
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
              isNavActive(item)
                ? 'border-l-4 border-[#0E8492] bg-[#EFFCFC] text-[#0F6976]'
                : 'border-l-4 border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            ].join(' ')}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        {user && (
          <div className="mb-3 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E3C66] text-xs font-semibold text-white">
              {user.fullName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Link
            to="/platform"
            className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Care Platform
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      <a
        href="#portal-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#0E8492] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop 260px Sidebar */}
      <aside className="hidden lg:block lg:w-[260px] lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="truncate font-display text-lg sm:text-xl font-bold text-slate-900">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="truncate text-xs sm:text-sm text-slate-500">{subtitle}</p>
              )}
            </div>
          </div>

          {headerActions && (
            <div className="flex items-center gap-2 shrink-0">{headerActions}</div>
          )}
        </header>

        <main id="portal-main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default PortalLayout;
