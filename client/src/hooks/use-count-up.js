import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './use-reduced-motion';

export function useCountUp(targetValue, durationMs = 240) {
  const reducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(targetValue);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion || hasAnimatedRef.current || typeof window === 'undefined') {
      setDisplayValue(targetValue);
      return undefined;
    }

    hasAnimatedRef.current = true;
    const startValue = 0;
    const startTime = performance.now();
    let frameId;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startValue + (targetValue - startValue) * eased);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(targetValue);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [targetValue, durationMs, reducedMotion]);

  return displayValue;
}
