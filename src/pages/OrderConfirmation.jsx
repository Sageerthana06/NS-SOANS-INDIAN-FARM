import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle, ShoppingBag, Truck } from 'lucide-react';
import { Reveal } from '../components/LuxuryMotion';
import { getOrder, readOrderAccess } from '../services/orders.js';

const formatMoney = (amount) => '₹' + Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function OrderLoading({ message, isError = false }) {
  return (
    <div className="min-h-screen bg-cream-50 px-4 py-12 sm:px-6 lg:px-8">
      <Reveal className="mx-auto max-w-2xl">
        <section className="space-y-5 rounded-3xl border border-gold-500/30 bg-white p-7 text-center shadow-xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-300 bg-gold-50 text-forest-800">
            {isError ? <ShoppingBag className="h-8 w-8" aria-hidden="true" /> : <Truck className="h-8 w-8 animate-pulse" aria-hidden="true" />}
          </div>
          <h1 className="font-serif text-2xl font-black text-forest-950 sm:text-3xl">{isError ? 'Order details unavailable' : 'Loading your order…'}</h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-stone-600" role={isError ? 'alert' : 'status'}>{message}</p>
          <Link to="/shop" className="gold-btn inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-lg">
            Return to shop <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </Reveal>
    </div>
  );
}

export default function OrderConfirmation() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setOrder(null);
    setError('');
    getOrder(orderId, readOrderAccess(orderId))
      .then((savedOrder) => {
        if (active) setOrder(savedOrder);
      })
      .catch((requestError) => {
        if (active) setError(requestError?.message || 'We could not load this order. Please try again later.');
      });
    return () => { active = false; };
  }, [orderId]);

  if (!order || order.orderNumber !== orderId) {
    return <OrderLoading message={error || 'Checking the saved order details.'} isError={Boolean(error)} />;
  }

  const deliveryAddress = [order.address, order.city, order.state, order.postalCode, order.country]
    .filter(Boolean)
    .join(', ');
  const trackingPath = `/order-tracking/${encodeURIComponent(order.orderNumber)}`;
  const trackingLink = order.trackingToken ? trackingPath + '#track=' + encodeURIComponent(order.trackingToken) : trackingPath;

  return (
    <div className="min-h-screen bg-cream-50 px-4 py-12 sm:px-6 lg:px-8">
      <Reveal className="mx-auto max-w-3xl space-y-6">
        <section className="space-y-5 rounded-3xl border border-gold-500/30 bg-white p-7 text-center shadow-xl sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-300 bg-emerald-50 text-emerald-700">
            <CheckCircle className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-gold-700">Order saved</span>
            <h1 className="font-serif text-2xl font-black text-forest-950 sm:text-3xl">Thank you for your order</h1>
            <p className="text-sm text-stone-600">Order number <strong className="text-forest-950">{order.orderNumber}</strong></p>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-stone-600">
              Your Cash on Delivery order has been saved. Payment is due when it is delivered.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900">
            Order status: {String(order.status || 'PENDING').replaceAll('_', ' ')}
          </div>
        </section>

        <section className="space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div>
            <h2 className="font-serif text-lg font-black text-forest-950">Items in your order</h2>
            <div className="mt-3 divide-y divide-stone-100">
              {order.items?.map((item) => (
                <div key={item.id || (item.productId + '-' + item.weight)} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-forest-950">{item.name}</p>
                    <p className="text-xs text-stone-500">{item.weight} × {item.quantity}</p>
                  </div>
                  <span className="shrink-0 font-bold text-forest-950">{formatMoney(item.lineTotal)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 border-t border-stone-100 pt-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-cream-50 p-4 text-sm">
              <h3 className="mb-2 font-bold text-forest-950">Delivery address</h3>
              <p className="font-semibold text-stone-700">{order.firstName} {order.lastName}</p>
              <p className="text-stone-600">{deliveryAddress}</p>
              <p className="mt-1 text-stone-600">{order.phone}</p>
            </div>
            <div className="space-y-2 rounded-2xl border border-stone-200 bg-cream-50 p-4 text-sm">
              <h3 className="mb-2 font-bold text-forest-950">Order total</h3>
              <div className="flex justify-between text-stone-600"><span>Subtotal</span><span>{formatMoney(order.subtotal)}</span></div>
              {Number(order.discountAmount) > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{formatMoney(order.discountAmount)}</span></div>}
              <div className="flex justify-between text-stone-600"><span>Shipping fee</span><span>{Number(order.shippingFee) === 0 ? 'FREE' : formatMoney(order.shippingFee)}</span></div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-black text-forest-950"><span>Total amount</span><span>{formatMoney(order.totalAmount)}</span></div>
              <p className="pt-1 text-xs text-stone-500">Cash on Delivery · Payment {String(order.paymentStatus).toLowerCase()}</p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap justify-center gap-3 text-center">
          <Link to={trackingLink} className="gold-btn inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-lg">
            📍 Track Order <Truck className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/shop" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-6 py-3 text-xs font-bold uppercase tracking-wider text-forest-900 shadow-sm">
            Continue shopping <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {order.trackingToken && <p className="text-center text-xs text-stone-600">Save your private Track Order link to follow your delivery.</p>}
        {order.canCreateAccount && (
          <section className="space-y-4 rounded-3xl border border-gold-500/30 bg-white p-6 text-center shadow-sm">
            <p className="text-sm text-stone-700">Create your free account to track all your orders easily and manage your future purchases.</p>
            <Link to={`/account?order=${encodeURIComponent(order.orderNumber)}`} className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-gold-500 px-6 py-3 text-sm font-bold text-forest-900">
              Create Account
            </Link>
          </section>
        )}
      </Reveal>
    </div>
  );
}
