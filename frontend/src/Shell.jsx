import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {
  Activity, BookOpen, BrainCircuit, ChevronRight, History, LayoutDashboard,
  LogIn, LogOut, Menu, MessageSquare, Moon, Pause, Play, PanelLeftClose, PanelLeftOpen,
  ScanSearch, ShieldCheck, Sun, UserPlus, Users, X
} from 'lucide-react';
import {Button, Lens, Loading, Panel} from './ui';
import {AmbientMotion, Aurora} from './Aurora';
import {useNavigationMotion} from './useNavigationMotion';
import './navigation.css';

// Windows WebKit exposes the snapshot API but its renderer can exit during
// a page capture. Keep the same entrance using CSS on that port.
export const supportsSnapshots = Boolean(document.startViewTransition) &&
  !(navigator.platform.startsWith('Win') && /AppleWebKit\/.*Version\/.*Safari\//.test(navigator.userAgent));

const workspace = [
  ['/', 'Analyze news', ScanSearch],
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/history', 'Analysis history', History]
];
const research = [['/model', 'Model insights', BrainCircuit], ['/about', 'How it works', BookOpen]];
const support = [['/feedback', 'Feedback', MessageSquare], ['/privacy', 'Privacy & limitations', ShieldCheck]];
const admin = ['/admin', 'Admin workspace', Users];
const titles = {
  ...Object.fromEntries([...workspace, ...research, ...support, admin]),
  '/login': 'Sign in', '/register': 'Create account', '/profile': 'Account settings'
};

function Group({name, links}) {
  return <nav aria-label={name}>
    <p className="rail-label">{name}</p>
    {links.map(([to, label, Icon]) =>
      <NavLink key={to} to={to} className="nav-item" aria-label={label}>
        <Icon size={19}/><span>{label}</span>
      </NavLink>
    )}
  </nav>;
}

function Navigation({user, ready, logout, close, accountBusy, compact}) {
  return <>
    <div className="masthead">
      <Link to="/" className="brand" aria-label={compact ? "TruthLens AI home" : undefined}>
        <Lens/>
        <span>TruthLens <em>AI</em><span className="rail-hint"> home</span><small aria-hidden="true">Think before you trust.</small></span>
      </Link>
      {close && <button className="icon" aria-label="Close menu" onClick={close}><X/></button>}
    </div>
    <Group name="Workspace" links={user?.role === 'admin' ? [...workspace, admin] : workspace}/>
    <Group name="Research" links={research}/>
    <Group name="Support" links={support}/>
    <div className="rail-bottom">
      {!ready ? <div className="skeleton" aria-label="Checking session"/> : user ? <>
        <NavLink className="nav-item profile" to="/profile"
          aria-label={compact ? 'Account settings' : undefined}>
          <b className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</b>
          <span><span className="rail-hint">Account settings · </span>{user.name} <small>{user.role === 'admin' ? 'Administrator' : 'Personal account'}</small></span>
        </NavLink>
        <button className="nav-item" disabled={Boolean(accountBusy)} onClick={() => { close?.(); logout(); }}
          aria-label="Sign out">
          <LogOut size={18}/><span>{accountBusy === 'logout' ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </> : <NavLink className="nav-item join" to="/register" aria-label="Create a free account">
        <UserPlus size={18}/><span>Create a free account</span>
      </NavLink>}
    </div>
  </>;
}

function Services({health: {loading, data, error}, retry}) {
  const services = [
    ['Backend', data?.status === 'ok'],
    [data?.db?.type === 'turso' ? 'Database · Turso' : data?.db?.type === 'sqlite' ? 'Database · SQLite' : 'Database', data?.db?.status === 'ready'],
    [data?.ml?.demo ? 'ML model · Demo' : 'ML model', data?.ml?.status === 'ready']
  ];
  const ready = services.every(([, ok]) => ok);
  const summary = loading ? 'Checking services' : ready ? 'Systems online' : 'Check services';
  return <div className="services">
    <button popoverTarget="services" aria-label={summary + ', service status'} className="service-toggle">
      <Activity size={17}/><span>{summary}</span>
      <i className={loading ? '' : ready ? 'good' : 'warn'}/>
    </button>
    <Panel id="services" popover="auto" className="service-sheet">
      <h3>Service status</h3>
      <div role="status">
        {services.map(([name, ok]) => <div className="service-line" key={name}>{name}
          <b className={loading ? '' : ok ? 'good' : 'warn'}>{loading ? 'Checking' : ok ? 'Ready' : 'Unknown'}</b>
        </div>)}
      </div>
      {error && <p>Unable to confirm service status.</p>}
      <Button disabled={loading} onClick={retry}>Refresh status</Button>
    </Panel>
  </div>;
}

export default function Shell({children, user, ready, logout, accountBusy, theme, toggleTheme, health, retry}) {
  const location = useLocation();
  const drawer = useRef(null);
  const main = useRef(null);
  const lastLocation = useRef(location.key);
  const [slowPage, setSlowPage] = useState(false);
  const [compact, setCompact] = useState(() => localStorage.getItem('truthlens-compact') === 'true');
  const [paused, setPaused] = useState(() => localStorage.getItem('truthlens-motion') === 'paused');
  const motionLabel = paused ? 'Play ambient motion' : 'Pause ambient motion';
  const title = location.pathname.startsWith('/history/') ? 'Analysis details' : titles[location.pathname] || 'TruthLens AI';
  const section = location.pathname.split('/')[1];
  const loading = <main className="content route-pending" id="content" tabIndex={-1}><Loading/></main>;
  const page = <main id="content" key={section} className={supportsSnapshots ? 'content' : 'content route-arrival'} ref={main} tabIndex={-1}>
    <AmbientMotion.Provider value={{paused, setPaused, theme}}>{children}</AmbientMotion.Provider>
  </main>;
  const rail = useNavigationMotion(location.pathname, compact);
  const Toggle = compact ? PanelLeftOpen : PanelLeftClose;
  const nav = {user, ready, logout, accountBusy};

  useEffect(() => {
    // During a transition Suspense keeps the current page on screen.
    // Announce slow navigations even when the fallback isn't mounted.
    function announce() {
      if (window.location.pathname !== location.pathname) {
        drawer.current?.close();
        setSlowPage(true);
      }
    }
    window.addEventListener('truthlens:slow-page', announce);
    return () => window.removeEventListener('truthlens:slow-page', announce);
  }, [location.pathname]);
  useEffect(() => {
    const mobile = matchMedia('(max-width: 900px)');
    const close = () => drawer.current.close();
    mobile.addEventListener('change', close);
    return () => mobile.removeEventListener('change', close);
  }, []);
  React.useLayoutEffect(() => {
    setSlowPage(false);
    document.title = title + ' · TruthLens AI';
    drawer.current.close();
    document.getElementById('services').hidePopover?.();
    window.scrollTo(0, 0);
    if (location.key !== lastLocation.current) main.current?.focus({preventScroll: true});
    lastLocation.current = location.key;
  }, [location.key, title]);

  return <div className={compact ? 'shell compact' : 'shell'}>
    <Aurora paused={paused}/>
    <a className="skip" href="#content">Skip to content</a>
    <aside className="rail" id="navigation" ref={rail}
      onFocus={e => { delete e.currentTarget.dataset.dismissed; }}
      onPointerOver={e => { delete e.currentTarget.dataset.dismissed; }}><Navigation {...nav} compact={compact}/></aside>
    <dialog className="drawer" ref={drawer} aria-label="Navigation" onClick={e => {
      if (e.target === drawer.current) drawer.current.close();
    }}>
      <div className="rail"><Navigation {...nav} close={() => drawer.current.close()}/></div>
    </dialog>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumb">
          <button className="icon collapse" aria-controls="navigation" aria-expanded={!compact}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => {
              localStorage.setItem('truthlens-compact', String(!compact));
              setCompact(!compact);
            }}><Toggle size={20}/></button>
          <button className="icon mobile-menu" aria-haspopup="dialog" aria-label="Open menu"
            onClick={() => drawer.current.showModal()}><Menu size={21}/></button>
          <Link className="mobile-brand" to="/" aria-label="TruthLens AI home"><Lens size={28}/></Link>
          <span>TruthLens AI</span><ChevronRight size={14}/><b title={title}>{title}</b>
        </div>
        <div className="top-actions">
          <Services health={health} retry={retry}/>
          <button type="button" className="icon motion-toggle" aria-label={motionLabel} title={motionLabel}
            onClick={() => {
              localStorage.setItem('truthlens-motion', paused ? 'playing' : 'paused');
              setPaused(!paused);
            }}>
            {paused ? <Play size={18}/> : <Pause size={18}/>}
          </button>
          <button className="icon theme-button" aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode'}
            onClick={toggleTheme}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
          {!ready ? <span className="button small session-placeholder" aria-hidden="true"><LogIn size={16}/>Sign in</span>
            : user ? <Link to="/profile" className="avatar" aria-label="Account settings">{user.name.charAt(0).toUpperCase()}</Link>
            : <Link to="/login" className="button small primary"><LogIn size={16}/>Sign in</Link>}
        </div>
      </header>
      {/* Keep the current page visible until its successor is ready. History
          and individual reports share a key so archive filters survive. */}
      {slowPage && <div className="toast" role="status">Loading page…</div>}
      <React.Suspense fallback={loading}>
        {supportsSnapshots ? <React.ViewTransition key={section} name="page" default="none" share="auto">
          {page}
        </React.ViewTransition> : page}
      </React.Suspense>
      <footer><span>TruthLens AI · Educational research project</span><Link to="/privacy">Privacy & limitations</Link><span>Verify independently.</span></footer>
    </div>
  </div>;
}
