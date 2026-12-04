import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ShieldAlert,
  ShieldCheck,
  Truck,
  CreditCard,
  QrCode,
  Building,
  Banknote,
  CheckCircle,
  ArrowRight,
  ChevronDown,
  Lock,
  Tag,
  Info,
  Leaf,
  Wifi,
  UserRound,
  CalendarDays,
  Copy,
  Check,
} from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { createOrder, rememberOrderAccess } from '../services/orders.js';
import { getCustomerSession } from '../services/customerAccount.js';
import { Reveal } from '../components/LuxuryMotion';

const indianStates = [
  'Karnataka',
  'Maharashtra',
  'Goa',
  'Kerala',
  'Tamil Nadu',
  'Telangana',
  'Andhra Pradesh',
  'Delhi',
  'Gujarat',
  'Rajasthan',
  'West Bengal',
  'Punjab',
  'Haryana',
  'Madhya Pradesh',
  'Uttar Pradesh'
];

const countries = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'SG', name: 'Singapore' },
  { code: 'DE', name: 'Germany' }
];

const emptyCardDetails = { number: '', holder: '', expiry: '', cvv: '' };
const merchantUpiId = import.meta.env.VITE_MERCHANT_UPI_ID?.trim() || '';

const formatCardNumber = (value) => value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const formatExpiry = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

const detectCardNetwork = (value) => {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'Visa';

  const firstTwo = Number(digits.slice(0, 2));
  const firstFour = Number(digits.slice(0, 4));
  if ((firstTwo >= 51 && firstTwo <= 55) || (firstFour >= 2221 && firstFour <= 2720)) {
    return 'Mastercard';
  }

  return '';
};

const passesLuhnCheck = (value) => {
  const digits = value.replace(/\D/g, '');
  let sum = 0;
  let doubleDigit = false;

  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) digit = digit * 2 > 9 ? digit * 2 - 9 : digit * 2;
    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return digits.length > 0 && sum % 10 === 0;
};

const getCardFieldError = (field, value) => {
  if (field === 'number') {
    const digits = value.replace(/\D/g, '');
    if (!digits) return 'Enter a card number.';
    if (digits.length < 13 || digits.length > 19 || !passesLuhnCheck(digits)) {
      return 'Enter a valid 13-19 digit card number.';
    }
  }

  if (field === 'holder') {
    const name = value.trim();
    if (!name) return 'Enter the name shown on the card.';
    if (name.length < 2 || !/^[\p{L} .'-]+$/u.test(name)) return 'Enter a valid cardholder name.';
  }

  if (field === 'expiry') {
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 4) return 'Enter expiry as MM/YY.';

    const month = Number(digits.slice(0, 2));
    const year = 2000 + Number(digits.slice(2));
    const now = new Date();
    if (month < 1 || month > 12) return 'Enter a month from 01 to 12.';
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      return 'This card has expired.';
    }
  }

  if (field === 'cvv' && !/^\d{3,4}$/.test(value)) return 'Enter a 3 or 4 digit security code.';
  return '';
};

function CardPaymentPanel({ cardDetails, cardErrors, isCvvFocused, setIsCvvFocused, onFieldChange, onFieldBlur, prefersReducedMotion }) {
  const cardNetwork = detectCardNetwork(cardDetails.number);
  const CardTransform = prefersReducedMotion ? 'div' : motion.div;
  const cardPreviewNumber = formatCardNumber(cardDetails.number) || '\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022';
  const cardPreviewHolder = cardDetails.holder.trim().toUpperCase() || 'CARD HOLDER';
  const cardPreviewExpiry = formatExpiry(cardDetails.expiry) || 'MM/YY';
  const fieldClassName = 'h-11 w-full rounded-xl border border-gold-200 bg-white px-3 pl-10 text-sm text-forest-950 shadow-sm outline-none transition placeholder:text-stone-400 focus:border-gold-500 focus:ring-4 focus:ring-gold-400/15';

  const fields = [
    { key: 'number', id: 'card-number', name: 'cardNumber', label: 'Card Number', placeholder: 'Card number', icon: CreditCard, type: 'text', inputMode: 'numeric', maxLength: 23, value: formatCardNumber(cardDetails.number) },
    { key: 'holder', id: 'card-holder', name: 'cardHolder', label: 'Cardholder Name', placeholder: 'Name on card', icon: UserRound, type: 'text', maxLength: 80, value: cardDetails.holder },
    { key: 'expiry', id: 'card-expiry', name: 'cardExpiry', label: 'Expiry Date', placeholder: 'MM/YY', icon: CalendarDays, type: 'text', inputMode: 'numeric', maxLength: 5, value: formatExpiry(cardDetails.expiry), compact: true },
    { key: 'cvv', id: 'card-cvv', name: 'cardCvv', label: 'CVV', placeholder: 'CVV', icon: Lock, type: 'password', inputMode: 'numeric', maxLength: 4, value: cardDetails.cvv, compact: true }
  ];

  const renderField = (field) => {
    const Icon = field.icon;
    const errorId = `${field.id}-error`;
    return (
      <div key={field.key} className="min-w-0">
        <label htmlFor={field.id} className="mb-1 block text-[11px] font-semibold text-stone-700">{field.label}</label>
        <div className="relative">
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-800" aria-hidden="true" />
          <input
            id={field.id}
            name={field.name}
            type={field.type}
            inputMode={field.inputMode}
            autoComplete="off"
            spellCheck="false"
            maxLength={field.maxLength}
            value={field.value}
            onChange={(event) => onFieldChange(field.key, event.target.value)}
            onFocus={field.key === 'cvv' ? () => setIsCvvFocused(true) : undefined}
            onBlur={() => {
              if (field.key === 'cvv') setIsCvvFocused(false);
              onFieldBlur(field.key);
            }}
            aria-required="true"
            aria-invalid={Boolean(cardErrors[field.key])}
            aria-describedby={cardErrors[field.key] ? errorId : undefined}
            placeholder={field.placeholder}
            className={field.compact ? `${fieldClassName} px-2 pl-9` : fieldClassName}
          />
        </div>
        <p id={errorId} aria-live="polite" className="min-h-[14px] pt-0.5 text-[10px] text-red-700">{cardErrors[field.key] || ''}</p>
      </div>
    );
  };

  return (
    <div className="grid min-w-0 grid-cols-1 items-center gap-5 xl:grid-cols-2 xl:gap-6">
      <div className="min-w-0 space-y-2">
        <div className="relative mx-auto w-full max-w-[28rem] [perspective:1400px]" aria-label="Interactive NS SOANS INDIAN FARM payment card preview">
          <CardTransform
            data-testid="payment-card-preview"
            data-side={isCvvFocused ? 'back' : 'front'}
            className="relative aspect-[1.586/1] w-full"
            {...(prefersReducedMotion
              ? { style: { transformStyle: 'preserve-3d' } }
              : { animate: { rotateY: isCvvFocused ? 180 : 0 }, transition: { type: 'spring', stiffness: 110, damping: 18 }, style: { transformStyle: 'preserve-3d' } })}
          >
            <div
              data-testid="payment-card-front"
              aria-hidden={isCvvFocused}
              className={`absolute inset-0 overflow-hidden rounded-[1.35rem] border border-gold-200/50 bg-[#092719] p-4 text-white shadow-[0_18px_36px_rgba(5,22,12,0.38),0_0_24px_rgba(235,203,66,0.19)] sm:rounded-[1.6rem] sm:p-5 ${prefersReducedMotion && isCvvFocused ? 'invisible' : ''}`}
              style={{
                backfaceVisibility: 'hidden',
                background: 'radial-gradient(ellipse at 15% 10%, rgba(28,104,57,.72), transparent 42%), linear-gradient(135deg, #0b311c 0%, #06150d 56%, #0b2a19 100%)'
              }}
            >
              <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: 'linear-gradient(132deg, transparent 30%, rgba(235,203,66,.16) 48%, transparent 56%), radial-gradient(ellipse at 100% 0%, rgba(235,203,66,.16), transparent 36%)' }} />
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-2/5 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.08] to-transparent"
                animate={prefersReducedMotion ? undefined : { x: ['-100%', '280%'] }}
                transition={prefersReducedMotion ? undefined : { duration: 7, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
              />
              <div className="relative flex h-full flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Leaf className="h-7 w-7 shrink-0 text-gold-300 drop-shadow-[0_0_8px_rgba(235,203,66,.45)] sm:h-8 sm:w-8" aria-hidden="true" />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[10px] font-extrabold tracking-[0.14em] text-cream-50 sm:text-xs">NS SOANS</p>
                      <p className="truncate text-[8px] font-semibold tracking-[0.12em] text-gold-200 sm:text-[9px]">INDIAN FARM</p>
                    </div>
                  </div>
                  <Wifi className="h-6 w-6 shrink-0 rotate-90 text-gold-300 sm:h-7 sm:w-7" aria-label="Contactless" />
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative h-8 w-10 shrink-0 overflow-hidden rounded-lg border border-yellow-100/70 bg-gradient-to-br from-yellow-100 via-yellow-400 to-amber-600 shadow-[0_2px_8px_rgba(0,0,0,.28)] sm:h-9 sm:w-12" aria-label="Metallic card chip">
                    <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-amber-900/35" />
                    <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-amber-900/35" />
                    <span className="absolute left-1 top-1/2 h-3 w-2 -translate-y-1/2 rounded border border-amber-900/35 sm:h-4 sm:w-2.5" />
                    <span className="absolute right-1 top-1/2 h-3 w-2 -translate-y-1/2 rounded border border-amber-900/35 sm:h-4 sm:w-2.5" />
                  </div>
                  <span className="h-px flex-1 bg-gradient-to-r from-gold-300/40 to-transparent" />
                </div>

                <div className="min-w-0">
                  <p data-testid="payment-card-number-preview" className="truncate font-mono text-[clamp(.72rem,2vw,1rem)] font-medium tracking-[0.12em] text-white drop-shadow sm:tracking-[0.16em]">{cardPreviewNumber}</p>
                  <div className="mt-2 flex items-end justify-between gap-2 sm:mt-3">
                    <div className="min-w-0">
                      <p className="text-[7px] font-medium uppercase tracking-[0.16em] text-white/55 sm:text-[8px]">Card holder</p>
                      <p data-testid="payment-card-holder-preview" className="mt-0.5 truncate text-[9px] font-semibold uppercase tracking-[0.09em] text-white sm:text-[10px]">{cardPreviewHolder}</p>
                    </div>
                    <div className="shrink-0">
                      <p className="text-[7px] font-medium uppercase tracking-[0.12em] text-white/55 sm:text-[8px]">Valid thru</p>
                      <p data-testid="payment-card-expiry-preview" className="mt-0.5 text-[9px] font-semibold tracking-[0.08em] text-white sm:text-[10px]">{cardPreviewExpiry}</p>
                    </div>
                    <div className="min-w-[2.5rem] shrink-0 text-right text-gold-200">
                      {cardNetwork === 'Visa' && <span data-testid="payment-card-network" className="text-sm font-black italic tracking-tight sm:text-base">VISA</span>}
                      {cardNetwork === 'Mastercard' && (
                        <span data-testid="payment-card-network" className="inline-flex items-center" aria-label="Mastercard">
                          <span className="h-4 w-4 rounded-full bg-red-500/90" />
                          <span className="-ml-1.5 h-4 w-4 rounded-full bg-amber-400/90" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div
              data-testid="payment-card-back"
              aria-hidden={!isCvvFocused}
              className={`absolute inset-0 overflow-hidden rounded-[1.35rem] border border-gold-200/50 bg-[#08170f] text-white shadow-[0_18px_36px_rgba(5,22,12,0.38),0_0_24px_rgba(235,203,66,0.16)] sm:rounded-[1.6rem] ${prefersReducedMotion && !isCvvFocused ? 'invisible' : ''}`}
              style={{ backfaceVisibility: 'hidden', transform: prefersReducedMotion ? 'rotateY(0deg)' : 'rotateY(180deg)', background: 'linear-gradient(140deg, #0b2d1b 0%, #06140c 65%, #0b2417 100%)' }}
            >
              <div className="absolute inset-x-0 top-[18%] h-[22%] bg-gradient-to-r from-black via-[#171a17] to-black shadow-inner" />
              <div className="absolute inset-x-5 bottom-5 sm:inset-x-6 sm:bottom-6">
                <div className="flex items-center gap-3 rounded-md bg-white/90 px-3 py-2 text-forest-950">
                  <span className="h-5 flex-1 rounded-sm bg-[repeating-linear-gradient(0deg,rgba(9,39,25,.08)_0px,rgba(9,39,25,.08)_1px,transparent_1px,transparent_3px)]" aria-hidden="true" />
                  <span className="shrink-0 text-right">
                    <span className="block text-[7px] font-semibold uppercase tracking-wider text-stone-500">CVV</span>
                    <span data-testid="payment-card-cvv-preview" className="block font-mono text-sm font-bold tracking-[0.2em]">{'\u2022\u2022\u2022'}</span>
                  </span>
                </div>
                <p className="mt-2 text-right text-[7px] uppercase tracking-[0.18em] text-white/45">NS SOANS INDIAN FARM</p>
              </div>
            </div>
          </CardTransform>
        </div>
        <p className="text-center text-[10px] text-stone-500">Interactive card preview</p>
      </div>

      <div className="min-w-0 space-y-3">
        <div>
          <h3 className="text-base font-bold text-forest-950 sm:text-lg">Debit &amp; Credit Cards</h3>
          <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">Card payments are currently unavailable online.</p>
        </div>
        <div className="space-y-2">
          {renderField(fields[0])}
          {renderField(fields[1])}
          <div className="grid grid-cols-2 gap-3">
            {renderField(fields[2])}
            {renderField(fields[3])}
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-forest-100 bg-white/75 p-2.5 text-[10px] leading-relaxed text-forest-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-800" aria-hidden="true" />
          <p>Card details entered here are not saved or transmitted. Do not enter real card details while online checkout is unavailable.</p>
        </div>
      </div>
    </div>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const {
    cart,
    promoCode,
    discountPercent,
    shippingMethod,
    setShippingMethod,
    applyPromoCode,
    removePromoCode,
    getSubtotal,
    getDiscountAmount,
    getFreeShippingAmountRemaining,
    getFreeShippingProgress,
    hasUnlockedFreeShipping,
    getShippingCost,
    getGrandTotal,
    clearCart
  } = useCartStore();

  // Form State
  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: ''
  });
  const editedFields = useRef(new Set());
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    getCustomerSession().then((session) => {
      if (!active || !session.authenticated) return;
      setSignedIn(true);
      const saved = { ...session.checkoutDetails, email: session.customer.email };
      setFormData((previous) => {
        const updated = { ...previous };
        for (const field of /** @type {(keyof typeof updated)[]} */ (Object.keys(updated))) {
          if (!editedFields.current.has(field) && saved[field]) updated[field] = saved[field];
        }
        return updated;
      });
      if (!editedFields.current.has('country') && saved.country) {
        setShippingMethod(saved.country === 'IN' ? 'standard' : 'intl');
      }
    }).catch(() => {
      // Checkout stays available while the account service is unavailable.
    });
    return () => { active = false; };
  }, [setShippingMethod]);

  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'upi', 'card', 'netbanking', 'cod'
  const [cardDetails, setCardDetails] = useState(emptyCardDetails);
  const [cardErrors, setCardErrors] = useState({});
  const [isCvvFocused, setIsCvvFocused] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const orderSubmissionInFlight = useRef(false);
  const [upiCopyState, setUpiCopyState] = useState('idle');
  const prefersReducedMotion = useReducedMotion();

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const freeShippingAmountRemaining = getFreeShippingAmountRemaining();
  const freeShippingProgress = getFreeShippingProgress();
  const freeShippingUnlocked = hasUnlockedFreeShipping();
  const shippingCost = getShippingCost();
  const grandTotal = getGrandTotal();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    editedFields.current.add(name);
    setFormData((prev) => ({ ...prev, [name]: value }));

    // If international country chosen, automatically switch shipping method to 'intl'
    if (name === 'country') {
      if (value !== 'IN') {
        setShippingMethod('intl');
      } else {
        setShippingMethod('standard');
      }
    }
  };

  const handleCardFieldChange = (field, value) => {
    const normalizedValue = field === 'number'
      ? value.replace(/\D/g, '').slice(0, 19)
      : field === 'expiry'
        ? value.replace(/\D/g, '').slice(0, 4)
        : field === 'cvv'
          ? value.replace(/\D/g, '').slice(0, 4)
          : value.slice(0, 80);

    setCardDetails((previous) => ({ ...previous, [field]: normalizedValue }));
    setCardErrors((previous) => {
      if (!previous[field]) return previous;
      return { ...previous, [field]: getCardFieldError(field, normalizedValue) };
    });
  };

  const handleCardFieldBlur = (field) => {
    setCardErrors((previous) => ({ ...previous, [field]: getCardFieldError(field, cardDetails[field]) }));
  };

  const handleCopyMerchantUpiId = async () => {
    if (!merchantUpiId || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(merchantUpiId);
      setUpiCopyState('copied');
      window.setTimeout(() => setUpiCopyState('idle'), 1800);
    } catch {
      setUpiCopyState('error');
      window.setTimeout(() => setUpiCopyState('idle'), 2200);
    }
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyPromoCode(couponInput);
    setCouponMsg(res);
    if (res.success) setCouponInput('');
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();
    if (orderSubmissionInFlight.current) return;
    setCheckoutError('');

    if (paymentMethod !== 'cod') {
      setCheckoutError('Online payments are not available yet. Choose Cash on Delivery to place this order.');
      return;
    }

    orderSubmissionInFlight.current = true;
    setIsSubmitting(true);
    try {
      const order = await createOrder({
        customer: {
          ...(formData.email.trim() ? { email: formData.email } : {}),
          phone: formData.phone,
          firstName: formData.firstName,
          lastName: formData.lastName
        },
        address: {
          address: formData.address,
          city: formData.city,
          state: formData.state,
          postalCode: formData.postalCode,
          country: formData.country
        },
        shippingMethod,
        paymentMethod: 'COD',
        ...(promoCode ? { couponCode: promoCode } : {}),
        items: cart.map(({ productId, weight, quantity }) => ({ productId, weight, quantity }))
      });

      if (order.accessToken) rememberOrderAccess(order.orderNumber, order.accessToken);
      clearCart();
      navigate('/order-confirmation/' + encodeURIComponent(order.orderNumber));
    } catch (error) {
      setCheckoutError(error?.message || 'We could not save your order. Please check your details and try again.');
    } finally {
      orderSubmissionInFlight.current = false;
      setIsSubmitting(false);
    }
  };

  // If cart is empty or contains items without active prices, show catalogue inquiry notice
  const hasPricedCartItems =
    cart.length > 0 &&
    cart.every((item) => item.price !== null && item.price !== undefined && item.price > 0);

  if (!hasPricedCartItems) {
    return (
      <div className="min-h-[70vh] bg-cream-50 flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 border border-gold-500/30 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-3xl bg-forest-900 text-gold-300 flex items-center justify-center mx-auto shadow-md">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-forest-100 text-forest-900 border border-forest-200 inline-block">
              Catalogue Mode Active
            </span>
            <h1 className="text-2xl sm:text-3xl font-black font-serif text-forest-950">
              {cart.length === 0 ? 'Your Cart Is Empty' : 'A Product Is Not Available for Checkout'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {cart.length === 0
                ? 'Add products to your cart before continuing to checkout.'
                : 'One or more cart items do not have an active price. Remove those items or choose an available product variant to continue.'}
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/cart"
              className="w-full sm:w-auto gold-btn px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
            >
              Return to cart
            </Link>
            <Link
              to="/shop"
              className="w-full sm:w-auto forest-btn px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2"
            >
              <span>Browse Catalogue</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream-50 py-10 px-4 sm:px-6 lg:px-8">
      <Reveal className="max-w-7xl mx-auto">
        {/* Checkout Availability Notice */}
        <div className="mb-8 p-4 rounded-3xl bg-amber-50 border-2 border-amber-300 text-amber-900 flex items-start sm:items-center gap-3 shadow-sm">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
          <div className="text-xs leading-relaxed">
            <strong className="font-bold">Cash on Delivery.</strong> Pay when your order arrives.
          </div>
        </div>
        {!signedIn && (
          <p className="mb-6 text-center text-xs text-stone-600">
            Checking out as a guest. Already have an account?{' '}
            <Link to="/account?next=checkout" className="font-bold text-forest-800 underline underline-offset-2">Sign in</Link>
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Form: Customer Details, Address, Shipping, Payment */}
          <form onSubmit={handlePlaceOrder} className="lg:col-span-7 space-y-8">
            {/* Contact Information */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <h2 className="text-base font-serif font-black text-forest-950">
                  Contact Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-bold text-stone-700 mb-1">
                    Email address (optional)
                  </label>
                  <input
                    type="email"
                    id="checkout-email"
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="Email address"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-phone" className="block text-xs font-bold text-stone-700 mb-1">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    id="checkout-phone"
                    required
                    name="phone"
                    autoComplete="tel"
                    maxLength={25}
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Mobile phone"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Address */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <h2 className="text-base font-serif font-black text-forest-950">
                  Shipping Address
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-first-name" className="block text-xs font-bold text-stone-700 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    id="checkout-first-name"
                    required
                    name="firstName"
                    autoComplete="given-name"
                    maxLength={80}
                    value={formData.firstName}
                    onChange={handleInputChange}
                    placeholder="First name"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-last-name" className="block text-xs font-bold text-stone-700 mb-1">
                    Last name (optional)
                  </label>
                  <input
                    type="text"
                    id="checkout-last-name"
                    name="lastName"
                    autoComplete="family-name"
                    maxLength={80}
                    value={formData.lastName}
                    onChange={handleInputChange}
                    placeholder="Last name"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-country" className="block text-xs font-bold text-stone-700 mb-1">
                  Country / Region *
                </label>
                <select
                  name="country"
                  id="checkout-country"
                  autoComplete="country"
                  required
                  value={formData.country}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl bg-white focus:border-gold-500 focus:outline-none"
                >
                  <option value="" disabled>Select country / region</option>
                  {formData.country && !countries.some((country) => country.code === formData.country) && (
                    <option value={formData.country}>{formData.country}</option>
                  )}
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} {c.code !== 'IN' ? '(International Shipping)' : '(Domestic)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs font-bold text-stone-700 mb-1">
                  Street Address &amp; House/Apartment No. *
                </label>
                <input
                  type="text"
                  required
                  name="address"
                  id="checkout-address"
                  autoComplete="street-address"
                  maxLength={240}
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="House / street address"
                  className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="checkout-city" className="block text-xs font-bold text-stone-700 mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    name="city"
                    id="checkout-city"
                    autoComplete="address-level2"
                    maxLength={100}
                    value={formData.city}
                    onChange={handleInputChange}
                    placeholder="City"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-state" className="block text-xs font-bold text-stone-700 mb-1">
                    State / Province *
                  </label>
                  {formData.country === 'IN' ? (
                    <select
                      name="state"
                      id="checkout-state"
                      autoComplete="address-level1"
                      value={formData.state}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl bg-white focus:border-gold-500 focus:outline-none"
                    >
                      <option value="" disabled>Select state</option>
                      {formData.state && !indianStates.includes(formData.state) && (
                        <option value={formData.state}>{formData.state}</option>
                      )}
                      {indianStates.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      name="state"
                      id="checkout-state"
                      autoComplete="address-level1"
                      maxLength={100}
                      value={formData.state}
                      onChange={handleInputChange}
                      placeholder="Province / State"
                      className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label htmlFor="checkout-postal-code" className="block text-xs font-bold text-stone-700 mb-1">
                    PIN / ZIP Code *
                  </label>
                  <input
                    type="text"
                    required
                    name="postalCode"
                    id="checkout-postal-code"
                    autoComplete="postal-code"
                    maxLength={20}
                    value={formData.postalCode}
                    onChange={handleInputChange}
                    placeholder="PIN / ZIP code"
                    className="w-full px-3 py-2.5 text-xs border border-stone-200 rounded-xl focus:border-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Shipping Method */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <h2 className="text-base font-serif font-black text-forest-950">
                  Delivery Method
                </h2>
              </div>

              {formData.country === 'IN' ? (
                <div className="space-y-3">
                  <label
                    onClick={() => setShippingMethod('standard')}
                    className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                      shippingMethod === 'standard'
                        ? 'border-forest-900 bg-forest-50/60 ring-2 ring-forest-800'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shipMethod"
                        checked={shippingMethod === 'standard'}
                        onChange={() => setShippingMethod('standard')}
                        className="text-forest-800"
                      />
                      <div>
                        <strong className="text-xs font-bold text-forest-950 block">
                          Standard Ground Delivery (India)
                        </strong>
                        <span className="text-[11px] text-stone-500">
                          Dispatched from Kundapura, Karnataka • 3–5 business days
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-black text-forest-900">
                      {freeShippingUnlocked ? (
                        <span className="text-emerald-700 font-bold uppercase">FREE</span>
                      ) : (
                        '₹70'
                      )}
                    </span>
                  </label>

                  <label
                    onClick={() => setShippingMethod('express')}
                    className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                      shippingMethod === 'express'
                        ? 'border-forest-900 bg-forest-50/60 ring-2 ring-forest-800'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shipMethod"
                        checked={shippingMethod === 'express'}
                        onChange={() => setShippingMethod('express')}
                        className="text-forest-800"
                      />
                      <div>
                        <strong className="text-xs font-bold text-forest-950 block">
                          Express Air Priority Cargo
                        </strong>
                        <span className="text-[11px] text-stone-500">
                          Priority flight dispatch • 24–48 hours to major metros
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-black text-forest-900">₹150</span>
                  </label>
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-forest-800 bg-forest-50/80">
                  <div className="flex items-center justify-between">
                    <div>
                      <strong className="text-xs font-bold text-forest-950 block">
                        International Express Air (DHL / FedEx Cross-Border)
                      </strong>
                      <span className="text-[11px] text-stone-600">
                        Full tracking to {countries.find((c) => c.code === formData.country)?.name} • 5–8 business days
                      </span>
                    </div>
                    <span className="text-xs font-black text-forest-950">₹1,850</span>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method Options */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <h2 className="text-base font-serif font-black text-forest-950">
                  Payment Options
                </h2>
              </div>

              {/* Payment selector tabs */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { id: 'upi', label: 'UPI / QR', icon: QrCode },
                  { id: 'card', label: 'Cards', icon: CreditCard },
                  { id: 'netbanking', label: 'NetBanking', icon: Building },
                  { id: 'cod', label: 'Cash on Delivery', icon: Banknote }
                ].map((pm) => {
                  const Icon = pm.icon;
                  const isSelected = paymentMethod === pm.id;
                  return (
                    <motion.button
                      key={pm.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setPaymentMethod(pm.id);
                        setIsCvvFocused(false);
                      }}
                      whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                      className={isSelected
                        ? 'relative isolate overflow-hidden rounded-2xl border border-forest-900 p-3 text-center text-gold-300 shadow-sm ring-2 ring-gold-500/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500'
                        : 'relative isolate overflow-hidden rounded-2xl border border-stone-200 bg-white p-3 text-center text-stone-600 transition-colors hover:border-gold-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500'}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="checkout-payment-option-highlight"
                          className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-br from-forest-900 to-[#06190f]"
                          transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 30 }}
                        />
                      )}
                      <Icon className={isSelected ? 'relative z-10 mx-auto mb-1 h-5 w-5 text-gold-300' : 'relative z-10 mx-auto mb-1 h-5 w-5 text-forest-800'} aria-hidden="true" />
                      <span className="relative z-10 block text-xs font-bold">{pm.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Payment Details Preview */}
              <div className={paymentMethod === 'upi'
                ? 'overflow-hidden rounded-[1.4rem] border border-gold-400/70 bg-[#06180e] p-0 shadow-[0_18px_45px_rgba(5,32,17,.22),0_0_24px_rgba(235,203,66,.13)]'
                : 'rounded-2xl border border-stone-200 bg-cream-50 p-3 sm:p-4'}>
                <AnimatePresence mode="wait" initial={false}>
                  {paymentMethod === 'upi' && (
                    <motion.div
                      key="upi-payment-panel"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                      className="relative overflow-hidden"
                    >
                      <div className="relative isolate overflow-hidden border-b border-gold-400/50 bg-[radial-gradient(ellipse_at_72%_0%,rgba(235,203,66,.2),transparent_38%),linear-gradient(115deg,#0b321e,#06180e_60%,#0b2919)] px-4 py-4 sm:px-6 sm:py-5">
                        <motion.span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-[-35%] w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent"
                          animate={prefersReducedMotion ? undefined : { x: ['0%', '470%'] }}
                          transition={prefersReducedMotion ? undefined : { duration: 8, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' }}
                        />
                        <div className="relative flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                            <div className="shrink-0 border-r border-gold-300/40 pr-3 sm:pr-5">
                              <div className="flex items-center gap-1 text-[1.7rem] font-black italic leading-none tracking-[-0.1em] text-white sm:text-4xl">
                                <span>UPI</span><span className="text-gold-300">›</span>
                              </div>
                              <span className="mt-1 block text-[8px] italic text-white/70 sm:text-[9px]">Unified Payments Interface</span>
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-lg font-bold text-white sm:text-2xl">Pay with UPI</h3>
                              <p className="mt-0.5 text-[11px] text-white/75 sm:text-sm">Scan QR or enter UPI ID</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 rounded-xl border border-gold-300/30 bg-black/15 px-2.5 py-2 text-gold-200 sm:px-3">
                            <ShieldCheck className="h-5 w-5 shrink-0 text-gold-300" aria-hidden="true" />
                            <span className="text-[10px] font-semibold leading-tight sm:text-xs">Payment setup<br /><span className="font-normal text-white/70">Merchant details pending</span></span>
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-3 p-3 sm:gap-4 sm:p-5 lg:grid-cols-[1.15fr_.85fr]">
                        <div className="rounded-2xl border border-gold-200/80 bg-[linear-gradient(145deg,#fffdf5,#f8f0d9)] p-4 shadow-[0_6px_22px_rgba(235,203,66,.13)] sm:p-5">
                          <label htmlFor="checkout-merchant-upi" className="block text-base font-bold text-forest-950 sm:text-lg">Enter Your UPI ID</label>
                          <div className="mt-3 flex flex-col gap-2 min-[430px]:flex-row">
                            <div className="relative min-w-0 flex-1">
                              <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-800" aria-hidden="true" />
                              <input
                                id="checkout-merchant-upi"
                                type="text"
                                value={merchantUpiId}
                                readOnly
                                aria-label="Merchant UPI ID"
                                placeholder="Merchant UPI ID will appear here"
                                className="h-12 w-full min-w-0 rounded-xl border border-[#e7d6ad] bg-white px-3 pl-10 text-sm text-forest-950 shadow-sm outline-none placeholder:text-stone-500 focus:border-gold-500 focus:ring-4 focus:ring-gold-400/15"
                              />
                            </div>
                            <motion.button
                              type="button"
                              onClick={handleCopyMerchantUpiId}
                              disabled={!merchantUpiId}
                              whileHover={prefersReducedMotion || !merchantUpiId ? undefined : { y: -1 }}
                              whileTap={prefersReducedMotion || !merchantUpiId ? undefined : { scale: 0.97 }}
                              className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-600 bg-gradient-to-br from-[#ffe58a] via-[#f2bd35] to-[#d99512] px-4 text-sm font-bold text-[#241704] shadow-[0_4px_12px_rgba(194,135,20,.23)] transition enabled:hover:shadow-[0_6px_18px_rgba(235,180,42,.34)] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <AnimatePresence mode="wait" initial={false}>
                                {upiCopyState === 'copied'
                                  ? <motion.span key="copied" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="flex items-center gap-2"><Check className="h-4 w-4" />Copied</motion.span>
                                  : <motion.span key="copy" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="flex items-center gap-2"><Copy className="h-4 w-4" />{upiCopyState === 'error' ? 'Try again' : 'Copy'}</motion.span>}
                              </AnimatePresence>
                            </motion.button>
                          </div>
                          <p className="mt-1.5 min-h-4 text-[10px] leading-relaxed text-stone-600" aria-live="polite">
                            {merchantUpiId
                              ? upiCopyState === 'copied' ? 'Merchant UPI ID copied.' : upiCopyState === 'error' ? 'Unable to copy. Please try again.' : 'Use the configured merchant ID in your UPI app.'
                              : 'Merchant UPI ID is not configured yet.'}
                          </p>

                          <div className="my-3 flex items-center gap-3 text-[10px] font-bold text-forest-900 sm:my-4">
                            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500 to-amber-500" />
                            <span className="grid h-8 w-8 place-items-center rounded-full border border-amber-500 bg-gradient-to-br from-[#fff2ac] to-[#f3bf37] text-xs shadow-sm">OR</span>
                            <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-500 to-amber-500" />
                          </div>

                          <div>
                            <h4 className="text-base font-bold text-forest-950 sm:text-lg">Scan QR Code</h4>
                            <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">Open any supported UPI app and scan the merchant QR.</p>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2 min-[430px]:grid-cols-4">
                            {[
                              { name: 'GPay', mark: 'G', color: 'text-blue-700' },
                              { name: 'PhonePe', mark: 'पे', color: 'text-violet-700' },
                              { name: 'Paytm UPI', mark: 'Pay', color: 'text-sky-800' },
                              { name: 'BHIM', mark: '›', color: 'text-emerald-700' },
                            ].map((app) => (
                              <div key={app.name} className="flex min-h-[58px] flex-col items-center justify-center rounded-xl border border-[#eee1c4] bg-white/75 px-2 py-2 text-center shadow-sm sm:min-h-[66px]">
                                <span aria-hidden="true" className={`text-lg font-black leading-none ${app.color}`}>{app.mark}</span>
                                <span className="mt-1 text-[10px] font-bold text-stone-800">{app.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="relative flex min-h-[245px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-gold-400/45 bg-[radial-gradient(ellipse_at_50%_48%,rgba(235,203,66,.15),transparent_48%),linear-gradient(145deg,#0b321e,#04150b_70%,#0b2819)] px-4 py-5 text-center shadow-[inset_0_0_35px_rgba(235,203,66,.06)] sm:min-h-[300px]">
                          <motion.span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-5 rounded-[1.5rem] border border-gold-300/20"
                            animate={prefersReducedMotion ? undefined : { opacity: [0.25, 0.65, 0.25], scale: [0.99, 1.015, 0.99] }}
                            transition={prefersReducedMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                          />
                          <div className="relative grid aspect-square w-[min(62vw,190px)] place-items-center rounded-2xl border-[5px] border-[#e8bf3e] bg-[#fffdf7] p-4 shadow-[0_0_0_3px_rgba(255,255,255,.35),0_0_28px_rgba(235,203,66,.3)] sm:w-[min(100%,220px)]">
                            <div className="grid h-full w-full place-items-center rounded-lg border border-dashed border-stone-300 bg-[repeating-linear-gradient(45deg,#f7f5ee_0px,#f7f5ee_8px,#efede4_8px,#efede4_16px)] text-stone-500">
                              <div className="flex flex-col items-center gap-2">
                                <QrCode className="h-16 w-16 text-forest-900/70 sm:h-[4.5rem] sm:w-[4.5rem]" aria-hidden="true" />
                                <span className="text-[9px] font-extrabold uppercase tracking-[0.12em]">QR placeholder</span>
                              </div>
                            </div>
                          </div>
                          <p className="relative mt-4 text-sm font-bold text-gold-200">Merchant QR not configured</p>
                          <p className="relative mt-1 max-w-xs text-[10px] leading-relaxed text-white/70 sm:text-xs">A verified merchant QR will appear here when payment setup is ready. This placeholder cannot be scanned.</p>
                        </div>
                      </div>
                      <div className="border-t border-gold-300/20 bg-black/20 px-4 py-2.5 text-center text-[10px] leading-relaxed text-white/75 sm:text-xs">
                        UPI payments are not active on this page. No payment is taken and no order is confirmed here.
                      </div>
                    </motion.div>
                  )}

                  {paymentMethod === 'card' && (
                    <motion.div
                      key="card-payment-panel"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                    >
                      <CardPaymentPanel
                        cardDetails={cardDetails}
                        cardErrors={cardErrors}
                        isCvvFocused={isCvvFocused}
                        setIsCvvFocused={setIsCvvFocused}
                        onFieldChange={handleCardFieldChange}
                        onFieldBlur={handleCardFieldBlur}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </motion.div>
                  )}

                  {paymentMethod === 'netbanking' && (
                    <motion.div
                      key="netbanking-payment-panel"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                      className="space-y-2"
                    >
                      <label htmlFor="checkout-bank" className="block text-sm font-bold text-forest-950">NetBanking</label>
                      <p className="text-xs text-stone-600">Online bank payments are currently unavailable.</p>
                      <select id="checkout-bank" disabled className="w-full rounded-xl border border-gold-200 bg-white p-3 text-sm text-stone-500 disabled:cursor-not-allowed disabled:bg-stone-100">
                        <option>HDFC Bank</option>
                        <option>State Bank of India (SBI)</option>
                        <option>ICICI Bank</option>
                        <option>Axis Bank</option>
                        <option>Kotak Mahindra Bank</option>
                        <option>Canara Bank</option>
                      </select>
                    </motion.div>
                  )}

                  {paymentMethod === 'cod' && (
                    <motion.div
                      key="cod-payment-panel"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                      className="space-y-1 text-stone-700"
                    >
                      <p className="text-sm font-bold text-forest-950">Cash on Delivery</p>
                      <p className="text-xs">Cash is collected when your order is delivered. Your order status remains pending until our team confirms it.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {checkoutError && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-800" role="alert">
                  {checkoutError}
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                className="gold-btn relative mt-2 flex min-h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl px-4 py-4 text-center text-xs font-extrabold uppercase tracking-wider shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 disabled:cursor-wait disabled:opacity-70"
              >
                <span>{isSubmitting ? 'Saving your order…' : 'Place order • ₹' + grandTotal}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Right Column: Order Summary Sidebar */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-gold-500/30 shadow-md sticky top-24 space-y-5">
              <h3 className="text-base font-serif font-black text-forest-950 pb-3 border-b border-stone-100">
                Order Items ({cart.length})
              </h3>

              <div className="rounded-xl border border-forest-100 bg-forest-50/70 p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-forest-900">
                  <span>
                    {freeShippingUnlocked
                      ? "Congratulations! You've unlocked FREE SHIPPING!"
                      : `Add ₹${freeShippingAmountRemaining} more for Free Shipping`}
                  </span>
                  <span className="shrink-0 text-[9px] font-bold text-forest-700">{freeShippingProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-500 to-forest-700 transition-all duration-500"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="max-h-64 overflow-y-auto space-y-3 pr-1 divide-y divide-stone-100">
                {cart.map((item) => (
                  <div key={item.cartItemId} className="pt-2 flex items-center gap-3">
                    <img
                      src={item.image || '/images/products/placeholder-product.svg'}
                      alt={item.name}
                      className="w-12 h-12 rounded-xl object-contain p-0.5 bg-stone-50 border border-stone-200 shrink-0"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/products/placeholder-product.svg';
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-forest-950 truncate">{item.name}</p>
                      <p className="text-[10px] text-stone-500">
                        {item.weight} &times; {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-black text-forest-950 shrink-0">
                      ₹{item.price * item.quantity}
                    </span>
                  </div>
                ))}
              </div>

              {/* Promo Form */}
              <div className="pt-2 border-t border-stone-100">
                {promoCode ? (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-gold-50 border border-gold-300 text-xs">
                    <span className="font-bold text-forest-900">
                      {promoCode} ({discountPercent}% OFF)
                    </span>
                    <button
                      type="button"
                      onClick={removePromoCode}
                      className="text-stone-400 hover:text-spice-600 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Discount Code"
                      className="flex-1 px-3 py-2 text-xs border border-stone-200 rounded-xl uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-forest-900 text-gold-300"
                    >
                      Apply
                    </button>
                  </div>
                )}
                {couponMsg && (
                  <p
                    className={`text-[10px] mt-1 ${
                      couponMsg.success ? 'text-emerald-700' : 'text-spice-600'
                    }`}
                  >
                    {couponMsg.message}
                  </p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-2 text-xs text-stone-600 pt-2 border-t border-stone-100">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-earth-900">₹{subtotal}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-semibold text-earth-900">
                    {shippingCost === 0 ? (
                      <span className="text-emerald-700 font-bold">FREE</span>
                    ) : (
                      `₹${shippingCost}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black text-forest-950 pt-2 border-t border-stone-200">
                  <span>Total Amount</span>
                  <span className="text-forest-900">₹{grandTotal}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

