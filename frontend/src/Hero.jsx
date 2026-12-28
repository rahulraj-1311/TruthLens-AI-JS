import React, {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown, ArrowUpRight} from 'lucide-react';
import {useMotionActive} from './useMotionActive';
import {AmbientMotion} from './Aurora';
import './hero.css';

export function usePanelReveal(desk) {
  useEffect(() => {
    if (!window.IntersectionObserver || !desk.current?.isConnected) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !entry.target.isConnected) continue;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
    for (const panel of desk.current.children) observer.observe(panel);
    return () => observer.disconnect();
  }, [desk]);
}

export function Hero({editor}) {
  const canvas = useRef(null);
  const active = useMotionActive(canvas);
  const {paused, setPaused, theme} = React.useContext(AmbientMotion);
  const [scene, setScene] = useState(null);

  useEffect(() => {
    let disposed = false;
    let renderer;
    import('./sphere').then(({createSphere}) => {
      if (disposed) return;
      renderer = createSphere(canvas.current, () => setPaused(true));
      if (renderer) setScene(renderer);
    }).catch(() => {
      // The CSS illustration stays visible if the optional chunk fails.
    });
    return () => {
      disposed = true;
      renderer?.dispose();
    };
  }, [setPaused]);

  React.useLayoutEffect(() => {
    scene?.setTheme(theme);
  }, [scene, theme]);

  useEffect(() => {
    if (!scene || !active || paused) return;
    scene.start();
    return scene.stop;
  }, [scene, active, paused]);

  function start() {
    const target = editor.current;
    target.focus({preventScroll: true});
    target.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }

  return <section className="investigation" aria-labelledby="hero-title">
    <div className="hero-copy">
      <div className="eyebrow">News intelligence</div>
      <h1 id="hero-title"><span>Look beyond</span>{' '}<span>the <em>headline.</em></span></h1>
      <p>Examine the language of a story, then check its claims against independent sources.</p>
      <div className="hero-actions">
        <button className="button primary" type="button" onClick={start}>
          Start analyzing <ArrowDown size={16}/>
        </button>
        <Link to="/about">How it works <ArrowUpRight size={16}/></Link>
      </div>
    </div>
    <div className="orb">
      <canvas ref={canvas} aria-hidden="true"/>
    </div>
  </section>;
}
