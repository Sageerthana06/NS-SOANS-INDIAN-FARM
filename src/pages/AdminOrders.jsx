import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, CircleCheck, CircleX, Clock3, Cog, Eye, Filter, Search, ShieldCheck, ShoppingCart, SlidersHorizontal, Truck, X } from 'lucide-react';
import { AdminDateRange, AdminFilterDisclosure, AdminManagementBanner, AdminRecordsTable, AdminStatCard, AdminStatusBadge } from '../components/AdminManagement';
import {
  getAdminOrder,
  getAdminOrderStats,
  listAdminOrders,
  updateAdminOrderNote,
  updateAdminOrderStatus,
  updateAdminPaymentStatus,
  updateAdminOrderTracking
} from '../services/adminOrders';

const orderStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
const paymentStatuses = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'];
const columns = ['Order ID', 'Customer Details', 'Products', 'Total Amount', 'Payment Status', 'Order Status', 'Order Date', 'Actions'];
const orderDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const orderTime = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
const transitions = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: []
};
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const readable = (value) => String(value || '').replaceAll('_', ' ');
const summarizeTrackingEvent = (event) => {
  const fieldLabels = {
    courierName: 'Courier',
    trackingNumber: 'Tracking number',
    trackingUrl: 'Tracking URL',
    estimatedDeliveryDate: 'Estimated delivery'
  };
  try {
    const previous = JSON.parse(event.fromValue || '{}');
    const next = JSON.parse(event.toValue || '{}');
    const changes = Object.keys(next).map((field) => (
      `${fieldLabels[field] || field}: ${previous[field] || '—'} → ${next[field] || '—'}`
    ));
    return changes.length ? changes.join(' · ') : 'Tracking note added';
  } catch {
    return 'Shipment tracking change could not be decoded.';
  }
};
const actionLabel = (status) => ({
  CONFIRMED: 'Confirm order',
  PROCESSING: 'Mark as processing',
  SHIPPED: 'Mark as shipped',
  OUT_FOR_DELIVERY: 'Mark as out for delivery',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order'
}[status] || `Mark as ${readable(status).toLowerCase()}`);

export default function AdminOrders() {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [filters, setFilters] = useState({ search: initialSearch, status: '', paymentStatus: '', from: '', to: '' });
  const [appliedFilters, setAppliedFilters] = useState({ search: initialSearch, status: '', paymentStatus: '', from: '', to: '' });
  const [activeTab, setActiveTab] = useState('ALL');
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const [statusDraft, setStatusDraft] = useState('');
  const [paymentDraft, setPaymentDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [internalNoteDraft, setInternalNoteDraft] = useState('');
  const [trackingDraft, setTrackingDraft] = useState({ courierName: '', trackingNumber: '', estimatedDeliveryDate: '' });
  const [trackingNoteDraft, setTrackingNoteDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [notice, setNotice] = useState('');
  const detailHeading = useRef(null);
  const statusControl = useRef(null);
  const detailFocus = useRef(null);

  const queryFilters = useMemo(() => ({
    search: appliedFilters.search.trim(),
    status: appliedFilters.status,
    paymentStatus: appliedFilters.paymentStatus,
    from: appliedFilters.from ? `${appliedFilters.from}T00:00:00.000Z` : '',
    to: appliedFilters.to ? `${appliedFilters.to}T23:59:59.999Z` : ''
  }), [appliedFilters]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    setStatsError('');
    const [orderResult, statsResult] = await Promise.allSettled([
      listAdminOrders(queryFilters),
      getAdminOrderStats()
    ]);
    if (orderResult.status === 'fulfilled') setOrders(orderResult.value);
    else setError(orderResult.reason?.message || 'Unable to load orders.');
    if (statsResult.status === 'fulfilled') setStats(statsResult.value);
    else setStatsError(statsResult.reason?.message || 'Unable to load order statistics.');
    setLoading(false);
  }, [queryFilters]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    detailFocus.current?.current?.focus();
    detailFocus.current = null;
  }, [selected]);

  const openOrder = async (orderNumber, focusStatus = false) => {
    setError('');
    setNotice('');
    try {
      const order = await getAdminOrder(orderNumber);
      detailFocus.current = focusStatus ? statusControl : detailHeading;
      setSelected(order);
      setStatusDraft(order.status);
      setPaymentDraft(order.paymentStatus);
      setInternalNoteDraft(order.internalNote || '');
      setTrackingDraft({
        courierName: order.courierName || '',
        trackingNumber: order.trackingNumber || '',
        estimatedDeliveryDate: order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toISOString().slice(0, 10) : ''
      });
      setTrackingNoteDraft('');
      setNoteDraft('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load order details.');
    }
  };

  const runUpdate = async (operation, successMessage) => {
    if (!selected) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await operation(selected.orderNumber);
      setSelected(updated);
      setStatusDraft(updated.status);
      setPaymentDraft(updated.paymentStatus);
      setInternalNoteDraft(updated.internalNote || '');
      setTrackingDraft({
        courierName: updated.courierName || '',
        trackingNumber: updated.trackingNumber || '',
        estimatedDeliveryDate: updated.estimatedDeliveryDate ? new Date(updated.estimatedDeliveryDate).toISOString().slice(0, 10) : ''
      });
      setTrackingNoteDraft('');
      setNoteDraft('');
      setNotice(successMessage);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.message || 'Unable to save the order change.');
    } finally {
      setSaving(false);
    }
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    setActiveTab('ALL');
    setAppliedFilters(filters);
  };

  const resetFilters = () => {
    const reset = { search: '', status: '', paymentStatus: '', from: '', to: '' };
    setFilters(reset);
    setAppliedFilters(reset);
    setActiveTab('ALL');
  };

  const tabs = [
    { key: 'ALL', label: 'All Orders', cardLabel: 'Total Orders', count: stats?.totalOrders, icon: ShoppingCart, tone: 'olive' },
    { key: 'PENDING', label: 'Pending', cardLabel: 'Pending Orders', count: stats?.pendingOrders, icon: Clock3, tone: 'amber' },
    { key: 'PROCESSING', label: 'Processing', count: stats?.processingOrders, icon: Cog, tone: 'blue' },
    { key: 'SHIPPED', label: 'Shipped', count: stats?.shippedOrders, icon: Truck, tone: 'mint' },
    { key: 'OUT_FOR_DELIVERY', label: 'Out for delivery', count: stats?.outForDeliveryOrders, icon: Truck, tone: 'mint' },
    { key: 'DELIVERED', label: 'Delivered', count: stats?.deliveredOrders, icon: CircleCheck, tone: 'green' },
    { key: 'CANCELLED', label: 'Cancelled', count: stats?.cancelledOrders, icon: CircleX, tone: 'red' }
  ];
  const processingTabCount = stats?.confirmedOrders == null && stats?.processingOrders == null
    ? undefined
    : (stats?.confirmedOrders ?? 0) + (stats?.processingOrders ?? 0);
  const visibleOrders = orders.filter((order) => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'PROCESSING') return order.status === 'CONFIRMED' || order.status === 'PROCESSING';
    return order.status === activeTab;
  });

  const selectTab = (tab) => {
    setActiveTab(tab);
    if (appliedFilters.status) {
      const nextFilters = { ...filters, status: '' };
      setFilters(nextFilters);
      setAppliedFilters({ ...appliedFilters, status: '' });
    }
  };

  const rows = visibleOrders.map((order) => {
    const weights = order.items.map((item) => item.weight).filter(Boolean);
    const products = order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ');
    const date = new Date(order.createdAt);
    const dateIsValid = !Number.isNaN(date.getTime());
    return {
      key: order.orderNumber,
      cells: [
        <button type="button" onClick={() => openOrder(order.orderNumber)} className="admin-order-id">{order.orderNumber}</button>,
        <span title={order.email}><strong>{order.firstName} {order.lastName}</strong><small>{order.phone || order.email}</small></span>,
        <span title={products}>{order.items.length} item{order.items.length === 1 ? '' : 's'}{weights.length > 0 && <small>({weights.slice(0, 3).join(' + ')}{weights.length > 3 ? ' + more' : ''})</small>}</span>,
        <strong>{formatMoney(order.totalAmount)}</strong>,
        <AdminStatusBadge value={order.paymentStatus} />,
        <AdminStatusBadge value={order.status} />,
        dateIsValid ? <time dateTime={date.toISOString()}>{orderDate.format(date)}<small>{orderTime.format(date)}</small></time> : '—',
        <div className="admin-table-actions">
          <button type="button" className="admin-table-action" onClick={() => openOrder(order.orderNumber)} aria-label={`View order ${order.orderNumber}`}><Eye size={16} aria-hidden="true" /> View</button>
          <button type="button" className="admin-table-action admin-table-action-status" onClick={() => openOrder(order.orderNumber, true)} aria-label={`Manage status for order ${order.orderNumber}`} title="Manage order status"><ChevronDown size={17} aria-hidden="true" /></button>
        </div>
      ]
    };
  });

  return (
    <div className="admin-content-wrap">
        <AdminManagementBanner title="Order Management" subtitle="View, manage and track all customer orders" icon={ShoppingCart} onRefresh={loadOrders} loading={loading} />

        <section className="admin-stats-grid admin-order-stats" aria-label="Order statistics">
          {tabs.map(({ key, label, cardLabel, count, icon, tone }) => (
            <AdminStatCard key={key} label={cardLabel || label} count={count} icon={icon} tone={tone} />
          ))}
        </section>

        <form onSubmit={handleFilterSubmit} className="admin-filter-panel">
          <label className="admin-search-field">
            <span className="sr-only">Search by order ID, customer, email or mobile</span>
            <Search size={21} aria-hidden="true" />
            <input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Search by Order ID, Customer Name or Mobile…" type="search" />
          </label>
          <label className="admin-filter-select"><span className="sr-only">Order status</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">All Statuses</option>
            {orderStatuses.map((status) => <option key={status} value={status}>{readable(status)}</option>)}
          </select></label>
          <AdminDateRange from={filters.from} to={filters.to} fieldLabel="Orders" onChange={(field, value) => setFilters({ ...filters, [field]: value })} />
          <button type="submit" className="admin-primary-button admin-apply-filters"><Filter size={20} aria-hidden="true" /> Apply Filters</button>
          <div className="admin-filter-tools">
            <AdminFilterDisclosure label={filters.paymentStatus ? `Payment: ${readable(filters.paymentStatus).toLowerCase()}` : 'Payment status'} icon={SlidersHorizontal} variant="admin-filter-disclosure-compact">
              <label><span>Payment status</span><select value={filters.paymentStatus} onChange={(event) => setFilters({ ...filters, paymentStatus: event.target.value })}>
                <option value="">All payment statuses</option>
                {paymentStatuses.map((status) => <option key={status} value={status}>{readable(status)}</option>)}
              </select></label>
            </AdminFilterDisclosure>
            <button type="button" className="admin-filter-reset" onClick={resetFilters}><X size={14} aria-hidden="true" /> Reset</button>
          </div>
        </form>

        {error && <p role="alert" className="admin-alert admin-alert-error">{error}</p>}
        {statsError && <p role="alert" className="admin-alert admin-alert-error">{statsError}</p>}
        {notice && <p role="status" className="admin-alert admin-alert-success">{notice}</p>}

        <div className="admin-order-tabs" role="tablist" aria-label="Filter orders by status">
          {tabs.map(({ key, label, count, icon: Icon, tone }) => (
            <button key={key} type="button" role="tab" aria-selected={activeTab === key} className={activeTab === key ? 'admin-order-tab admin-order-tab-active' : 'admin-order-tab'} onClick={() => selectTab(key)}>
              <span className={`admin-tab-icon admin-tone-${tone}`}><Icon size={19} aria-hidden="true" /></span>
              <span>{label} ({(key === 'PROCESSING' ? processingTabCount : count) ?? '—'})</span>
            </button>
          ))}
        </div>

        <AdminRecordsTable columns={columns} rows={rows} loading={loading} name="orders" emptyMessage="No orders match these filters." />

        {selected && (
          <section className="admin-order-detail">
            <div className="admin-order-detail-main">
              <div className="admin-panel-heading">
                <div><span className="admin-eyebrow">ORDER DETAILS</span><h2 ref={detailHeading} tabIndex={-1}>{selected.orderNumber}</h2><AdminStatusBadge value={selected.status} /><p>{new Date(selected.createdAt).toLocaleString()}</p></div>
                <button type="button" className="admin-secondary-button" onClick={() => setSelected(null)}><X size={15} /> Close details</button>
              </div>
              <div className="admin-profile-grid">
                <div className="admin-detail-card">
                  <h3>Customer & delivery</h3>
                  <p><strong>{selected.firstName} {selected.lastName}</strong></p>
                  <p>{selected.email}</p><p>{selected.phone}</p>
                  <p>{[selected.address, selected.city, selected.state, selected.postalCode, selected.country].filter(Boolean).join(', ')}</p>
                </div>
                <div className="admin-detail-card">
                  <h3>Totals · {selected.paymentMethod}</h3>
                  <p>Subtotal: {formatMoney(selected.subtotal)}</p><p>Discount: {formatMoney(selected.discountAmount)}</p><p>Shipping: {formatMoney(selected.shippingFee)}</p><p className="font-black">Total: {formatMoney(selected.totalAmount)}</p>
                </div>
              </div>
              <div>
                <h3 className="admin-section-heading">Products ordered</h3>
                <div className="admin-customer-order-list">
                  {selected.items.map((item) => <article key={item.id}><div className="admin-customer-order-header"><div><strong>{item.name}</strong><time>{item.weight} × {item.quantity} · {formatMoney(item.unitPrice)} each</time></div><strong>{formatMoney(item.lineTotal)}</strong></div></article>)}
                </div>
              </div>
              <div className="admin-order-action-grid">
                <div className="admin-detail-card">
                  <label htmlFor="order-status">Manual tracking status</label>
                  <div className="admin-quick-actions">
                    {(transitions[selected.status] || []).map((status) => (
                      <button
                        key={status}
                        type="button"
                        disabled={saving}
                        className={status === 'CANCELLED' ? 'admin-danger-button' : 'admin-secondary-button'}
                        onClick={() => runUpdate((number) => updateAdminOrderStatus(number, status, noteDraft), `${actionLabel(status)} successful.`)}
                      >
                        {actionLabel(status)}
                      </button>
                    ))}
                  </div>
                  <select ref={statusControl} id="order-status" value={statusDraft} onChange={(event) => setStatusDraft(event.target.value)}>
                    {[selected.status, ...(transitions[selected.status] || [])].map((status) => <option key={status} value={status}>{readable(status)}</option>)}
                  </select>
                  <button type="button" disabled={saving || statusDraft === selected.status} onClick={() => runUpdate((number) => updateAdminOrderStatus(number, statusDraft, noteDraft), 'Order status updated.')} className="admin-primary-button">Save status</button>
                </div>
                <div className="admin-detail-card">
                  <label htmlFor="payment-status">Payment status (manual)</label>
                  <select id="payment-status" value={paymentDraft} onChange={(event) => setPaymentDraft(event.target.value)}>
                    {paymentStatuses.map((status) => <option key={status} value={status}>{readable(status)}</option>)}
                  </select>
                  <button type="button" disabled={saving || paymentDraft === selected.paymentStatus} onClick={() => runUpdate((number) => updateAdminPaymentStatus(number, paymentDraft, noteDraft), 'Payment status updated manually.')} className="admin-primary-button">Save payment status</button>
                </div>
              </div>
              <div className="admin-detail-card">
                <h3>Shipment details</h3>
                <div className="admin-tracking-fields grid gap-3 sm:grid-cols-2">
                  <label>Courier name<input value={trackingDraft.courierName} maxLength={160} onChange={(event) => setTrackingDraft({ ...trackingDraft, courierName: event.target.value })} placeholder="Courier or delivery partner" /></label>
                  <label>Tracking number<input value={trackingDraft.trackingNumber} maxLength={160} onChange={(event) => setTrackingDraft({ ...trackingDraft, trackingNumber: event.target.value })} placeholder="Shipment tracking number" /></label>
                  <label>Estimated delivery date<input type="date" value={trackingDraft.estimatedDeliveryDate} onChange={(event) => setTrackingDraft({ ...trackingDraft, estimatedDeliveryDate: event.target.value })} /></label>
                  <label className="sm:col-span-2">Customer-facing tracking note<textarea value={trackingNoteDraft} maxLength={1000} rows={2} onChange={(event) => setTrackingNoteDraft(event.target.value)} placeholder="Optional update for the customer" /></label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => runUpdate((number) => updateAdminOrderTracking(number, {
                    courierName: trackingDraft.courierName.trim() || null,
                    trackingNumber: trackingDraft.trackingNumber.trim() || null,
                    estimatedDeliveryDate: trackingDraft.estimatedDeliveryDate || null,
                    note: trackingNoteDraft.trim() || undefined
                  }), 'Shipment tracking details saved.')}
                  className="admin-primary-button mt-3"
                >
                  Save tracking details
                </button>
              </div>
              <label className="admin-detail-label">
                Admin action note (included in the audit history)
                <textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} maxLength={1000} rows={2} placeholder="Optional reason for this status/payment change" />
              </label>
              <div className="admin-detail-card">
                <label htmlFor="internal-order-note">Internal admin notes</label>
                <textarea id="internal-order-note" value={internalNoteDraft} onChange={(event) => setInternalNoteDraft(event.target.value)} maxLength={2000} rows={3} placeholder="Notes visible only to admins" />
                <button type="button" disabled={saving || internalNoteDraft === (selected.internalNote || '')} onClick={() => runUpdate((number) => updateAdminOrderNote(number, internalNoteDraft), 'Internal note saved.')} className="admin-secondary-button">Save internal note</button>
              </div>
            </div>
            <aside className="admin-order-history">
              <h3><ShieldCheck size={17} aria-hidden="true" /> Order history & audit</h3>
              <ol>
                {selected.events.map((event) => (
                  <li key={event.id}>
                    <div><strong>{readable(event.eventType)}</strong><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time></div>
                    <p>{event.eventType === 'TRACKING_INFO_UPDATED' ? summarizeTrackingEvent(event) : `${event.fromValue ? `${readable(event.fromValue)} → ` : ''}${readable(event.toValue)}`}</p>
                    <small>By {event.actor}</small>
                    {event.note && <p className="admin-event-note">{event.note}</p>}
                  </li>
                ))}
              </ol>
            </aside>
          </section>
        )}
    </div>
  );
}
