import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import LoversTeaCartFlight from './LoversTeaCartFlight';

export default function LoversTeaFlightLayer({ flights, onComplete }) {
  return (
    <Canvas
      data-cart-3d-canvas="true"
      aria-label="3D LOVER'S TEA package flying to cart"
      camera={{ position: [0, 0, 1000], fov: 35, near: 1, far: 2200 }}
      dpr={[1, 1.6]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={({ gl }) => gl.setClearColor('#000000', 0)}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <ambientLight intensity={1.8} />
      <directionalLight position={[-350, 460, 560]} intensity={3.1} />
      <directionalLight position={[420, 170, -340]} intensity={0.85} />
      <Suspense fallback={null}>
        {flights.map((flight) => (
          <LoversTeaCartFlight
            key={flight.id}
            flight={flight}
            onComplete={onComplete}
          />
        ))}
      </Suspense>
    </Canvas>
  );
}
