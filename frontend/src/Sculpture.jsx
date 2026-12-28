import React, {useContext, useEffect, useRef, useState} from 'react';
import {AmbientMotion} from './Aurora';
import {useMotionState} from './useMotionActive';

export function Sculpture({kind, stage = 0, tone = 'ready', text = ''}) {
  const canvas = useRef(null);
  const {theme, paused} = useContext(AmbientMotion);
  const {visible, active} = useMotionState(canvas);
  const [factory, setFactory] = useState(null);
  const scene = useRef(null);

  useEffect(() => {
    if (!visible || factory) return;
    let disposed = false;
    import('./sculptures').then(({createScene}) => {
      if (!disposed) setFactory(() => createScene);
    }).catch(() => { /* All content and controls remain in HTML. */ });
    return () => { disposed = true; };
  }, [visible, factory]);

  // Own the renderer and its cleanup in the same commit, even on a fast exit.
  React.useLayoutEffect(() => {
    if (!factory || !canvas.current?.isConnected) return;
    scene.current = factory(canvas.current, kind);
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [factory, kind]);
  useEffect(() => {
    scene.current?.update({theme, stage, tone, text, visible, animate: active && !paused});
  }, [factory, kind, theme, stage, tone, text, visible, active, paused]);

  return <canvas ref={canvas} className={kind} data-tone={tone} data-stage={stage} aria-hidden="true"/>;
}
