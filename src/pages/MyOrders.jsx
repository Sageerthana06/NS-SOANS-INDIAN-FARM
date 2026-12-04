import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, MapPin, PackageCheck, ShoppingBag } from 'lucide-react';
import { Reveal } from '../components/LuxuryMotion';
import { listCustomerOrders, getCustomerSession, logoutCustomer } from '../services/customerAccount';

const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const orderDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const statusClass = {
  PENDING: 'order-status-pending',
  CONFIRMED: 'order-status-confirmed',
  PROCESSING: 'order-status-processing',
  SHIPPED: 'order-status-shipped',
  OUT_FOR_DELIVERY: 'order-status-shipped',
  DELIVERED: 'order-status-delivered',
  CANCELLED: 'order-status-cancelled'
};

export default function MyOrders() {
  const [state, setState] = useState('checking');
  const [orders, setOrders] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getCustomerSession()
      .then(async (session) => {
        if (!active) return;
        if (!session.authenticated) {
          setState('signed-out');
          return;
        }
        setCustomer(session.customer);
        setState('loading');
        const ownOrders = await listCustomerOrders();
        if (active) {
          setOrders(ownOrders);
          setState('loaded');
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || 'Unable to load your orders.');
          setState('error');
        }
      });
    return () => { active = false; };
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    setError('');
    try {
      await logoutCustomer();
      navigate('/account', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign out.');
    } finally {
      setSigningOut(false);
    }
  };

  if (state === 'checking' || state === 'loading') {
    return <p role="status" className="min-h-[65vh] p-8 text-center text-forest-900">Loading your orders…</p>;
  }

  if (state === 'signed-out') {
    return (
      <main className="min-h-[70vh] bg-cream-50 px-4 py-14 sm:px-6">
        <Reveal className="mx-auto max-w-xl rounded-3xl border border-gold-500/25 bg-white p-8 text-center shadow-lg sm:p-10">
          <ShoppingBag className="mx-auto h-10 w-10 text-gold-700" aria-hidden="true" />
          <h1 className="mt-4 font-serif text-3xl font-black text-forest-950">Your orders, all in one place</h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">Sign in to see orders placed with your account and follow each delivery.</p>
          <Link to="/account" className="gold-btn mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold">Sign in or create an account <ArrowRight size={16} /></Link>
        </Reveal>
      </main>
    );
  }

  return (
    <main className="my-orders-page min-h-[70vh] bg-cream-50 px-4 py-10 sm:px-6 lg:py-14">
      <Reveal className="mx-auto max-w-5xl">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-700">Your NS SOANS account</p>
            <h1 className="mt-2 font-serif text-3xl font-black text-forest-950 sm:text-4xl">My Orders</h1>
            <p className="mt-2 text-sm text-stone-600">{customer?.email}</p>
          </div>
          <button type="button" onClick={handleLogout} disabled={signingOut} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:border-gold-400 disabled:opacity-60">
            <LogOut size={16} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        {state === 'error' ? (
          <section className="rounded-2xl border border-stone-200 bg-white p-7 text-center shadow-sm">
            <p className="text-sm text-stone-600">We couldn’t load your orders.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-3 font-semibold text-forest-800 underline">Try again</button>
          </section>
        ) : orders.length === 0 ? (
          <section className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <PackageCheck className="mx-auto h-10 w-10 text-gold-700" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-2xl font-bold text-forest-950">No account orders yet</h2>
            <p className="mt-2 text-sm text-stone-600">Orders placed while you’re signed in will appear here. Guest orders remain available from their confirmation link.</p>
            <Link to="/shop" className="gold-btn mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold">Explore the shop <ArrowRight size={15} /></Link>
          </section>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const date = new Date(order.createdAt);
              return (
                <article key={order.orderNumber} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-gold-300 hover:shadow-md sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Order number</p>
                      <h2 className="mt-1 font-bold text-forest-950">{order.orderNumber}</h2>
                      <time className="mt-1 block text-xs text-stone-500" dateTime={date.toISOString()}>{orderDate.format(date)}</time>
                    </div>
                    <span className={`order-status-badge ${statusClass[order.status] || 'order-status-pending'}`}>{String(order.status).replaceAll('_', ' ')}</span>
                  </div>

                  <div className="my-4 grid gap-4 border-y border-stone-100 py-4 sm:grid-cols-[1fr_auto]">
                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
                          <span className="font-semibold text-forest-950">{item.name} <span className="font-normal text-stone-500">· {item.weight} × {item.quantity}</span></span>
                          <span className="font-semibold text-stone-700">{formatMoney(item.lineTotal)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="sm:text-right">
                      <p className="text-xs text-stone-500">Total amount</p>
                      <p className="text-lg font-black text-forest-950">{formatMoney(order.totalAmount)}</p>
                      <p className="text-xs text-stone-500">Cash on Delivery · {String(order.paymentStatus).toLowerCase()}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-stone-500">
                      <MapPin size={15} className="text-gold-700" aria-hidden="true" />
                      {order.courierName ? `Courier: ${order.courierName}` : 'Delivery tracking updates will appear here'}
                    </div>
                    <Link to={`/order-tracking/${encodeURIComponent(order.orderNumber)}`} className="gold-btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wide">
                      📍 Track Order <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Reveal>
    </main>
  );
}
