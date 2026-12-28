import React, {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, CircleAlert,
  Download, ExternalLink, FileText, Globe, Info, Link2, LockKeyhole,
  MessageSquare, ScanSearch, Search, ShieldQuestion, Trash2
} from 'lucide-react';
import {BusyIcon, Button, ErrorBox, Panel, labelClass} from './ui';
import {Hero, usePanelReveal} from './Hero';
import {Sculpture} from './Sculpture';
import {AmbientMotion} from './Aurora';
import {useMotionActive} from './useMotionActive';

function ModeSwitch({mode, change, disabled}) {
  return <div className="mode-switch" data-mode={mode} role="group" aria-label="Input type">
    <button disabled={disabled} type="button" aria-pressed={mode === 'text'} onClick={() => change('text')}>
      <FileText size={17}/>Text / headline
    </button>
    <button disabled={disabled} type="button" aria-pressed={mode === 'url'} onClick={() => change('url')}>
      <Link2 size={17}/>Article URL
    </button>
  </div>;
}

export function Workspace({api, user, ready, sessionError, checkSession, draft, toast, model, extractionEnabled, samples, children, download}) {
  const [mode, setMode] = useState(() => draft.current?.mode ?? 'text');
  const [text, setText] = useState(() => draft.current?.text ?? '');
  const [url, setUrl] = useState(() => draft.current?.url ?? '');
  const [title, setTitle] = useState(() => draft.current?.title ?? '');
  const [extracted, setExtracted] = useState(() => draft.current?.extracted ?? false);
  const [save, setSave] = useState(() => draft.current?.save ?? true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [sourceError, setSourceError] = useState('');
  const [result, setResult] = useState(null);
  const editor = useRef(null);
  const report = useRef(null);
  const desk = useRef(null);
  usePanelReveal(desk);
  // Keep the article in this tab's React tree across failed route changes.
  React.useLayoutEffect(() => {
    draft.current = {text, title, mode, url, save, extracted};
  }, [draft, text, title, mode, url, save, extracted]);
  const sessionPending = !ready || !!sessionError;
  const words = text.match(/\S+/g)?.length || 0;
  const locked = Boolean(pending);
  const getting = pending === 'extract';
  const busy = pending === 'analyze';
  const hosted = model?.deployment?.mode === 'hosted';
  const needsLogin = extractionEnabled && hosted && !user;

  useEffect(() => {
    if (!result) return;
    const panel = report.current;
    panel.focus({preventScroll: true});
    const {top, bottom} = panel.getBoundingClientRect();
    if (top < 80 || bottom > window.innerHeight) {
      panel.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  }, [result]);

  function invalidate() {
    setResult(null);
    setError('');
    setSourceError('');
  }
  function replaceDraft(sample) {
    invalidate();
    setTitle(sample?.title || '');
    setText(sample?.text || '');
    setUrl('');
    setExtracted(false);
    if (sample) setMode('text');
    editor.current.focus();
  }
  async function extract() {
    if (sessionPending || !extractionEnabled || needsLogin || locked) return;
    invalidate();
    setPending('extract');
    setExtracted(false);
    try {
      const data = await api('/extract', 'POST', {url});
      setUrl(data.url);
      setText(data.text);
      setTitle(data.title);
      setExtracted(true);
      toast('Article extracted. Review the text before analysis.');
    } catch (e) {
      setSourceError(e.message);
    } finally {
      setPending('');
    }
  }
  async function analyze(event) {
    event.preventDefault();
    if (sessionPending || locked || text.trim().length < 20) return;
    invalidate();
    setPending('analyze');
    try {
      const data = await api('/analyze', 'POST', {
        text, title, url: mode === 'url' && url ? url : undefined, save: Boolean(user && save)
      });
      setResult(data);
      if (user && save && !data.id) {
        setError('This analysis was not saved. Check your session before trying again.');
      } else {
        toast(data.id ? 'Analysis saved to your history.' : 'Analysis complete.');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setPending('');
    }
  }

  return <div className="news-workspace">
    <Hero editor={editor}/>
    {children}
    <div className="desk" ref={desk}>
      <Panel as="section" className="editor">
        <div className="desk-heading">
          <h2>Analyze news</h2>
          {(title || text || url) && <button className="clear-draft" disabled={locked} onClick={() => replaceDraft()}>
            <Trash2 size={14}/>Clear
          </button>}
        </div>
        <ModeSwitch mode={mode} disabled={locked} change={next => {
          if (mode === next) return;
          invalidate();
          setMode(next);
        }}/>
        <form onSubmit={analyze} aria-busy={locked}>
          <div className="source-entry" inert={mode !== 'url'}>
            <div>
              <div className="field">
                <label htmlFor="url">Public HTTPS article URL</label>
                <div className="inline-input">
                  <input id="url" type="url" disabled={mode !== 'url'} placeholder="https://…" maxLength={2048} readOnly={locked}
                    aria-describedby="source-hint" value={url} onChange={e => {
                      invalidate();
                      setUrl(e.target.value);
                      setExtracted(false);
                    }}/>
                  <Button disabled={mode !== 'url' || sessionPending || !extractionEnabled || needsLogin || locked || !url.trim()} onClick={extract}>
                    {getting ? <BusyIcon size={16}/> : <Globe size={16}/>}
                    {getting ? 'Extracting…' : 'Extract'}
                  </Button>
                </div>
                <small id="source-hint" role="status">
                  {extracted ? 'Extracted. Review the text below before submitting.'
                    : !extractionEnabled ? 'Automatic extraction is disabled on this host. Paste the text below and optionally attach its URL.'
                    : sessionPending ? 'Waiting for session confirmation.'
                    : needsLogin ? <><Link to="/login">Sign in</Link> to extract from supported sites, or paste the article text below.</>
                    : <>{hosted && 'Only approved sites are supported. '}Extraction replaces the title and text. If the site blocks access, paste the text below.</>}
                </small>
                <ErrorBox error={sourceError}/>
              </div>
            </div>
          </div>
          <div className="field">
            <label htmlFor="article-title">Title <span>Optional</span></label>
            <input id="article-title" maxLength={180} value={title} readOnly={locked}
              placeholder="Name this analysis" onChange={e => { invalidate(); setTitle(e.target.value); }}/>
          </div>
          <div className="field">
            <label htmlFor="article-text">Headline or article
              {words > 0 && <span aria-hidden="true">{words.toLocaleString()} {words === 1 ? 'word' : 'words'}</span>}
            </label>
            <textarea ref={editor} id="article-text" required rows={7} maxLength={15000} readOnly={locked}
              value={text} aria-describedby="input-hint" onChange={e => { invalidate(); setText(e.target.value); }}
              placeholder={mode === 'url' && extractionEnabled && !needsLogin ? 'Extract an article or paste its text here…' : 'Paste an English headline or article here…'}/>
            <div id="input-hint"><span>Minimum 20 characters</span><span>{text.length.toLocaleString()} / 15,000</span></div>
          </div>
          {!ready ? <p role="status">Checking your session… You can keep editing.</p>
            : sessionError ? <div>
              <ErrorBox error={sessionError}/>
              <Button onClick={checkSession}>Retry session check</Button>
            </div>
            : user ? <label className="checkbox"><input type="checkbox" disabled={locked} checked={save}
            onChange={e => setSave(e.target.checked)}/> Save to my analysis history</label>
            : <p className="guest-note"><LockKeyhole size={14}/><span>Guest analyses aren’t saved. <Link to="/login">Sign in</Link> to keep a history.</span></p>}
          <ErrorBox error={error}/>
          <Button className="analyze-button" aria-busy={busy} variant="primary" type="submit" disabled={sessionPending || text.trim().length < 20 || locked}>
            {busy ? <Sweep/> : <ScanSearch size={19}/>}
            {busy ? 'Analyzing text…' : 'Analyze news'}<ArrowRight size={18}/>
          </Button>
        </form>
        <div className="samples"><span>Try a sample</span>
          {samples.map(s => <button key={s.title} disabled={locked} onClick={() => replaceDraft(s)}>
            {s.title}<ArrowUpRight size={13}/>
          </button>)}
        </div>
      </Panel>
      <div ref={report} className="report-slot" tabIndex={-1} role="region" aria-label={result
        ? 'Analysis report, ' + result.label + ', model confidence ' + result.confidence + '%'
        : 'Analysis report'}>
        <Report {...{result, user: sessionPending ? null : user, toast, api, download, busy, model, error}}/>
      </div>
    </div>
  </div>;
}

// Mounted only during /analyze. These marks are decorative, never progress.
function Sweep() {
  const ref = useRef(null);
  const visible = useMotionActive(ref);
  const {paused} = React.useContext(AmbientMotion);
  return <span ref={ref} aria-hidden="true" className="radar" data-running={visible && !paused}/>;
}

// SVG pathLength normalizes the painted arc to the API's percentage scale.
function Dial({result}) {
  const tone = labelClass(result.label);
  return <div className={'score-dial ' + tone}>
    <Sculpture kind="lens" tone={tone}/>
    <svg className="dial-face" viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <circle cx="100" cy="100" r="94" pathLength="100" stroke="currentColor" strokeDasharray=".24 1.76" strokeWidth="6" opacity=".65"/>
      <circle cx="100" cy="100" r="81" stroke="var(--border)" strokeWidth="8"/>
      <circle className="score-arc" cx="100" cy="100" r="81" pathLength="100" transform="rotate(-90 100 100)"
        strokeWidth="8" strokeLinecap="round" stroke="currentColor" strokeDasharray="100" strokeDashoffset={100 - result.confidence}/>
      <circle cx="100" cy="100" r="70" stroke="currentColor" opacity=".18"/>
    </svg>
    <div><strong>{result.confidence}<span>%</span></strong><small>Model confidence</small></div>
  </div>;
}

function Findings({result}) {
  const tone = labelClass(result.label);
  const Symbol = tone === 'good' ? CheckCircle2 : tone === 'warn' ? CircleAlert : ShieldQuestion;
  return <div className="findings">
    <div className={'readout ' + tone}>
      <div className={'prediction ' + tone}><Symbol size={19}/>{result.label}</div>
      <Dial result={result}/>
      <p className="score-note">Confidence is the higher of the two pattern scores. It cannot establish whether a claim is true.{result.demo && ' This is a demo model.'}</p>
    </div>
    {Object.entries(result.probabilities).map(([key, value]) =>
      <div className="pattern" key={key}>
        <div>{key === 'reliable' ? 'Reliable pattern' : 'Misleading pattern'} <b>{value}%</b></div>
        <div className="pattern-track"><i className={key === 'reliable' ? 'good' : 'warn'} style={{width: value + '%'}}/></div>
      </div>)}
    <div className="reasons">
      <h3>Why this result?</h3>
      {result.reasons.map(reason => <p key={reason}><Info size={15}/>{reason}</p>)}
      {result.coverage != null && <small>Vocabulary coverage · {result.coverage}%</small>}
    </div>
  </div>;
}

function Verification({result}) {
  const query = (result.text || result.title).replace(/\s+/g, ' ').trim().slice(0, 150).toWellFormed();
  const links = [
    [Search, 'Search for corroboration', 'https://www.google.com/search?q=' + encodeURIComponent(query + ' fact check')],
    [BookOpen, 'Fact Check Explorer', 'https://toolbox.google.com/factcheck/explorer']
  ];
  if (result.url) links.push([Globe, 'Open original source', result.url]);
  return <div className="verify">
    <h3>Verify independently</h3>
    <p>Compare dates, quotes and original sources. The search link sends this excerpt to Google when opened.</p>
    <blockquote>{query}</blockquote>
    {links.map(([Icon, name, href]) => <a key={name} target="_blank" rel="noopener noreferrer" href={href}>
      <Icon size={16}/>{name}<ExternalLink size={14}/>
    </a>)}
  </div>;
}

function FeedbackForm({api, result, toast}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  async function send(e) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api('/feedback', 'POST', {analysis_id: result.id, message});
      toast('Feedback submitted.');
      setOpen(false);
      setMessage('');
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }
  return <>
    <Button className="full" aria-expanded={open} onClick={() => setOpen(!open)}>
      <MessageSquare size={16}/>Report a concern
    </Button>
    {open && <form onSubmit={send} className="field feedback-form">
      <label htmlFor="result-feedback">What should be reviewed?</label>
      <textarea id="result-feedback" rows={3} minLength={8} maxLength={2000} required value={message}
        onChange={e => setMessage(e.target.value)}/>
      <ErrorBox error={error}/>
      <Button type="submit" variant="primary" disabled={sending}>Submit feedback</Button>
    </form>}
  </>;
}

export function Report({result, user, toast, api, download, busy, model, error}) {
  const name = result?.model || model?.selected_model;
  return <Panel as="section" className="assessment">
    <div className="desk-heading">
      <h2>Analysis report</h2>
      {result ? <button className="icon" title="Export result as JSON" aria-label="Export result as JSON"
        onClick={() => download('truthlens-analysis.json', JSON.stringify(result, null, 2))}><Download size={19}/></button>
        : <Activity size={20}/>}
    </div>
    {result ? <>
      <Findings result={result}/>
      <Verification result={result}/>
      {user && <FeedbackForm key={result.id} {...{api, result, toast}}/>}
    </> : <div className="awaiting" role="status">
      <Sculpture kind="lens" tone={error ? 'error' : busy ? 'scan' : 'ready'}/>
      <h3>{error ? 'Analysis unavailable' : busy ? 'Analyzing patterns…' : 'Ready to analyze'}</h3>
      {error ? <p>Your draft is still here. Check the message in the editor and try again.</p>
        : busy ? <p>Comparing the language in your text with patterns learned from training articles.</p>
        : <p>Submit a headline or article to see its classification, confidence score and verification links.</p>}
    </div>}
    <div className="report-meta">
      {name && <Link to="/model"><Activity size={15}/>{name}<ArrowUpRight size={14}/></Link>}
      {!result && <p>This model detects language patterns. Always verify claims independently.</p>}
      <Link to="/about">How it works <ArrowRight size={14}/></Link>
    </div>
  </Panel>;
}
