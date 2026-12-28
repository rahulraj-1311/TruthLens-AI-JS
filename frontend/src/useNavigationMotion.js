import {useEffect, useLayoutEffect, useRef} from 'react';

// Both rails use native links. Only the persistent desktop rail has a
// previous selection to slide from when the new route commits.
export function useNavigationMotion(pathname, compact) {
  const rail = useRef(null);
  const previous = useRef(null);

  useLayoutEffect(() => {
    const current = rail.current?.querySelector('.nav-item.active');
    const last = previous.current;
    previous.current = current;
    if (!current || !last?.isConnected || current === last) return;
    const offset = last.getBoundingClientRect().top - current.getBoundingClientRect().top;
    current.style.setProperty('--marker-from', offset + 'px');
  }, [pathname, compact]);

  useEffect(() => {
    const lite = document.documentElement.hasAttribute('data-lite');
    const fine = matchMedia('(hover: hover) and (pointer: fine) and (update: fast) and (prefers-reduced-motion: no-preference)');
    let frame, target, nearby, x, y;
    function paint() {
      frame = null;
      if (!target?.isConnected) target = null;
      const button = target?.closest('.primary.button') ||
        target?.closest('.topbar,.investigation,form,.archive-head,.overview,.guide-start')?.querySelector('.button.primary');
      const surface = target?.closest('.nav-item,.card,.investigation,.archive-row');
      const rect = surface?.getBoundingClientRect();
      const box = button?.getBoundingClientRect();
      if (nearby && nearby !== button) nearby.style.removeProperty('--near');
      nearby = button;
      if (rect && !surface.matches(':disabled')) {
        surface.style.setProperty('--spot', (x - rect.left) + 'px ' + (y - rect.top) + 'px');
      }
      if (!box || !box.width || !box.height || button.matches(':disabled')) return;
      const distance = Math.hypot(Math.max(box.left - x, x - box.right, 0), Math.max(box.top - y, y - box.bottom, 0));
      button.style.setProperty('--near', Math.max(0, 1 - distance / 64));
      if (distance) return;
      const dx = x - box.left, dy = y - box.top;
      button.style.setProperty('--spot', dx + 'px ' + dy + 'px');
      button.style.setProperty('--pull', (dx / box.width - .5) * 5 + 'px ' + (dy / box.height - .5) * 4 + 'px');
    }
    function track(event) {
      if (lite || !fine.matches || event.pointerType === 'touch') return;
      target = event.type === 'pointerleave' ? null : event.target;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function dismiss(event) {
      if (event.key === 'Escape' && rail.current) rail.current.dataset.dismissed = '';
    }
    document.addEventListener('keydown', dismiss);
    document.documentElement.addEventListener('pointerleave', track);
    document.addEventListener('pointermove', track, {passive: true});
    return () => {
      cancelAnimationFrame(frame);
      nearby?.style.removeProperty('--near');
      target = nearby = null;
      document.removeEventListener('keydown', dismiss);
      document.documentElement.removeEventListener('pointerleave', track);
      document.removeEventListener('pointermove', track);
    };
  }, [pathname]);

  return rail;
}
