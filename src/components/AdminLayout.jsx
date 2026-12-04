import React, { useCallback, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  House,
  LogOut,
  Menu,
  PackageOpen,
  Search,
  Settings,
  ShoppingCart,
  UsersRound,
  WalletCards,
  X
} from 'lucide-react';
import { logoutAdmin } from '../services/adminAuth';
import '../styles/admin.css';

const navigation = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: House },
  { label: 'Product Catalogue', to: '/admin/products', icon: PackageOpen },
  { label: 'Price Management', to: '/admin/dashboard#price-management', icon: WalletCards, anchor: true },
  { label: 'Order Management', to: '/admin/orders', icon: ShoppingCart },
  { label: 'Customer Management', to: '/admin/customers', icon: UsersRound },
  { label: 'Inventory & Stock', icon: Boxes, unavailable: true },
  { label: 'Reports & Analytics', icon: BarChart3, unavailable: true },
  { label: 'Settings', icon: Settings, unavailable: true }
];

export default function AdminLayout({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const content = useRef(null);
  const mobileMenu = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const focusMobileClose = useCallback((button) => button?.focus(), []);
  const pageTitle = location.pathname === '/admin/dashboard' && location.hash === '#price-management'
    ? 'Price Management'
    : navigation.find((item) => item.to === location.pathname)?.label || 'Admin';
  const searchTarget = location.pathname === '/admin/orders'
    ? 'orders'
    : location.pathname === '/admin/customers'
      ? 'customers'
      : location.pathname === '/admin/products'
        ? 'products'
        : '';

  function closeMenu() {
    setMenuOpen(false);
    mobileMenu.current?.focus();
  }

  const isActive = (item) => {
    if (item.unavailable) return false;
    if (item.anchor) return location.pathname === '/admin/dashboard' && location.hash === '#price-management';
    return item.to === location.pathname && !(location.pathname === '/admin/dashboard' && location.hash === '#price-management');
  };

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logoutAdmin();
      navigate('/admin/login', { replace: true });
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Unable to sign out.');
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebar = (
    <>
      <Link to="/admin/dashboard" onClick={() => setMenuOpen(false)} className="admin-sidebar-brand" aria-label="NS SOANS INDIAN FARM admin home">
        <img src="/logo-white.svg" alt="NS SOANS INDIAN FARM" />
      </Link>
      <nav className="admin-sidebar-nav" aria-label="Admin navigation">
        {navigation.map((item) => {
          const { label, to, icon: Icon, unavailable } = item;
          const active = isActive(item);
          if (unavailable) {
            return (
              <span key={label} className="admin-nav-item admin-nav-item-disabled" aria-disabled="true" title={`${label} is not available in this application`}>
                <Icon size={23} aria-hidden="true" />
                <span>{label}</span>
                <span className="sr-only">Unavailable</span>
              </span>
            );
          }
          return (
            <Link
              key={label}
              to={to}
              onClick={() => setMenuOpen(false)}
              className={`admin-nav-item${active ? ' admin-nav-item-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={23} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
        <button type="button" className="admin-nav-item admin-logout" onClick={handleLogout} disabled={loggingOut}>
          <LogOut size={23} aria-hidden="true" />
          <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
        </button>
        {logoutError && <p role="alert" className="admin-logout-error">{logoutError}</p>}
      </nav>
      <div className="admin-sidebar-art" aria-hidden="true" />
    </>
  );

  return (
    <div className={`admin-app-shell${sidebarCollapsed ? ' admin-sidebar-collapsed' : ''}`}>
      <aside className="admin-sidebar admin-sidebar-desktop" id="admin-sidebar">{sidebar}</aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-menu-toggle admin-desktop-menu"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={`${sidebarCollapsed ? 'Show' : 'Hide'} admin navigation`}
            aria-controls="admin-sidebar"
            aria-expanded={!sidebarCollapsed}
          >
            <Menu aria-hidden="true" />
          </button>
          <button
            ref={mobileMenu}
            type="button"
            className="admin-menu-toggle admin-mobile-menu"
            onClick={() => setMenuOpen(true)}
            aria-label="Open admin navigation"
            aria-expanded={menuOpen}
          >
            <Menu aria-hidden="true" />
          </button>
          {searchTarget ? (
            <button type="button" className="admin-topbar-search" onClick={() => content.current?.querySelector('input[type="search"]')?.focus()}>
              <Search size={20} aria-hidden="true" /> Search {searchTarget}…
            </button>
          ) : <strong className="admin-topbar-title">{pageTitle}</strong>}
          <div className="admin-account"><span aria-hidden="true">A</span> Admin</div>
        </header>
        <main ref={content} className="admin-page-content">{children}</main>
      </div>

      {menuOpen && (
        <div className="admin-mobile-overlay" onClick={closeMenu}>
          <aside className="admin-sidebar admin-sidebar-mobile" aria-label="Mobile admin navigation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.key === 'Escape' && closeMenu()}>
            <button type="button" ref={focusMobileClose} className="admin-mobile-close" onClick={closeMenu} aria-label="Close admin navigation">
              <X size={20} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
    </div>
  );
}
