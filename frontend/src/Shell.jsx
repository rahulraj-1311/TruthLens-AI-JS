import React, {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {
  Activity, BookOpen, BrainCircuit, ChevronRight, History, LayoutDashboard,
  LogIn, LogOut, Menu, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen,
  ScanSearch, ShieldCheck, Sun, UserPlus, Users, X
} from 'lucide-react';
import {Button, Lens, Panel} from './ui';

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
      <NavLink key={to} to={to} className="nav-item" aria-label={label} title={label}>
        <Icon size={19}/><span>{label}</span>
      </NavLink>
    )}
  </nav>;
}

function Navigation({user, ready, logout, close, accountBusy}) {
  return <>
    <div className="masthead">
      <Link to="/" className="brand" aria-label="TruthLens AI home">
        <Lens/>
        <span>TruthLens <em>AI</em><small>Think before you trust.</small></span>
      </Link>
      {close && <button className="icon" aria-label="Close menu" onClick={close}><X/></button>}
    </div>
    <Group name="Workspace" links={user?.role === 'admin' ? [...workspace, admin] : workspace}/>
    <Group name="Research" links={research}/>
    <Group name="Support" links={support}/>
    <div className="rail-bottom">
      {!ready ? <div className="skeleton" aria-label="Checking session"/> : user ? <>
        <NavLink className="nav-item profile" to="/profile" aria-label="Account settings" title="Account settings">
          <b className="avatar">{user.name.charAt(0).toUpperCase()}</b>
          <span>{user.name}<small>{user.role === 'admin' ? 'Administrator' : 'Personal account'}</small></span>
        </NavLink>
        <button className="nav-item" disabled={Boolean(accountBusy)} onClick={() => { close?.(); logout(); }}
          aria-label="Sign out" title="Sign out">
          <LogOut size={18}/><span>{accountBusy === 'logout' ? 'Signing out…' : 'Sign out'}</span>
        </button>
      </> : <NavLink className="nav-item join" to="/register" title="Create a free account" aria-label="Create a free account">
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
  const [compact, setCompact] = useState(() => localStorage.getItem('truthlens-compact') === 'true');
  const title = location.pathname.startsWith('/history/') ? 'Analysis details' : titles[location.pathname] || 'TruthLens AI';
  const Toggle = compact ? PanelLeftOpen : PanelLeftClose;
  const nav = {user, ready, logout, accountBusy};

  useEffect(() => {
    const mobile = matchMedia('(max-width: 900px)');
    const close = () => drawer.current.close();
    mobile.addEventListener('change', close);
    return () => mobile.removeEventListener('change', close);
  }, []);
  useEffect(() => {
    document.title = title + ' · TruthLens AI';
    drawer.current.close();
    document.getElementById('services').hidePopover?.();
    window.scrollTo(0, 0);
    if (location.key !== 'default') main.current.focus({preventScroll: true});
  }, [location.key, title]);

  return <div className={compact ? 'shell compact' : 'shell'}>
    <a className="skip" href="#content">Skip to content</a>
    <aside className="rail" id="navigation"><Navigation {...nav}/></aside>
    <dialog ref={drawer} aria-label="Navigation" onClick={e => {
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
          <button className="icon theme-button" aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode'}
            onClick={toggleTheme}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
          {ready && (user ? <Link to="/profile" className="avatar" aria-label="Account settings">{user.name.charAt(0).toUpperCase()}</Link>
            : <Link to="/login" className="button small primary"><LogIn size={16}/>Sign in</Link>)}
        </div>
      </header>
      <main id="content" className="content" ref={main} tabIndex={-1}>{children}</main>
      <footer><span>TruthLens AI · Educational research project</span><Link to="/privacy">Privacy & limitations</Link><span>Verify independently.</span></footer>
    </div>
  </div>;
}
