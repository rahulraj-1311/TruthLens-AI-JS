import React, {createContext, useEffect, useRef} from 'react';
import {useMotionActive} from './useMotionActive';
import './aurora.css';

export const AmbientMotion = createContext(null);

export function Aurora({paused}) {
  const sky = useRef(null);
  const active = useMotionActive(sky) && !paused;

  useEffect(() => {
    if (!active) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine) and (update: fast)');
    const [mist, light] = sky.current.children;
    let frame, x, y;

    function drift() {
      frame = null;
      mist.style.translate = x * 8 + 'vw ' + y * 9 + 'vh';
      light.style.translate = -x * 10 + 'vw ' + y * 6 + 'vh';
    }
    function point(event) {
      if (!fine.matches || event.pointerType === 'touch') return;
      x = event.clientX / innerWidth * 2 - 1;
      y = event.clientY / innerHeight * 2 - 1;
      if (!frame) frame = requestAnimationFrame(drift);
    }
    function center() {
      x = y = 0;
      if (!frame) frame = requestAnimationFrame(drift);
    }
    window.addEventListener('pointermove', point, {passive: true});
    document.documentElement.addEventListener('pointerleave', center);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', point);
      document.documentElement.removeEventListener('pointerleave', center);
    };
  }, [active]);

  return <div className="aurora" ref={sky} aria-hidden="true" data-running={active}>
    <div/><div/>
  </div>;
}
