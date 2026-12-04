import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Truck,
  Tag,
  ShieldCheck
} from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { LUXURY_EASE } from './LuxuryMotion';

export default function CartDrawer() {
  const {
    cart,
    isCartOpen,
    cartError,
    clearCartError,
    closeCart,
    updateQuantity,
    removeFromCart,
    promoCode,
    discountPercent,
    applyPromoCode,
    removePromoCode,
    getSubtotal,
    getDiscountAmount,
    getFreeShippingAmountRemaining,
    getFreeShippingProgress,
    hasUnlockedFreeShipping,
    getShippingCost,
    getGrandTotal,
    getTotalItemsCount
  } = useCartStore();

  const [inputCoupon, setInputCoupon] = useState('');
  const [couponFeedback, setCouponFeedback] = useState(null);

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const shippingCost = getShippingCost();
  const grandTotal = getGrandTotal();
  const totalItems = getTotalItemsCount();

  const progressPercent = getFreeShippingProgress();
  const amountNeeded = getFreeShippingAmountRemaining();
  const freeShippingUnlocked = hasUnlockedFreeShipping();

  useEffect(() => {
    if (!isCartOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeCart();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCartOpen, closeCart]);

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!inputCoupon.trim()) return;
    const res = applyPromoCode(inputCoupon);
    setCouponFeedback(res);
    if (res.success) {
      setInputCoupon('');
    }
  };

  const handleCheckoutClick = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.25 }}
            className="fixed inset-0 bg-forest-950/75 backdrop-blur-sm"
            onClick={closeCart}
            aria-hidden="true"
          />

          <div className="fixed inset-y-0 right-0 flex w-full max-w-full justify-end">
            <motion.div
              initial={prefersReducedMotion ? false : { x: '100%', opacity: 0, scale: 0.98 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%', opacity: 0, scale: 0.98 }}
              transition={{
                duration: prefersReducedMotion ? 0.1 : 0.42,
                ease: LUXURY_EASE
              }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="cart-drawer-title"
              className="glass-panel-dark flex h-[100dvh] w-full max-w-[28rem] flex-col justify-between border-l border-gold-400/30 shadow-2xl sm:rounded-l-3xl"
            >
          {/* Header */}
          <div className="shrink-0 border-b border-gold-400/20 bg-forest-950/35 p-4 text-cream-50 sm:p-5">
            {cartError && (
              <p role="alert" className="mb-3 rounded-xl border border-red-300/40 bg-red-950/30 p-2 text-xs text-red-100">
                {cartError}
                <button onClick={clearCartError} className="ml-2 underline">Dismiss</button>
              </p>
            )}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl border border-gold-400/25 bg-forest-800 p-2 text-gold-300">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="cart-drawer-title" className="font-serif text-base font-bold text-cream-50">
                    Your Shopping Cart
                  </h2>
                  <p className="text-xs font-medium text-cream-100/65">
                    {totalItems} {totalItems === 1 ? 'item' : 'items'} in your cart
                  </p>
                </div>
              </div>
              <button
                onClick={closeCart}
                aria-label="Close shopping cart"
                className="rounded-xl p-2 text-cream-100/70 transition-colors hover:bg-white/10 hover:text-gold-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Free Shipping Progress Indicator (Only when cart has items) */}
            {cart.length > 0 && (
              <div className="mt-4 rounded-2xl border border-gold-400/20 bg-white/5 p-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-cream-50">
                  <span className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-gold-300" />
                    {freeShippingUnlocked
                      ? "Congratulations! You've unlocked FREE SHIPPING!"
                      : `Add ₹${amountNeeded} more for Free Shipping`}
                  </span>
                  <span className="text-[11px] font-bold text-gold-200">{progressPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    initial={false}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: LUXURY_EASE }}
                    className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Cart Item List */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-cream-50 p-4 sm:p-5">
            <AnimatePresence initial={false}>
            {cart.length === 0 ? (
              <motion.div
                key="empty-cart"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="flex min-h-full flex-col items-center justify-center px-4 py-12 text-center"
              >
                <div className="w-16 h-16 rounded-full bg-forest-100 flex items-center justify-center text-forest-700 mb-4">
                  <ShoppingBag className="w-8 h-8 stroke-[1.5]" />
                </div>
                <h3 className="text-base font-bold text-forest-950 mb-1">
                  Your cart is currently empty
                </h3>
                <p className="text-xs text-stone-500 max-w-xs mb-6">
                  Discover authentic Kundapura masalas, A2 Vedic ghee, and certified organic farm staples.
                </p>
                <button
                  onClick={() => {
                    closeCart();
                    navigate('/shop');
                  }}
                  className="gold-btn px-6 py-2.5 rounded-2xl text-xs font-bold"
                >
                  Explore Products
                </button>
              </motion.div>
            ) : (
              cart.map((item) => (
                <motion.div
                  key={item.cartItemId}
                  layout
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.97 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.28, ease: LUXURY_EASE }}
                  className="group relative flex gap-3.5 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm"
                >
                  {/* Thumbnail */}
                  <div className="flex aspect-square h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-100 bg-stone-50 p-1">
                    <img
                      src={item.image || '/images/products/placeholder-product.svg'}
                      alt={item.name}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/products/placeholder-product.svg';
                      }}
                    />
                  </div>

                  {/* Details */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold tracking-wider uppercase text-gold-700">
                            {item.brand}
                          </span>
                          <h4 className="truncate text-xs font-bold text-forest-950 sm:text-sm">
                            {item.name}
                          </h4>
                          <span className="text-[11px] text-stone-500 font-medium">
                            Variant: {item.weight}
                          </span>
                        </div>
                        <button
                          onClick={() => removeFromCart(item.cartItemId)}
                          aria-label={`Remove ${item.name} from cart`}
                          className="shrink-0 p-2 text-stone-300 transition-colors hover:text-spice-600"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Quantity Stepper & Price */}
                    <div className="mt-1 flex items-center justify-between border-t border-stone-100 pt-2">
                      <div className="flex items-center overflow-hidden rounded-xl border border-stone-200 bg-cream-50">
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="min-h-10 min-w-10 text-stone-700 transition-colors hover:bg-stone-200"
                        >
                          <Minus className="mx-auto h-3.5 w-3.5" />
                        </button>
                        <motion.span
                          key={item.quantity}
                          initial={prefersReducedMotion ? false : { opacity: 0.4, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="min-w-8 px-1 text-center text-xs font-bold text-forest-950"
                        >
                          {item.quantity}
                        </motion.span>
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          disabled={!Number.isInteger(item.stock) || item.quantity >= item.stock}
                          className="min-h-10 min-w-10 text-stone-700 transition-colors hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="mx-auto h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <motion.span
                          key={item.price * item.quantity}
                          initial={prefersReducedMotion ? false : { opacity: 0.5, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="block text-sm font-extrabold text-forest-950"
                        >
                          ₹{item.price * item.quantity}
                        </motion.span>
                        <span className="block text-[10px] text-stone-400">
                          ₹{item.price} each
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
            </AnimatePresence>
          </div>

          {/* Footer & Calculations (Only if items exist) */}
          {cart.length > 0 && (
            <div className="max-h-[55dvh] shrink-0 space-y-3.5 overflow-y-auto border-t border-gold-400/20 bg-forest-950/35 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-cream-50 sm:p-5">
              {/* Promo code field */}
              <div>
                {promoCode ? (
                  <div className="flex items-center justify-between rounded-xl border border-gold-300/30 bg-white/5 p-2.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-cream-50">
                      <Tag className="h-3.5 w-3.5 text-gold-300" />
                      <span>{promoCode} Applied ({discountPercent}% OFF)</span>
                    </div>
                    <button
                      onClick={removePromoCode}
                      className="text-[11px] font-bold text-cream-100/60 hover:text-gold-200"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={inputCoupon}
                        onChange={(e) => setInputCoupon(e.target.value)}
                        placeholder="Coupon code (e.g. SOANS10)"
                        className="w-full rounded-xl border border-white/15 bg-white/95 px-3 py-2 text-xs text-forest-950 uppercase focus:border-gold-400 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl border border-gold-400/30 bg-forest-800 px-4 py-2 text-xs font-bold text-gold-200 transition-colors hover:bg-forest-700"
                    >
                      Apply
                    </button>
                  </form>
                )}
                {couponFeedback && (
                  <p
                    className={`text-[11px] mt-1 font-medium ${
                      couponFeedback.success ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {couponFeedback.message}
                  </p>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs text-cream-100/75">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <motion.span
                    key={subtotal}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="font-semibold text-cream-50"
                  >
                    ₹{subtotal}
                  </motion.span>
                </div>
                {discountAmount > 0 && (
                  <motion.div
                    key={discountAmount}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-between text-emerald-300"
                  >
                    <span>Discount ({discountPercent}%)</span>
                    <span className="font-semibold">-₹{discountAmount}</span>
                  </motion.div>
                )}
                <div className="flex justify-between">
                  <span>Shipping (India Standard)</span>
                  <span className="font-semibold text-cream-50">
                    {shippingCost === 0 ? (
                      <span className="font-bold uppercase text-emerald-300">Free</span>
                    ) : (
                      `₹${shippingCost}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-white/15 pt-2 text-sm font-extrabold text-cream-50 sm:text-base">
                  <span>Estimated Total</span>
                  <motion.span
                    key={grandTotal}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-gold-200"
                  >
                    ₹{grandTotal}
                  </motion.span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <button
                  onClick={handleCheckoutClick}
                  className="w-full py-3.5 rounded-2xl gold-btn flex items-center justify-center gap-2 text-sm font-bold shadow-lg"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="flex items-center justify-between text-xs">
                  <Link
                    to="/cart"
                    onClick={closeCart}
                    className="font-semibold text-cream-100 underline hover:text-gold-200"
                  >
                    View Full Cart Page
                  </Link>
                  <button
                    onClick={closeCart}
                    className="font-medium text-cream-100/65 hover:text-cream-50"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] text-cream-100/45">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>Guest checkout with Cash on Delivery.</span>
              </div>
            </div>
          )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

