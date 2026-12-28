import {useEffect, useState} from 'react';

// Attach to a stable element for the lifetime of a repeating effect.
// Default to still graphics until visibility and preferences are known.
export function useMotionActive(ref) {
  return useMotionState(ref).active;
}

export function useMotionState(ref) {
  const [state, setState] = useState({active: false, visible: !window.IntersectionObserver});

  useEffect(() => {
    const element = ref.current;
    if (!element?.isConnected || !window.IntersectionObserver) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce), (update: none)');
    let visible = false;
    const sync = () => {
      if (!element.isConnected || ref.current !== element) return;
      const shown = visible && !document.hidden;
      setState({visible: shown, active: shown && !reduce.matches});
    };
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(element);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener('change', sync);
    };
  }, [ref]);

  return state;
}
