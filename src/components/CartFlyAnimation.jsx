import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';

const CartFlyActionsContext = createContext(() => {});
const CartFlyStatusContext = createContext({ isFlying: false, arrivalSequence: 0 });

const FLIGHT_TIMES = [0, 0.18, 0.48, 0.78, 1];

function getCurvedFlightPath(deltaX, deltaY) {
  const distance = Math.max(1, Math.hypot(deltaX, deltaY));
  let perpendicularX = -deltaY / distance;
  let perpendicularY = deltaX / distance;

  // Keep the arc lifting toward the header when the target is above the product.
  if (perpendicularY > 0) {
    perpendicularX *= -1;
    perpendicularY *= -1;
  }

  const arcDepth = Math.min(150, Math.max(54, distance * 0.13));
  const control1 = {
    x: deltaX * 0.2 + perpendicularX * arcDepth * 0.48,
    y: deltaY * 0.14 + perpendicularY * arcDepth * 0.48
  };
  const control2 = {
    x: deltaX * 0.8 + perpendicularX * arcDepth * 0.2,
    y: deltaY * 0.88 + perpendicularY * arcDepth * 0.2
  };

  const points = FLIGHT_TIMES.map((time) => {
    const inverse = 1 - time;
    const inverseSquared = inverse * inverse;
    const timeSquared = time * time;
    const weight1 = 3 * inverseSquared * time;
    const weight2 = 3 * inverse * timeSquared;
    const weight3 = timeSquared * time;

    return {
      x: weight1 * control1.x + weight2 * control2.x + weight3 * deltaX,
      y: weight1 * control1.y + weight2 * control2.y + weight3 * deltaY
    };
  });

  return { control1, control2, points };
}

export function useCartFlyAnimation() {
  return useContext(CartFlyActionsContext);
}

export function useCartFlyStatus() {
  return useContext(CartFlyStatusContext);
}

export function CartFlyAnimationProvider({ children }) {
  const [flights, setFlights] = useState([]);
  const [arrivalSequence, setArrivalSequence] = useState(0);
  const activeFlightsRef = useRef([]);
  const nextFlightIdRef = useRef(0);
  const prefersReducedMotion = useReducedMotion();

  const flyToCart = useCallback((sourceElement, imageSource = '', productId = '') => {
    const targetElement = document.querySelector('[data-cart-fly-target]');
    const sourceRect = sourceElement?.getBoundingClientRect();
    const targetRect = targetElement?.getBoundingClientRect();
    const sourceImage = imageSource || sourceElement?.currentSrc || sourceElement?.src;

    if (
      prefersReducedMotion ||
      !sourceImage ||
      !sourceRect ||
      !targetRect ||
      sourceRect.width <= 0 ||
      sourceRect.height <= 0
    ) {
      setArrivalSequence((sequence) => sequence + 1);
      return;
    }

    const maxFlightSize = window.matchMedia('(max-width: 640px)').matches ? 132 : 172;
    const imageScale = Math.min(1, maxFlightSize / Math.max(sourceRect.width, sourceRect.height));
    const width = sourceRect.width * imageScale;
    const height = sourceRect.height * imageScale;
    const left = sourceRect.left + (sourceRect.width - width) / 2;
    const top = sourceRect.top + (sourceRect.height - height) / 2;
    const targetX = targetRect.left + targetRect.width / 2;
    const targetY = targetRect.top + targetRect.height / 2;
    const sourceX = left + width / 2;
    const sourceY = top + height / 2;
    const deltaX = targetX - sourceX;
    const deltaY = targetY - sourceY;
    const path = getCurvedFlightPath(deltaX, deltaY);
    const flight = {
      id: ++nextFlightIdRef.current,
      sourceImage,
      left,
      top,
      width,
      height,
      sourceX,
      sourceY,
      targetX,
      targetY,
      deltaX,
      deltaY,
      path: path.points,
      control1: path.control1,
      control2: path.control2,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      delay: Math.min(activeFlightsRef.current.length * 0.055, 0.22)
    };

    activeFlightsRef.current = [...activeFlightsRef.current, flight];
    setFlights(activeFlightsRef.current);
  }, [prefersReducedMotion]);

  const finishFlight = useCallback((flightId) => {
    activeFlightsRef.current = activeFlightsRef.current.filter((flight) => flight.id !== flightId);
    setFlights(activeFlightsRef.current);
    setArrivalSequence((sequence) => sequence + 1);
  }, []);

  const statusValue = useMemo(() => ({
    isFlying: flights.length > 0,
    arrivalSequence
  }), [flights.length, arrivalSequence]);

  return (
    <CartFlyActionsContext.Provider value={flyToCart}>
      <CartFlyStatusContext.Provider value={statusValue}>
        {children}
        {flights.length > 0 && createPortal(
          <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
            {flights.map((flight) => (
              <div
                key={flight.id}
                data-cart-fly-stage="true"
                style={{
                  position: 'fixed',
                  left: flight.left,
                  top: flight.top,
                  width: flight.width,
                  height: flight.height,
                  pointerEvents: 'none'
                }}
              >
                <motion.img
                  data-cart-fly-image="true"
                  src={flight.sourceImage}
                  alt=""
                  draggable="false"
                  initial={{ x: 0, y: 0, scale: 0.96, rotate: 0, opacity: 1 }}
                  animate={{
                    x: flight.path.map((point) => point.x),
                    y: flight.path.map((point) => point.y),
                    scale: [0.96, 1.08, 0.88, 0.42, 0.05],
                    rotate: [0, -8, 10, -6, 0],
                    opacity: [1, 1, 0.98, 0.9, 0]
                  }}
                  transition={{
                    duration: 0.85,
                    delay: flight.delay,
                    times: FLIGHT_TIMES,
                    ease: 'linear'
                  }}
                  onAnimationComplete={() => finishFlight(flight.id)}
                  className="pointer-events-none h-full w-full select-none object-contain"
                  style={{
                    transformOrigin: 'center center',
                    willChange: 'transform, opacity',
                    filter: 'drop-shadow(0 18px 16px rgba(8, 28, 17, 0.35))'
                  }}
                />
              </div>
            ))}
          </div>,
          document.body
        )}
      </CartFlyStatusContext.Provider>
    </CartFlyActionsContext.Provider>
  );
}

export const isCartPriceValid = (product, selectedWeight = null) => {
  const rawWeight =
    selectedWeight ||
    (product.weightOptions && product.weightOptions.length > 0
      ? product.weightOptions[0]
      : { weight: 'Standard', price: product.price });
  const liveVariant =
    product.weightOptions && rawWeight?.weight
      ? product.weightOptions.find((option) => option.weight === rawWeight.weight)
      : null;
  const latestPrice =
    liveVariant && liveVariant.price !== null && liveVariant.price !== undefined
      ? liveVariant.price
      : rawWeight?.price ?? product.price;
  const numericPrice = Number(latestPrice);

  return (
    latestPrice !== null &&
    latestPrice !== undefined &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0
  );
};
