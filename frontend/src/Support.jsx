import React, {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, CheckCircle2, Link2, Send} from 'lucide-react';
import {BusyIcon, Button, ErrorBox, Head, Panel} from './ui';
import {usePanelReveal} from './Hero';
import {Sculpture} from './Sculpture';
import './pages.css';

const destinations = [
  ['/', 'News Analysis Workspace'], ['/history', 'Analysis History'],
  ['/about', 'How It Works'], ['/model', 'Model Insights']
];

function Links({feedback}) {
  const support = feedback ? ['/privacy', 'Privacy & limitations'] : ['/feedback', 'Feedback Centre'];
  return <nav className="support-links" aria-label="Explore TruthLens">
    {[support, ...destinations].map(([to, label]) =>
      <Link key={to} to={to}>{label}<ArrowRight size={16} aria-hidden="true"/></Link>)}
  </nav>;
}

const topics = {
  General: 'What would you like the team to know?',
  Issue: 'Which screen were you on? What did you expect and what happened?',
  Suggestion: 'What would make your research easier?',
  Prediction: 'Which part of the result concerns you? Include a public source if possible.'
};

function Reference({useLoad, value, onChange, busy}) {
  const [attempt, retry] = useState(0);
  const {loading, data, error} = useLoad('/history', attempt);
  if (loading) return <span role="status">Loading saved analyses…</span>;
  if (error) return <div><ErrorBox error={error}/>
    <Button onClick={() => retry(attempt + 1)}>Retry loading history</Button></div>;
  if (!data.items.length) return <span role="status">No saved analyses yet. Remove the link to send your message on its own.</span>;
  return <div className="field">
    <label htmlFor="feedback-report">Saved analysis (up to 500 most recent)</label>
    <select id="feedback-report" required disabled={busy} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Select a report</option>
      {data.items.map(item => <option key={item.id} value={item.id}>
        #{item.id} · {item.created_at.slice(0, 10)} · {item.title}
      </option>)}
    </select>
  </div>;
}

function Feedback({api, useLoad}) {
  const [topic, setTopic] = useState('General');
  const [message, setMessage] = useState('');
  const [linking, setLinking] = useState(false);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);
  const prefix = topic === 'General' ? '' : '[' + topic + '] ';
  const length = prefix.length + message.trim().length;
  const invalid = message.trim().length < 8 || length > 2000;

  function edit() {
    setSent(false);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    edit();
    if (invalid) {
      setError(length > 2000 ? 'Shorten your message or choose General to remove the topic label.' :
        'Write at least 8 characters, excluding spaces at the beginning and end.');
      input.current.focus();
      return;
    }
    setBusy(true);
    try {
      const result = await api('/feedback', 'POST', {message: prefix + message.trim(), analysis_id: reference ? Number(reference) : null});
      if (result?.ok !== true) throw new Error('We couldn’t confirm delivery. Your message is still here.');
      setMessage('');
      setTopic('General');
      setReference('');
      setLinking(false);
      setSent(true);
    } catch (err) {
      setError(err.message === 'Analysis not found.' ? 'That report is unavailable. Remove the link or choose another report.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Head eyebrow="SUPPORT" title="Feedback Centre" description="Report an issue, suggest a change or flag a prediction for review."/>
    <div className="support-layout conversation-layout">
      <div className="conversation-art">
        <Sculpture kind="conversation" tone={sent ? 'sent' : 'ready'}/>
      </div>
      <Panel as="form" className="support-form" noValidate onSubmit={submit} onChange={edit}>
        <fieldset disabled={busy}>
          <legend>Topic</legend>
          <div className="support-topics">
            {Object.keys(topics).map(name => <label key={name}>
              <input type="radio" name="topic" value={name} checked={topic === name} onChange={() => setTopic(name)}/>
              <span>{name}</span>
            </label>)}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="feedback">Your feedback</label>
          <textarea id="feedback" required ref={input} rows={7} disabled={busy} value={message}
            aria-invalid={Boolean(error && invalid)} aria-describedby="feedback-limit feedback-error"
            maxLength={2000} placeholder={topics[topic]} onChange={e => setMessage(e.target.value)}/>
          <div id="feedback-limit">
            <span>8 characters minimum{prefix && ' · Sent with ' + prefix}</span>
            <span className={length > 2000 ? 'over-limit' : ''}>{length} / 2,000</span>
          </div>
        </div>
        <div className="support-reference">
          <Button disabled={busy} aria-expanded={linking} onClick={() => {
            edit();
            setReference('');
            setLinking(!linking);
          }}><Link2 size={16} aria-hidden="true"/>{linking ? 'Remove link' : 'Link a saved analysis'}</Button>
          {linking && <Reference {...{useLoad, busy}} value={reference} onChange={setReference}/>}
        </div>
        <div>
          <div id="feedback-error"><ErrorBox error={error}/></div>
          <div role="status" aria-atomic="true">
            {busy && <span className="support-progress">Sending feedback…</span>}
            {sent && <p className="support-sent"><CheckCircle2 size={18} aria-hidden="true"/>Feedback sent to the administrator.</p>}
          </div>
          <Button type="submit" variant="primary" aria-busy={busy} disabled={busy || (linking && !reference)}>
            {busy ? <>Sending feedback…<BusyIcon size={16}/></> : <>Send feedback<Send size={16} aria-hidden="true"/></>}
          </Button>
        </div>
      </Panel>
      <div className="support-notes">
        <h2>Before you send</h2>
        <p>Administrators can see your name, message and any linked report ID. Linking sends the ID alone, without copying the article into your message.</p>
        <p>Leave out passwords, private URLs and personal details.</p>
        <Links feedback/>
      </div>
    </div>
  </>;
}

const chapters = ['Account & access', 'Storage & requests', 'History & feedback', 'Article extraction', 'Model limitations'];

function Privacy({deployment, demo}) {
  const reader = useRef(null);
  usePanelReveal(reader);
  const hosted = deployment?.mode === 'hosted';
  const extraction = deployment?.extraction;
  const sections = [
    <>
      <p>Registration collects your name, email and password. TruthLens stores a bcrypt password hash alongside your account details, role, status and creation date. Administrators can view account names, emails, roles and status.</p>
      <p>A signed, HTTP-only cookie connects your browser to an eight-hour session. Hosted cookies require HTTPS. Signing out ends the current session. Changing your password ends existing sessions and starts a fresh one.</p>
      <p>In <Link to="/profile">account settings</Link> you can change your name or password. Email verification, account recovery and self-service account deletion are unavailable.</p>
    </>,
    <>
      <p><strong>Local use.</strong> The Node.js server runs on the local computer and uses SQLite for accounts, sessions, saved reports and feedback. Request limits use in-memory counters.</p>
      <p><strong>Hosted use.</strong> Vercel processes API requests and Turso Cloud stores the same types of records. To limit repeated requests, the server keeps short-lived database counters keyed by a hash of the client IP address, request group and time window.</p>
      <p>Your browser remembers your theme and sidebar preference in local storage. Keep secrets and personal information out of articles and feedback.</p>
    </>,
    <>
      <p>The server processes submitted text even in guest mode. Only analyses saved while signed in enter your history. Each record includes the title, full submitted text, optional source URL, classification, confidence, report details and time.</p>
      <p><Link to="/history">Analysis History</Link> lists up to 500 recent records. You can export summaries, open a report or delete an individual record. Deleting it clears the reference on linked feedback. The feedback itself remains.</p>
      <p>Feedback is linked to your account. Administrators can read the message, see your name, submission time and optional analysis ID, and mark it reviewed.</p>
    </>,
    <>
      <p>Extraction sends a request from the server to a public HTTPS address on port 443. The website can see the requested address and the network address of your local computer or the hosted server. Private network destinations and direct IP addresses are blocked.</p>
      <p>Local extraction accepts public hostnames. Hosted extraction requires sign-in and an exact match on the server’s approved hostname list. An empty list disables hosted extraction.</p>
      <p>The extractor reads HTML or plain text up to 1 MiB. It does not follow redirects, run scripts or bypass access controls. If a page is blocked, paywalled or incomplete, <Link to="/">paste text you have permission to use</Link>. Adding a source URL to pasted text alone does not fetch the page.</p>
    </>,
    <>
      {demo && <p className="support-warning">The current server reports a demonstration model trained on synthetic examples. Its scores are for workflow testing only.</p>}
      <p><strong>What the model learns.</strong> The project identifies its training corpus as the ISOT Fake and Real News Dataset. The classifier learns language patterns associated with the dataset labels. A publisher’s style, a frequent topic or the dates covered can influence predictions.</p>
      <p><strong>What the test measures.</strong> A random split holds back examples from each class for evaluation. Publishers, topics and time periods can overlap across the split. Held-out accuracy describes performance on that sample. New events and unfamiliar sources may produce different results.</p>
      <p><strong>How to read confidence.</strong> The score reflects how strongly the model favours one label. It cannot establish whether a claim is true. TruthLens returns “Uncertain” for fewer than eight word tokens, vocabulary coverage below 35% or a leading score below 70%. Even a high score can accompany unfamiliar text.</p>
      <p><strong>Verify independently.</strong> Find the original evidence, check dates and quotations, and compare independent reporting. Opening research links contacts external services. The Google fact-check search includes up to the first 150 characters of the submitted text.</p>
    </>
  ];

  return <>
    <header className="privacy-hero">
      <Head eyebrow="TRANSPARENCY" title="Privacy & limitations" description="Where your information goes, what you control and how to interpret a result."/>
      <Sculpture kind="shield"/>
    </header>
    <div className="support-layout privacy-layout">
      <div className="support-index">
        <Panel className="support-environment">
          <div className="eyebrow">CURRENT SERVER</div>
          <strong>{deployment ? (hosted ? 'Hosted · ' : 'Local · ') + deployment.storage : 'Configuration unavailable'}</strong>
          <span>Extraction · {extraction == null ? 'Unknown' : !extraction ? 'Disabled' : hosted ? 'Approved sites only' : 'Public HTTPS'}</span>
        </Panel>
        <nav aria-label="Privacy sections">
          {chapters.map((title, i) => <button key={title} onClick={() => {
            const target = document.getElementById('chapter-' + i);
            target.focus({preventScroll: true});
            target.scrollIntoView({block: 'start'});
          }}><span>0{i + 1}</span>{title}</button>)}
        </nav>
      </div>
      <div className="support-reader" ref={reader}>
        {sections.map((body, i) => <Panel as="section" key={chapters[i]}>
          <h2 id={'chapter-' + i} tabIndex={-1}><span>0{i + 1}</span>{chapters[i]}</h2>
          {body}
        </Panel>)}
        <Links/>
      </div>
    </div>
  </>;
}

export default function Support(props) {
  return <div className="support-centre">
    {props.feedback ? <Feedback {...props}/> : <Privacy {...props}/>}
  </div>;
}
