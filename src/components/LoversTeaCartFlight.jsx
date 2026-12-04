import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';

const FLIGHT_DURATION = 1.02;
const FLIGHT_KEY_TIMES = [0, 0.18, 0.48, 0.78, 1];
const DEPTH_KEYFRAMES = [0, 44, 78, 26, 0];
const SCALE_KEYFRAMES = [0.92, 1.08, 0.88, 0.42, 0.025];
const ROTATE_X_KEYFRAMES = [0, -0.3, 0.22, -0.34, 0];
const ROTATE_Y_KEYFRAMES = [0, 0.34, -0.42, 0.31, 0];
const ROTATE_Z_KEYFRAMES = [0, -0.16, 0.21, -0.14, 0];
const PACKAGE_HEIGHT = 1.9;

function easeInOutCubic(value) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function cubicBezier(value, start, control1, control2, end) {
  const inverse = 1 - value;
  return inverse ** 3 * start +
    3 * inverse ** 2 * value * control1 +
    3 * inverse * value ** 2 * control2 +
    value ** 3 * end;
}

function sampleKeyframes(values, progress) {
  const segment = FLIGHT_KEY_TIMES.findIndex((time) => time >= progress);
  if (segment <= 0) return values[0];
  const leftIndex = segment - 1;
  const localProgress = (progress - FLIGHT_KEY_TIMES[leftIndex]) /
    (FLIGHT_KEY_TIMES[segment] - FLIGHT_KEY_TIMES[leftIndex]);
  return values[leftIndex] + (values[segment] - values[leftIndex]) * localProgress;
}

function LoversTeaModel({ flight, onComplete }) {
  const { scene } = useGLTF('/models/lovers-tea-cart.glb');
  const model = useMemo(() => scene.clone(true), [scene]);
  const packageRef = useRef(null);
  const shadowRef = useRef(null);
  const startTimeRef = useRef(null);
  const completedRef = useRef(false);
  const { size, camera } = useThree();
  const cameraDistance = camera.position.z;
  const viewAngle = (camera.fov * Math.PI) / 180;
  const worldUnitsPerPixelAtStart = (2 * cameraDistance * Math.tan(viewAngle / 2)) /
    Math.max(1, size.height);
  const baseScale = (flight.height * 0.64 * worldUnitsPerPixelAtStart) / PACKAGE_HEIGHT;

  useFrame(({ clock }) => {
    if (!packageRef.current) return;
    if (startTimeRef.current === null) startTimeRef.current = clock.elapsedTime;

    const elapsed = clock.elapsedTime - startTimeRef.current - flight.delay;
    const rawProgress = elapsed / FLIGHT_DURATION;
    if (rawProgress < 0) {
      packageRef.current.visible = false;
      if (shadowRef.current) shadowRef.current.visible = false;
      return;
    }

    packageRef.current.visible = true;
    const progress = Math.min(1, rawProgress);
    const easedProgress = easeInOutCubic(progress);
    const screenX = cubicBezier(
      easedProgress,
      flight.sourceX,
      flight.sourceX + flight.control1.x,
      flight.sourceX + flight.control2.x,
      flight.targetX
    );
    const screenY = cubicBezier(
      easedProgress,
      flight.sourceY,
      flight.sourceY + flight.control1.y,
      flight.sourceY + flight.control2.y,
      flight.targetY
    );
    const depth = sampleKeyframes(DEPTH_KEYFRAMES, progress);
    const worldUnitsPerPixel = (
      2 * (cameraDistance - depth) * Math.tan(viewAngle / 2)
    ) / Math.max(1, size.height);

    packageRef.current.position.set(
      (screenX - size.width / 2) * worldUnitsPerPixel,
      (size.height / 2 - screenY) * worldUnitsPerPixel,
      depth
    );
    packageRef.current.rotation.set(
      sampleKeyframes(ROTATE_X_KEYFRAMES, progress),
      sampleKeyframes(ROTATE_Y_KEYFRAMES, progress),
      sampleKeyframes(ROTATE_Z_KEYFRAMES, progress)
    );
    packageRef.current.scale.setScalar(
      baseScale * sampleKeyframes(SCALE_KEYFRAMES, progress)
    );

    if (shadowRef.current) {
      shadowRef.current.visible = progress < 0.99;
      shadowRef.current.position.set(
        packageRef.current.position.x,
        packageRef.current.position.y - baseScale * 0.5,
        depth - 5
      );
      shadowRef.current.scale.set(baseScale * 0.95, baseScale * 0.18, 1);
      shadowRef.current.material.opacity = 0.2 * (1 - progress * 0.75);
    }

    if (rawProgress >= 1 && !completedRef.current) {
      completedRef.current = true;
      onComplete(flight.id);
    }
  });

  return (
    <>
      <mesh ref={shadowRef} renderOrder={1}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#1b160f" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <group ref={packageRef} scale={baseScale} renderOrder={2}>
        <primitive object={model} dispose={null} />
      </group>
    </>
  );
}

useGLTF.preload('/models/lovers-tea-cart.glb');

export default LoversTeaModel;
