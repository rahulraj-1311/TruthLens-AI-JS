import React, {use, useLayoutEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {Button, Panel} from './ui';

// Cache one import per page. Resolve download failures to an inline recovery
// screen so Suspense can finish the transition without discarding the shell.
async function download(load) {
  const target = window.location.pathname;
  const notice = setTimeout(() => {
    if (window.location.pathname === target) {
      window.dispatchEvent(new Event('truthlens:slow-page'));
    }
  }, 650);
  let timer;
  try {
    return await Promise.race([
      load(),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), 20000); })
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    clearTimeout(notice);
  }
}

export function lazyPage(load) {
  let request;
  return function LazyPage(props) {
    const [attempt, setAttempt] = useState(0);
    const heading = useRef(null);
    const page = use(request ??= download(load));

    useLayoutEffect(() => {
      if (!page) heading.current?.focus();
      else if (attempt) document.getElementById('content')?.focus();
    }, [page, attempt]);

    if (page) {
      const Component = page.default;
      return <Component {...props}/>;
    }

    function retry() {
      // Start a fresh import only on explicit retry. A rejected React.lazy
      // instance would otherwise keep returning its first failure.
      request = download(load);
      setAttempt(n => n + 1);
    }

    return <Panel className="empty">
      <h1 ref={heading} tabIndex={-1}>Page unavailable</h1>
      <p role="alert">This page couldn’t load. Check your connection and try again.</p>
      <Button variant="primary" onClick={retry}>Retry page</Button>
      <Link to="/">Return to analyzer</Link>
      {attempt > 0 && <>
        {/* Some engines retain failed imports even across a reload. */}
        <p>Still having trouble? Keep this tab open to preserve your draft.</p>
        <Link className="button neutral" to="." target="_blank" rel="noopener noreferrer">Open page in new tab</Link>
      </>}
    </Panel>;
  };
}
