import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { UserRole } from '@carebridge/shared-types';
import { useAuthStore } from '../../stores/authStore';
import { signOut } from '../../api/client';
import { Button } from '../ui/Button';

interface NavLinkItem {
  label: string;
  to: string;
}

const PUBLIC_NAV_LINKS: NavLinkItem[] = [
  { label: 'Marketplace', to: '/marketplace' },
  { label: 'Services', to: '/services' },
  { label: 'Agencies', to: '/agencies' },
];

function getPortalTarget(role: UserRole): { label: string; to: string } {
  switch (role) {
    case 'INDEPENDENT_NURSE':
      return { label: 'Nurse Portal', to: '/nurse' };
    case 'AGENCY_OWNER':
    case 'AGENCY_STAFF':
      return { label: 'Agency Portal', to: '/agency' };
    case 'PLATFORM_ADMIN':
    case 'FINANCE_ADMIN':
    case 'AUDIT_ADMIN':
    case 'SECURITY_ADMIN':
      return { label: 'Admin Portal', to: '/admin' };
    case 'PATIENT':
    default:
      return { label: 'My Bookings', to: '/bookings' };
  }
}

function formatRoleLabel(role: UserRole): string {
  return role
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function TopNavBar() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    }
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setUserMenuOpen(false);
    setMobileOpen(false);
    navigate('/login');
  };

  const portalTarget = user ? getPortalTarget(user.role) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E8492] text-white shadow-sm">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#1E3C66]">
              Care<span className="text-[#0E8492]">Bridge</span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
                    isActive
                      ? 'bg-[#EFFCFC] text-[#0F6976]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated && user && portalTarget ? (
            <div className="flex items-center gap-3" ref={menuRef}>
              <Link
                to={portalTarget.to}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFFCFC] px-3 py-2 text-sm font-medium text-[#0F6976] hover:bg-[#D6F6F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>{portalTarget.label}</span>
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3C66] text-xs font-semibold text-white">
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                  <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    aria-label="User menu"
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                  >
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {user.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        <ShieldCheck className="h-3 w-3 text-[#0E8492]" aria-hidden="true" />
                        {formatRoleLabel(user.role)}
                      </span>
                    </div>

                    <Link
                      to={portalTarget.to}
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      <UserIcon className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>{portalTarget.label}</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/login')}
              >
                Sign In
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/register')}
              >
                Register
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-primary-nav"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
        >
          {mobileOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Menu className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-primary-nav"
          className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-3 py-2.5 text-sm font-medium',
                    isActive
                      ? 'bg-[#EFFCFC] text-[#0F6976]'
                      : 'text-slate-700 hover:bg-slate-100',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 border-t border-slate-200 pt-4">
            {isAuthenticated && user && portalTarget ? (
              <div className="space-y-2">
                <div className="px-3 py-1">
                  <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
                  <p className="text-xs text-slate-500">{formatRoleLabel(user.role)}</p>
                </div>
                <Link
                  to={portalTarget.to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg bg-[#EFFCFC] px-3 py-2.5 text-sm font-medium text-[#0F6976]"
                >
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  <span>{portalTarget.label}</span>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  onClick={() => void handleSignOut()}
                  leftIcon={<LogOut className="h-4 w-4" />}
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  fullWidth
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/login');
                  }}
                >
                  Sign In
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/register');
                  }}
                >
                  Register
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default TopNavBar;
