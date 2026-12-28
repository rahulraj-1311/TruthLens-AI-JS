import React, {useState} from 'react';
import {Link, Navigate, useLocation, useNavigate} from 'react-router-dom';
import {
  ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole,
  LogOut, Mail, Monitor, ShieldCheck, UserRound
} from 'lucide-react';
import {BusyIcon, Button, ErrorBox, Panel} from './ui';
import './pages.css';
import {Sculpture} from './Sculpture';

const operations = {
  login: ['/auth/login', 'POST', 'Sign in', 'Signing in…', 'Welcome back.'],
  register: ['/auth/register', 'POST', 'Create account', 'Creating account…', 'Account created.'],
  name: ['/profile', 'PATCH', 'Save changes', 'Saving changes…', 'Display name updated.'],
  password: ['/profile/password', 'POST', 'Update password', 'Updating password…', 'Password updated. Other sessions have ended.']
};

function validate(form) {
  const errors = {};
  for (const field of form.querySelectorAll('input[required]')) {
    const {name, value} = field;
    if (name === 'name') {
      if (value.trim().length < 2 || value.trim().length > 70) errors.name = 'Enter a name with 2 to 70 characters.';
    } else if (name === 'email') {
      if (field.validity.typeMismatch || value.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        errors.email = 'Enter a valid email address, such as name@example.com.';
      }
    } else if (!value) {
      errors[name] = 'Enter your ' + (name === 'current' ? 'current password.' : 'password.');
    } else if (value.length < 10) {
      errors[name] = 'Use at least 10 characters.';
    } else if (new TextEncoder().encode(value).length > 72) {
      errors[name] = 'Use at most 72 UTF-8 bytes. Some characters use more than one byte.';
    }
  }
  return errors;
}

function Field({name, id = name, label, icon: Icon, autoComplete, initial, error, hint, secret, type = 'text'}) {
  const [visible, setVisible] = useState(false);
  const Toggle = visible ? EyeOff : Eye;
  const toggleLabel = (visible ? 'Hide ' : 'Show ') + label.toLowerCase();
  return <div className="identity-field">
    <label htmlFor={id}>{label}</label>
    <div className="identity-input">
      <Icon size={17} aria-hidden="true"/>
      <input id={id} name={name} required type={secret && !visible ? 'password' : type}
        defaultValue={initial} autoComplete={autoComplete} autoCapitalize={name === 'name' ? 'words' : 'none'}
        minLength={secret ? 10 : name === 'name' ? 2 : undefined}
        maxLength={name === 'name' ? 70 : name === 'email' ? 254 : undefined}
        spellCheck={false} aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : hint ? id + '-hint' : undefined}/>
      {secret && <button type="button" className="icon reveal" aria-label={toggleLabel}
        title={toggleLabel} aria-controls={id} onClick={() => setVisible(!visible)}>
        <Toggle size={18} aria-hidden="true"/>
      </button>}
    </div>
    {error ? <small id={id + '-error'} className="field-problem" role="alert">{error}</small>
      : hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

function AccountForm({action, api, app, destination}) {
  const {user, setUser, setExpired, toast, accountBusy, setAccountBusy} = app;
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [success, setSuccess] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const navigate = useNavigate();
  const [path, method, label, waiting, confirmation] = operations[action];
  const signingIn = action === 'login';
  const registering = action === 'register';
  const busy = accountBusy === action;
  const passwordHint = 'At least 10 characters, up to 72 UTF-8 bytes.';

  function edit(e) {
    const key = e.target.name;
    setSuccess(false);
    setProblem('');
    if (errors[key]) setErrors({...errors, [key]: ''});
  }
  async function submit(event) {
    event.preventDefault();
    if (accountBusy) return;
    const form = event.currentTarget;
    setProblem('');
    setSuccess(false);
    const invalid = validate(form);
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      form.elements.namedItem(first).focus();
      return;
    }
    // Read the submitted values directly so password-manager autofill works.
    const body = Object.fromEntries(new FormData(form));
    if (action === 'name' || registering) body.name = body.name.trim();
    setAccountBusy(action);
    try {
      const response = await api(path, method, body);
      if (!response.user) throw new Error('Unable to confirm this change. Please try again.');
      setUser(response.user);
      if (signingIn || registering) {
        setExpired(false);
        toast(confirmation);
        navigate(destination, {replace: true});
      } else {
        if (action === 'password') {
          form.reset();
          setResetKey(value => value + 1);
        }
        if (action === 'name') form.elements.namedItem('name').value = response.user.name;
        setSuccess(true);
      }
    } catch (e) {
      setProblem(e.message);
    } finally {
      setAccountBusy('');
    }
  }

  return <form className="account-form" method="post" onSubmit={submit} noValidate aria-busy={busy}
    onInput={edit} aria-label={label}>
    <fieldset key={resetKey} disabled={Boolean(accountBusy)}>
      {(registering || action === 'name') && <Field name="name" id={registering ? 'name' : 'profile-name'}
        label={registering ? 'Full name' : 'Display name'} autoComplete="name" initial={user?.name}
        icon={UserRound} error={errors.name}/>}
      {(registering || signingIn) && <Field name="email" label="Email address" icon={Mail}
        type="email" autoComplete="username" error={errors.email}/>}
      {action === 'password' && <>
        <input hidden readOnly value={user.email} autoComplete="username" aria-label="Account email"/>
        <Field name="current" label="Current password" autoComplete="current-password"
          icon={KeyRound} secret error={errors.current}/>
      </>}
      {action !== 'name' && <Field name="password" id={action === 'password' ? 'new' : 'password'}
        label={action === 'password' ? 'New password' : 'Password'} icon={LockKeyhole} secret
        autoComplete={signingIn ? 'current-password' : 'new-password'}
        hint={signingIn ? null : passwordHint} error={errors.password}/>}
      <ErrorBox error={problem}/>
      {success && <div className="account-success" role="status"><CheckCircle2 size={17}/>{confirmation}</div>}
      <Button type="submit" variant="primary">
        {busy && <BusyIcon size={17}/>}
        <span key={busy ? waiting : label}>{busy ? waiting : label}</span>
        {!busy && (registering || signingIn) && <ArrowRight size={17}/>}
      </Button>
    </fieldset>
  </form>;
}

function Profile({api, app}) {
  const {user, accountBusy, logout} = app;
  const joined = new Date(user.created_at.replace(' ', 'T') + 'Z');
  return <div className="account-settings">
    <header>
      <div className="eyebrow">Personal workspace</div>
      <h1>Account settings</h1>
    </header>
    <div className="settings-layout">
      <Panel as="aside" className="account-summary">
        <div className="profile-orbit" aria-hidden="true">
          <Sculpture kind="identity"/>
          <div className="profile-monogram">{user.name.charAt(0).toUpperCase()}</div>
        </div>
        <h2>{user.name}</h2>
        <p>{user.email}</p>
        <dl>
          <div><dt>Account type</dt><dd>{user.role === 'admin' ? 'Administrator' : 'Personal'}</dd></div>
          <div><dt>Joined</dt><dd>{joined.toLocaleDateString(undefined, {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'})}</dd></div>
        </dl>
        <Link to="/privacy">Privacy &amp; limitations <ArrowRight size={15}/></Link>
      </Panel>
      <div className="settings-sections">
        <Panel as="section">
          <h2><UserRound size={21}/>Profile</h2>
          <p>This name appears in your workspace and dashboard.</p>
          <AccountForm action="name" {...{api, app}}/>
        </Panel>
        <Panel as="section">
          <h2><ShieldCheck size={21}/>Change password</h2>
          <p>Changing your password signs you out of other sessions. You’ll stay signed in here.</p>
          <AccountForm action="password" {...{api, app}}/>
        </Panel>
        <Panel as="section" className="session-section">
          <h2><Monitor size={21}/>Current session</h2>
          <p>Sign out when you finish using a shared device.</p>
          <Button disabled={Boolean(accountBusy)} onClick={logout}>
            {accountBusy === 'logout' ? <><BusyIcon size={17}/>Signing out…</> : <><LogOut size={17}/>Sign out</>}
          </Button>
        </Panel>
      </div>
    </div>
  </div>;
}

export default function Account({page, api, app}) {
  const location = useLocation();
  const from = location.state?.from;
  const destination = /^\/(dashboard|profile|feedback|admin|history(?:\/\d+)?)$/.test(from) ? from : '/dashboard';
  if (page === 'profile') return <Profile {...{api, app}}/>;
  if (app.user) return <Navigate to={destination} replace/>;
  const register = page === 'register';
  const artwork = register ? 'shield' : destination === '/feedback' ? 'conversation'
    : destination.startsWith('/history') ? 'files'
    : from === '/dashboard' ? 'core' : 'shield';
  return <div className="account-entry">
    <Panel className={'account-split ' + page}>
      <div className="account-art account-scene">
        <Sculpture kind={artwork}/>
        <div>
          <span>TruthLens AI</span>
          <p>{register ? 'Build your archive.' : artwork === 'files' ? 'Revisit your reports.' : 'Think before you trust.'}</p>
        </div>
      </div>
      <section className="entry-body">
        <div className="eyebrow">{register ? 'Registration' : 'Sign in'}</div>
        <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
        <p>{register ? 'Save reports, revisit sources and track your analysis history.' : 'Sign in to review your saved analyses and dashboard.'}</p>
        {!register && app.expired && <ErrorBox error="Your session ended. Sign in again to continue."/>}
        <AccountForm action={page} {...{api, app, destination}}/>
        <p className="entry-switch">{register ? 'Already have an account?' : 'New to TruthLens?'}{' '}
          <Link to={register ? '/login' : '/register'} state={from ? {from: destination} : null}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </Panel>
  </div>;
}
