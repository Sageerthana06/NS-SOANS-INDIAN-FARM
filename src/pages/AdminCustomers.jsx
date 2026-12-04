import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Filter, Search, ShoppingCart, UserCheck, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { AdminDateRange, AdminManagementBanner, AdminRecordsTable, AdminStatCard, AdminStatusBadge } from '../components/AdminManagement';
import { getAdminCustomer, listAdminCustomers } from '../services/adminCustomers';

const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatDate = (value) => value ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—';
const fullName = (customer) => `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Customer';
const columns = ['Customer', 'Phone', 'Email', 'Registration', 'Total Orders', 'Total Purchase', 'Last Order', 'Actions'];

export default function AdminCustomers() {
  const [filters, setFilters] = useState({ search: '', from: '', to: '', activity: 'ALL' });
  const [appliedFilters, setAppliedFilters] = useState({ search: '', from: '', to: '', activity: 'ALL' });
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const profileHeading = useRef(null);

  const query = useMemo(() => ({
    search: appliedFilters.search.trim(),
    from: appliedFilters.from ? `${appliedFilters.from}T00:00:00.000Z` : '',
    to: appliedFilters.to ? `${appliedFilters.to}T23:59:59.999Z` : '',
    activity: appliedFilters.activity
  }), [appliedFilters]);
  const hasActiveFilters = Boolean(
    appliedFilters.search.trim() || appliedFilters.from || appliedFilters.to || appliedFilters.activity !== 'ALL'
  );
  const emptyMessage = error
    ? 'Customer results are unavailable until the service recovers.'
    : hasActiveFilters
      ? 'No saved customers match these filters.'
      : 'No saved checkout customers yet.';

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listAdminCustomers(query);
      setCustomers(result.customers);
      setStats(result.stats);
    } catch (requestError) {
      setCustomers([]);
      setStats(null);
      setError(requestError.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    profileHeading.current?.focus();
  }, [selected]);

  async function openCustomer(customerId) {
    setDetailLoading(true);
    setError('');
    try {
      setSelected(await getAdminCustomer(customerId));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load customer details.');
    } finally {
      setDetailLoading(false);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setAppliedFilters(filters);
  }

  function resetFilters() {
    const reset = { search: '', from: '', to: '', activity: 'ALL' };
    setFilters(reset);
    setAppliedFilters(reset);
  }

  const rows = customers.map((customer) => ({
    key: customer.id,
    cells: [
      <><strong>{fullName(customer)}</strong><small>First order {formatDate(customer.firstOrderAt)}</small></>,
      customer.phone || '—',
      customer.email || '—',
      <span className="admin-muted">Not collected</span>,
      customer.totalOrders,
      <strong>{formatMoney(customer.totalPurchaseAmount)}</strong>,
      formatDate(customer.lastOrderAt),
      <button type="button" className="admin-table-action" onClick={() => openCustomer(customer.id)} aria-label={`View customer ${fullName(customer)}`}><Eye size={16} aria-hidden="true" /> View</button>
    ]
  }));

  return (
    <div className="admin-content-wrap">
      <AdminManagementBanner title="Customer Management" subtitle="View customer profiles and order history" icon={UsersRound} onRefresh={loadCustomers} loading={loading} />

      <section className="admin-stats-grid admin-customer-stats" aria-label="Customer statistics">
        <AdminStatCard label="Total Customers" count={stats?.totalCustomers} note="Unique checkout emails" icon={UsersRound} tone="olive" />
        <AdminStatCard label="New Customers" count={stats?.newCustomers} note="First order in the past 30 days" icon={UserRoundPlus} tone="amber" />
        <AdminStatCard label="Active Customers" count={stats?.activeCustomers} note="Non-cancelled order in the past 30 days" icon={UserCheck} tone="green" />
        <AdminStatCard label="Total Customer Orders" count={stats?.totalCustomerOrders} icon={ShoppingCart} tone="mint" />
      </section>

      <form className="admin-filter-panel" onSubmit={applyFilters}>
        <label className="admin-search-field">
          <span className="sr-only">Search customers</span>
          <Search size={21} aria-hidden="true" />
          <input
            value={filters.search}
            onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            placeholder="Search by Customer Name, Mobile or Email…"
            type="search"
          />
        </label>
        <label className="admin-filter-select">
          <span className="sr-only">Order activity</span>
          <select value={filters.activity} onChange={(event) => setFilters({ ...filters, activity: event.target.value })}>
            <option value="ALL">All customers</option>
            <option value="RECENT">Ordered in past 30 days</option>
          </select>
        </label>
        <AdminDateRange from={filters.from} to={filters.to} fieldLabel="First order" onChange={(field, value) => setFilters({ ...filters, [field]: value })} />
        <button type="submit" className="admin-primary-button admin-apply-filters"><Filter size={20} aria-hidden="true" /> Apply Filters</button>
        <div className="admin-filter-tools">
          <button type="button" className="admin-filter-reset" onClick={resetFilters}><X size={14} aria-hidden="true" /> Reset</button>
        </div>
      </form>

      {error && <p role="alert" className="admin-alert admin-alert-error">{error}</p>}

      <AdminRecordsTable columns={columns} rows={rows} loading={loading} name="customers" emptyMessage={emptyMessage} />

      {detailLoading && <p role="status" className="admin-alert">Loading customer profile…</p>}
      {selected && (
        <section className="admin-customer-profile" aria-label={`Customer profile for ${fullName(selected)}`}>
          <div className="admin-customer-profile-heading">
            <div><span className="admin-eyebrow">CUSTOMER PROFILE</span><h2 ref={profileHeading} tabIndex={-1}>{fullName(selected)}</h2></div>
            <button type="button" className="admin-secondary-button" onClick={() => setSelected(null)}><X size={15} /> Close profile</button>
          </div>
          <div className="admin-profile-grid">
            <article><h3>Contact details</h3><p><strong>Phone</strong>{selected.phone || 'Not available'}</p><p><strong>Email</strong>{selected.email || 'Not available'}</p></article>
            <article><h3>Delivery address</h3><p>{[selected.address, selected.city, selected.state, selected.postalCode, selected.country].filter(Boolean).join(', ') || 'No saved address'}</p></article>
            <article><h3>Order summary</h3><p><strong>Total orders</strong>{selected.totalOrders}</p><p><strong>Total purchase amount</strong>{formatMoney(selected.totalPurchaseAmount)}</p><p><strong>Registration date</strong>Not collected at checkout</p><p><strong>First order</strong>{formatDate(selected.firstOrderAt)}</p><p><strong>Last order</strong>{formatDate(selected.lastOrderAt)}</p></article>
          </div>
          <div className="admin-customer-orders-heading">
            <h3>Previous orders & activity</h3>
            <Link className="admin-table-action" to={`/admin/orders?search=${encodeURIComponent(selected.email || selected.phone)}`}>View all customer orders</Link>
          </div>
          <div className="admin-customer-order-list">
            {selected.orders.map((order) => (
              <article key={order.orderNumber}>
                <div className="admin-customer-order-header">
                  <div><strong>{order.orderNumber}</strong><time>{new Date(order.createdAt).toLocaleString()}</time></div>
                  <AdminStatusBadge value={order.status} />
                  <strong>{formatMoney(order.totalAmount)}</strong>
                  <Link to={`/admin/orders?search=${encodeURIComponent(order.orderNumber)}`} className="admin-table-action">Order details</Link>
                </div>
                <ul>{order.items.map((item) => <li key={item.id}>{item.name} · {item.weight} × {item.quantity} · {formatMoney(item.unitPrice)} each</li>)}</ul>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
