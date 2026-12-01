import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ShoppingBag, Truck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useCartStore } from '../store/cartStore';
import { LUXURY_EASE } from './LuxuryMotion';
import { useCartFlyStatus } from './CartFlyAnimation';

export default function MiniCart() {
  const cart = useCartStore((state) => state.cart);
  const isCartOpen = useCartStore((state) => state.isCartOpen);
  const openCart = useCartStore((state) => state.openCart);
  const subtotal = useCartStore((state) => state.getSubtotal());
  const grandTotal = useCartStore((state) => state.getGrandTotal());
  const freeShippingAmountRemaining = useCartStore((state) => state.getFreeShippingAmountRemaining());
  const freeShippingProgress = useCartStore((state) => state.getFreeShippingProgress());
  const freeShippingUnlocked = useCartStore((state) => state.hasUnlockedFreeShipping());
  const prefersReducedMotion = useReducedMotion();
  const { isFlying } = useCartFlyStatus();
  const { pathname } = useLocation();

  const isProductsPage = pathname === '/shop' || pathname === '/shop/';
  const itemCount = cart.reduce((count, item) => count + item.quantity, 0);

  if (!isProductsPage) return null;

  return (
    <AnimatePresence>
      {cart.length > 0 && !isCartOpen && !isFlying && (
        <motion.aside
          key="floating-mini-cart"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.3, ease: LUXURY_EASE }}
          layout
          aria-label="Shopping cart preview"
          className="mini-cart-shell fixed right-3 z-[45] w-[calc(100vw-1.5rem)] max-w-[22rem] overflow-hidden rounded-[1.35rem] border border-gold-400/35 bg-forest-950 text-cream-50 shadow-[0_18px_50px_rgba(8,28,17,0.4)] sm:right-5 sm:w-[23rem] sm:max-w-[23rem]"
          style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="mini-cart-header flex items-center justify-between gap-2 border-b border-gold-300/15 px-3 py-2 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <span className="mini-cart-bag-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold-300/25 bg-white/5 text-gold-200 sm:h-8 sm:w-8 sm:rounded-xl">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mini-cart-title font-serif text-xs font-bold leading-tight text-cream-50 sm:text-sm">Your Basket</p>
                <div className="flex items-center gap-1.5 sm:mt-0.5">
                  <motion.p
                    key={itemCount}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mini-cart-count truncate text-[10px] font-medium text-cream-100/60"
                  >
                    {itemCount} {itemCount === 1 ? 'item' : 'items'}
                  </motion.p>
                  <span className="text-[10px] text-cream-100/35 sm:hidden" aria-hidden="true">|</span>
                  <button
                    type="button"
                    onClick={openCart}
                    className="mini-cart-view-cart inline-flex shrink-0 items-center text-[10px] font-semibold text-gold-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 sm:hidden"
                    aria-label="Open full shopping cart"
                  >
                    View cart <ArrowRight className="mini-cart-view-arrow ml-0.5 h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openCart}
              className="mini-cart-view-cart hidden shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-gold-200 transition-colors hover:bg-white/10 hover:text-gold-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300 sm:inline-flex"
              aria-label="Open full shopping cart"
            >
              View cart <ArrowRight className="mini-cart-view-arrow h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="max-h-[112px] space-y-1 overflow-y-auto px-3 py-1.5 sm:max-h-[156px] sm:space-y-2 sm:px-3.5 sm:py-2.5">
            <AnimatePresence initial={false} mode="popLayout">
              {cart.map((item) => (
                <motion.div
                  key={item.cartItemId}
                  layout
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 12 }}
                  transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: LUXURY_EASE }}
                  className="mini-cart-item flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.045] p-1.5 sm:gap-2.5 sm:p-2"
                >
                  <div className="mini-cart-image-frame flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gold-300/15 bg-cream-50 p-0.5 sm:h-10 sm:w-10">
                    <img
                      src={item.image || '/images/products/placeholder-product.svg'}
                      alt=""
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="mini-cart-product-name truncate text-[11px] font-semibold leading-snug text-cream-50 sm:text-[11px]" title={item.name}>
                      {item.name}
                    </p>
                    <motion.p
                      key={item.quantity}
                      initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mini-cart-product-meta mt-0.5 truncate text-[10px] text-cream-100/65 sm:text-cream-100/55"
                    >
                      {item.weight} · Qty {item.quantity}
                    </motion.p>
                  </div>
                  <motion.p
                    key={item.price * item.quantity}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mini-cart-item-price shrink-0 pl-1 text-right text-[13px] font-bold tabular-nums text-gold-200 sm:text-xs"
                  >
                    ₹{item.price * item.quantity}
                  </motion.p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="mini-cart-footer border-t border-gold-300/15 bg-black/10 px-3 pb-2 pt-2 sm:px-4 sm:pb-3.5 sm:pt-2.5">
            <div className="mini-cart-summary mb-2 flex flex-col gap-1.5 border-b border-gold-300/15 pb-2 text-[10px] sm:mb-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:border-0 sm:pb-0 sm:text-[10px]">
              <div className="mini-cart-summary-values grid min-w-0 grid-cols-2 gap-2 text-cream-100/70 sm:flex sm:items-center sm:gap-3">
                <span className="mini-cart-total flex min-w-0 items-center justify-between gap-1">
                  <span className="mini-cart-total-label">Subtotal:</span>
                  <motion.strong
                    key={subtotal}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mini-cart-total-value shrink-0 text-cream-50"
                  >
                    ₹{subtotal}
                  </motion.strong>
                </span>
                <span className="mini-cart-total flex min-w-0 items-center justify-between gap-1">
                  <span className="mini-cart-total-label truncate">Estimated total:</span>
                  <motion.strong
                    key={grandTotal}
                    initial={prefersReducedMotion ? false : { opacity: 0.5, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mini-cart-total-value shrink-0 text-gold-200"
                  >
                    ₹{grandTotal}
                  </motion.strong>
                </span>
              </div>
              <span className="mini-cart-currency shrink-0 self-end text-[9px] text-cream-100/45 sm:self-auto">INR</span>
            </div>
            <div className="mini-cart-shipping mb-2 sm:mb-2.5">
              <div className="mini-cart-shipping-copy mb-1 flex items-center justify-between gap-2 text-[9px] text-cream-100/70">
                <span className="mini-cart-shipping-message flex min-w-0 items-center gap-1.5 truncate">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-gold-300" aria-hidden="true" />
                  {freeShippingUnlocked
                    ? 'Free shipping unlocked'
                    : `Add ₹${freeShippingAmountRemaining} more for Free Shipping`}
                </span>
                <span className="mini-cart-shipping-percent shrink-0 text-gold-200">{freeShippingProgress}%</span>
              </div>
              <div className="mini-cart-progress-track h-1.5 w-full overflow-hidden rounded-full bg-white/10 sm:h-1">
                <motion.div
                  initial={false}
                  animate={{ width: `${freeShippingProgress}%` }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: LUXURY_EASE }}
                  className="mini-cart-progress-fill h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-200"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={openCart}
              className="mini-cart-open-button flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold-200/60 bg-gradient-to-r from-gold-300 to-gold-200 px-3 py-1.5 text-[11px] font-extrabold text-forest-950 shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-100 sm:min-h-10 sm:px-4 sm:py-2 sm:text-xs"
            >
              <ShoppingBag className="mini-cart-button-icon h-3.5 w-3.5" aria-hidden="true" />
              Open full cart <ArrowRight className="mini-cart-button-arrow h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
