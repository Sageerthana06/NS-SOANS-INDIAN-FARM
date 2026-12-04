import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Check, CircleHelp, PackageCheck, Truck } from 'lucide-react';
import { getOrderTracking } from '../services/orders.js';

const steps = [
  { status: 'PENDING', label: 'Order Placed', icon: '🕒' },
  { status: 'CONFIRMED', label: 'Order Confirmed', icon: '✅' },
  { status: 'PROCESSING', label: 'Processing', icon: '📦' },
  { status: 'SHIPPED', label: 'Shipped', icon: '🚚' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: '🛵' },
  { status: 'DELIVERED', label: 'Delivered', icon: '🎉' }
];
const statusLabel = (status) => steps.find((step) => step.status === status)?.label
  || (status === 'CANCELLED' ? 'Order cancelled' : String(status || 'Order status updated').replaceAll('_', ' '));
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** @param {string} value @param {Intl.DateTimeFormatOptions} [options] */
const formatDate = (value, options = { day: 'numeric', month: 'long', year: 'numeric' }) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-IN', options).format(date);
};

function OrderStatusBadge({ status }) {
  const style = status === 'DELIVERED'
    ? 'order-status-delivered'
    : status === 'CANCELLED'
      ? 'order-status-cancelled'
      : status === 'OUT_FOR_DELIVERY' || status === 'SHIPPED'
        ? 'order-status-shipped'
        : status === 'CONFIRMED'
          ? 'order-status-confirmed'
          : status === 'PROCESSING'
            ? 'order-status-processing'
            : 'order-status-pending';
  return <span className={`order-status-badge ${style}`}>{String(status || 'PENDING').replaceAll('_', ' ')}</span>;
}

export default function OrderTracking() {
  const { orderNumber } = useParams();
  const { hash } = useLocation();
  const trackingToken = new URLSearchParams(hash.slice(1)).get('track');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    setError('');
    getOrderTracking(orderNumber, trackingToken)
      .then((result) => {
        if (active) setOrder(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [orderNumber, trackingToken]);

  if (loading) {
    return <p role="status" className="min-h-[65vh] p-8 text-center text-forest-900">Loading your tracking details…</p>;
  }

  if (!order || order.orderNumber !== orderNumber) {
    return (
      <main className="min-h-[70vh] bg-cream-50 px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-lg">
          <CircleHelp className="mx-auto h-10 w-10 text-gold-700" aria-hidden="true" />
          <h1 className="mt-4 font-serif text-2xl font-black text-forest-950">Tracking details unavailable</h1>
          <p role="alert" className="mt-2 text-sm text-stone-600">Open the private tracking link from your confirmation, or sign in to see your account orders.</p>
          {error && <p className="mt-2 text-xs text-stone-500">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/account" className="gold-btn rounded-xl px-5 py-3 text-sm font-bold">Sign in</Link>
            <Link to="/my-orders" className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-forest-900">My Orders</Link>
          </div>
        </section>
      </main>
    );
  }

  const currentIndex = steps.findIndex((step) => step.status === order.status);
  const lastUpdated = order.events?.[order.events.length - 1]?.createdAt || order.updatedAt || order.createdAt;
  const hasShipmentDetails = Boolean(order.courierName || order.trackingNumber || order.estimatedDeliveryDate);
  const animation = prefersReducedMotion ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4 } };

  return (
    <main className="order-tracking-page min-h-[70vh] bg-cream-50 px-4 py-8 sm:px-6 sm:py-12">
      <motion.div {...animation} className="mx-auto max-w-4xl">
        <Link to="/my-orders" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-forest-800 transition hover:text-gold-700">
          <ArrowLeft size={16} aria-hidden="true" /> My Orders
        </Link>
        <section className="overflow-hidden rounded-3xl border border-gold-500/25 bg-white shadow-xl">
          <header className="bg-forest-950 px-5 py-6 text-white sm:px-8 sm:py-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-300">NS SOANS INDIAN FARM</p>
                <h1 className="mt-2 font-serif text-2xl font-black sm:text-3xl">Track your order</h1>
                <p className="mt-2 text-sm text-white/75">Order {order.orderNumber}</p>
                <p className="mt-1 text-xs text-white/60">Placed {formatDate(order.createdAt)}</p>
              </div>
              <OrderStatusBadge status={order.status} />
            </div>
          </header>

          {order.status === 'CANCELLED' ? (
            <div className="border-b border-red-100 bg-red-50 px-5 py-4 text-sm font-semibold text-red-800 sm:px-8">This order has been cancelled.</div>
          ) : (
            <section className="px-5 py-7 sm:px-8 sm:py-9" aria-label="Order progress">
              <ol className="tracking-timeline">
                {steps.map((step, index) => {
                  const done = currentIndex >= 0 && index < currentIndex;
                  const current = index === currentIndex;
                  const completed = done || order.status === 'DELIVERED';
                  return (
                    <li key={step.status} className={`tracking-step ${completed ? 'tracking-step-complete' : ''} ${current ? 'tracking-step-current' : ''}`}>
                      <span className="tracking-step-marker" aria-hidden="true">
                        {completed ? <motion.span initial={prefersReducedMotion ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Check size={18} /></motion.span> : step.icon}
                      </span>
                      {index < steps.length - 1 && (
                        <span className="tracking-step-connector" aria-hidden="true">
                          <motion.span initial={{ scaleY: 0 }} animate={{ scaleY: completed ? 1 : 0 }} transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.55, delay: index * 0.06 }} />
                        </span>
                      )}
                      <div className="tracking-step-copy">
                        <span className="tracking-step-title">{step.label}</span>
                        {current && <span className="tracking-step-caption">Current order status</span>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          <div className="grid gap-5 border-t border-stone-100 px-5 py-6 sm:px-8 sm:py-8 md:grid-cols-[1fr_1.15fr]">
            <section>
              <h2 className="font-serif text-xl font-black text-forest-950">Items in this order</h2>
              <div className="mt-3 divide-y divide-stone-100">
                {order.items?.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-forest-950">{item.name}</p>
                      <p className="text-xs text-stone-500">{item.weight} × {item.quantity}</p>
                    </div>
                    <span className="shrink-0 font-bold text-forest-950">{formatMoney(item.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex justify-between border-t border-stone-100 pt-3 font-bold text-forest-950"><span>Total · Cash on Delivery</span><span>{formatMoney(order.totalAmount)}</span></p>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-cream-50 p-4 sm:p-5">
              <h2 className="flex items-center gap-2 font-serif text-xl font-black text-forest-950"><Truck size={20} className="text-gold-700" aria-hidden="true" /> Shipment details</h2>
              {hasShipmentDetails ? (
                <dl className="mt-4 space-y-3 text-sm">
                  {order.courierName && <div className="flex flex-wrap justify-between gap-2"><dt className="text-stone-500">Courier name</dt><dd className="font-semibold text-forest-950">{order.courierName}</dd></div>}
                  {order.trackingNumber && <div className="flex flex-wrap justify-between gap-2"><dt className="text-stone-500">Tracking number</dt><dd className="font-semibold text-forest-950">{order.trackingNumber}</dd></div>}
                  {order.estimatedDeliveryDate && <div className="flex flex-wrap justify-between gap-2"><dt className="text-stone-500">Estimated delivery</dt><dd className="font-semibold text-forest-950">{formatDate(order.estimatedDeliveryDate, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</dd></div>}
                </dl>
              ) : (
                <p className="mt-3 rounded-xl border border-gold-200 bg-white p-4 text-sm leading-relaxed text-stone-600">
                  Courier details will appear here when they’re available.
                </p>
              )}
              <p className="mt-4 flex items-center gap-2 border-t border-stone-200 pt-3 text-xs text-stone-500">
                <PackageCheck size={15} aria-hidden="true" /> Last updated {formatDate(lastUpdated, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </p>
            </section>
          </div>

          {order.events?.length > 0 && (
            <section aria-labelledby="order-tracking-timeline" className="border-t border-stone-100 px-5 py-6 sm:px-8 sm:py-7">
              <h2 id="order-tracking-timeline" className="font-serif text-xl font-black text-forest-950">Tracking timeline</h2>
              <ol className="mt-4 space-y-4">
                <AnimatePresence initial={false}>
                  {order.events.map((event) => (
                    <motion.li key={event.id} initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3 text-sm">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-gold-500 ring-4 ring-gold-100" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                          <p className="font-semibold text-forest-950">{event.eventType === 'ORDER_CREATED' ? 'Order placed' : event.eventType === 'TRACKING_INFO_UPDATED' ? 'Shipment information updated' : statusLabel(event.toValue)}</p>
                          <time className="text-xs text-stone-500" dateTime={event.createdAt}>{formatDate(event.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>
                        </div>
                        {event.eventType === 'ORDER_STATUS_CHANGED' && event.fromValue && (
                          <p className="mt-0.5 text-xs text-stone-500">Previous status · {statusLabel(event.fromValue)}</p>
                        )}
                        <p className="mt-0.5 text-xs text-stone-500">Updated by {event.actor}</p>
                        {event.note && <p className="mt-1 text-sm text-stone-600">{event.note}</p>}
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            </section>
          )}
        </section>
      </motion.div>
    </main>
  );
}
