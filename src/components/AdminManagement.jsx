import React from 'react';
import { CalendarDays, ChevronDown, CircleCheck, CircleX, Clock3, Cog, RefreshCw, Truck } from 'lucide-react';

const statusIcons = {
  PENDING: Clock3,
  CONFIRMED: Cog,
  PROCESSING: Cog,
  SHIPPED: Truck,
  DELIVERED: CircleCheck,
  PAID: CircleCheck,
  CANCELLED: CircleX,
  FAILED: CircleX
};

export function AdminManagementBanner({ title, subtitle, icon: Icon, onRefresh, loading }) {
  return (
    <header className="admin-page-heading admin-management-banner">
      <span className="admin-banner-icon"><Icon aria-hidden="true" /></span>
      <div className="admin-banner-copy"><h1>{title}</h1><p>{subtitle}</p></div>
      <button type="button" className="admin-banner-refresh" onClick={onRefresh} disabled={loading} title="Refresh" aria-label="Refresh">
        <RefreshCw size={19} aria-hidden="true" />
      </button>
    </header>
  );
}

export function AdminStatCard({ label, count, icon: Icon, tone, note }) {
  return (
    <article className="admin-stat-card">
      <div className={`admin-stat-icon admin-tone-${tone}`}><Icon aria-hidden="true" /></div>
      <div>
        <p>{label}</p>
        <strong>{count ?? '—'}</strong>
        {note && <small>{note}</small>}
      </div>
    </article>
  );
}

export function AdminStatusBadge({ value }) {
  const Icon = statusIcons[value];
  return (
    <span className={`admin-status-badge admin-status-${String(value || '').toLowerCase()}`}>
      {Icon && <Icon size={15} aria-hidden="true" />}
      {String(value || '').replaceAll('_', ' ').toLowerCase()}
    </span>
  );
}

export function AdminFilterDisclosure({ label, icon: Icon, variant = '', children }) {
  return (
    <details className={`admin-filter-disclosure ${variant}`}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.preventDefault();
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary').focus();
        }
      }}
    >
      <summary><Icon size={18} aria-hidden="true" /><span>{label}</span><ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="admin-filter-options">{children}</div>
    </details>
  );
}

export function AdminDateRange({ from, to, onChange, fieldLabel }) {
  const label = from && to ? `${from} – ${to}` : from ? `From ${from}` : to ? `Until ${to}` : 'Date Range';
  return (
    <AdminFilterDisclosure label={label} icon={CalendarDays}>
      <label><span>{fieldLabel} from</span><input type="date" value={from} onChange={(event) => onChange('from', event.target.value)} /></label>
      <label><span>{fieldLabel} to</span><input type="date" value={to} onChange={(event) => onChange('to', event.target.value)} /></label>
    </AdminFilterDisclosure>
  );
}

export function AdminRecordsTable({ columns, rows, loading, name, emptyMessage }) {
  return (
    <section className="admin-data-panel" aria-label={`${name} results`}>
      <table className={`admin-data-table admin-${name}-table`} role="table" aria-label={name}>
        <thead role="rowgroup"><tr role="row">
          {columns.map((column) => <th key={column} scope="col" role="columnheader">{column}</th>)}
        </tr></thead>
        <tbody role="rowgroup">
          {!loading && rows.map(({ key, cells }) => (
            <tr key={key} role="row">
              {cells.map((cell, index) => (
                <td key={columns[index]} role="cell">
                  <span className="admin-mobile-cell-label" aria-hidden="true">{columns[index]}</span>
                  <div className="admin-cell-content">{cell}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {loading && <p className="admin-empty-state" role="status">Loading {name}…</p>}
      {!loading && rows.length === 0 && <p className="admin-empty-state">{emptyMessage}</p>}
      {!loading && rows.length > 0 && <p className="admin-table-footer">Showing {rows.length} {rows.length === 1 ? name.slice(0, -1) : name}</p>}
    </section>
  );
}
