import React, {useEffect, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  Archive as ArchiveIcon, ArrowLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight,
  Download, ExternalLink, FileSearch, Plus, RotateCcw, Search, Trash2
} from 'lucide-react';
import {Button, ErrorBox, Loading, Panel, Status, labelClass} from './ui';
import {Report} from './Workspace';
import './archive.css';

const pageSize = 10;
const scanSize = 5;
const defaults = {query: '', label: '', from: '', to: '', order: 'newest', page: 1};
const calendar = new Intl.DateTimeFormat(undefined, {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
const clock = new Intl.DateTimeFormat(undefined, {hour: '2-digit', minute: '2-digit', timeZone: 'UTC'});
const normalize = value => value.replace(/\s+/g, ' ').trim().toLowerCase();

function savedTime(value) {
  const date = new Date(value.replace(' ', 'T') + 'Z');
  return <time dateTime={date.toISOString()}>{calendar.format(date)} <span>{clock.format(date)} UTC</span></time>;
}

function Source({url}) {
  if (!url) return null;
  return <a className="archive-source" href={url} title={url} target="_blank" rel="noopener noreferrer">
    <ExternalLink size={13}/><span>{url}</span>
  </a>;
}

function orderRecords(order) {
  return (a, b) => {
    const recent = b.created_at.localeCompare(a.created_at) || b.id - a.id;
    if (order === 'oldest') return -recent;
    if (order === 'highest') return b.confidence - a.confidence || recent;
    if (order === 'lowest') return a.confidence - b.confidence || recent;
    return recent;
  };
}

function DeleteDialog({record, cancel, confirm}) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  async function remove() {
    setPending(true);
    setError('');
    try {
      await confirm(record.id);
    } catch (e) {
      setError(e.message);
      setPending(false);
    }
  }
  return <dialog ref={dialog} className="delete-dialog" aria-labelledby="delete-title"
    aria-describedby="delete-description" onCancel={e => { e.preventDefault(); if (!pending) cancel(); }}>
    <h2 id="delete-title">Delete saved analysis?</h2>
    <div id="delete-description">
      <p>{record.title}</p>
      {savedTime(record.created_at)}
      <p>This permanently removes the saved text and report from your history.</p>
    </div>
    <ErrorBox error={error}/>
    <div className="archive-actions">
      <Button autoFocus disabled={pending} onClick={cancel}>Cancel</Button>
      <Button disabled={pending} className="confirm-delete" onClick={remove}>
        <Trash2 size={16}/>{pending ? 'Deleting…' : 'Delete analysis'}
      </Button>
    </div>
  </dialog>;
}

function Controls({filters, change, labels, clear}) {
  const field = key => ({value: filters[key], onChange: e => change({[key]: e.target.value})});
  return <div className="archive-controls" role="search" aria-label="Search saved analyses">
    <label className="archive-search">
      <Search size={18}/>
      <input type="search" aria-label="Search titles, source URLs and loaded text"
        placeholder="Search the archive" {...field('query')}/>
    </label>
    <label>Classification
      <select {...field('label')}><option value="">All predictions</option>
        {labels.map(label => <option key={label}>{label}</option>)}
      </select>
    </label>
    <label>From (UTC)<input type="date" max={filters.to || undefined} {...field('from')}/></label>
    <label>To (UTC)<input type="date" min={filters.from || undefined} {...field('to')}/></label>
    <label>Sort by
      <select {...field('order')}>
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="highest">Highest confidence</option>
        <option value="lowest">Lowest confidence</option>
      </select>
    </label>
    <button className="archive-reset" onClick={clear}><RotateCcw size={14}/>Clear filters</button>
  </div>;
}

function Excerpt({text, query}) {
  const index = Math.max(0, text.toLowerCase().indexOf(query));
  const start = Math.max(0, index - 65);
  const end = start + 240;
  return <p className="archive-excerpt">{start > 0 && '…'}{text.slice(start, end)}{text.length > end && '…'}</p>;
}

function ArchiveRow({item, text, query, load, pending, requestDelete}) {
  const [show, setShow] = useState(false);
  const path = '/history/' + item.id;
  const textMatch = query && text?.toLowerCase().includes(query);
  const expanded = Boolean(text && (show || textMatch));
  return <li className="archive-row">
    <div className="archive-story">
      <Link className="archive-title" to={path}>{item.title}</Link>
      <Source url={item.source_url}/>
      {expanded && <Excerpt text={text} query={query}/>}
      {!textMatch &&
        <button className="preview-trigger" aria-expanded={expanded}
          aria-label={(expanded ? 'Hide preview for ' : 'Preview text for ') + item.title}
          disabled={pending != null && !text}
          onClick={() => {
            if (!text) load([item]);
            setShow(!expanded);
          }}>
          {pending === item.id ? 'Loading text…' : expanded ? 'Hide preview' : 'Preview text'}<ChevronDown size={14}/>
        </button>}
    </div>
    <Status label={item.label}/>
    <div className={'archive-confidence ' + labelClass(item.label)}>
      <b>{item.confidence}%</b><small>Confidence</small>
      <i aria-hidden="true"><span style={{width: item.confidence + '%'}}/></i>
    </div>
    {savedTime(item.created_at)}
    <div className="archive-actions">
      <Link className="icon" to={path} title="Open report" aria-label={'Open report for ' + item.title}><ArrowUpRight size={18}/></Link>
      <button className="icon remove-record" title="Delete analysis" aria-label={'Delete analysis for ' + item.title}
        onClick={() => requestDelete(item)}><Trash2 size={16}/></button>
    </div>
  </li>;
}

function ArchiveList({items, labels, filters, setFilters, texts, setTexts, api, download, requestDelete}) {
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const scan = useRef(null);
  const results = useRef(null);
  useEffect(() => () => scan.current?.abort(), []);
  function stop() {
    scan.current?.abort();
    setPending(null);
  }
  // The list API contains metadata only. Fetch text on request, never on every keystroke.
  async function load(records) {
    if (scan.current && !scan.current.signal.aborted) return;
    const controller = new AbortController();
    scan.current = controller;
    setError('');
    try {
      for (const {id} of records) {
        setPending(id);
        const data = await api('/history/' + id, 'GET', undefined, controller.signal);
        if (controller.signal.aborted) return;
        const body = data.text.replace(/\s+/g, ' ').trim();
        setTexts(previous => ({...previous, [id]: body}));
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) {
        scan.current = null;
        setPending(null);
      }
    }
  }
  const change = patch => {
    stop();
    setError('');
    setFilters({...filters, page: 1, ...patch});
  };
  const clear = () => change(defaults);
  const query = normalize(filters.query);
  const invalid = filters.from && filters.to && filters.from > filters.to;
  const eligible = items.filter(item => {
    const day = item.created_at.slice(0, 10);
    return (!filters.label || item.label === filters.label) &&
      (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  }).sort(orderRecords(filters.order));
  const remaining = eligible.filter(item => !texts[item.id]);
  const matches = eligible.filter(item => !query || normalize(item.title).includes(query)
    || item.source_url?.toLowerCase().includes(query) || texts[item.id]?.toLowerCase().includes(query));
  const pages = Math.ceil(matches.length / pageSize);
  const page = Math.min(filters.page, pages || 1);
  const start = (page - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  function turn(next) {
    change({page: next});
    results.current.focus({preventScroll: true});
    results.current.scrollIntoView({block: 'start'});
  }
  return <>
    <header className="archive-head">
      <div>
        <div className="eyebrow"><ArchiveIcon size={15}/>Personal archive</div>
        <h1>Analysis history</h1>
        <p>{items.length === 500 ? 'Latest 500 saved analyses only. Older records are outside this view.'
          : items.length.toLocaleString() + (items.length === 1 ? ' saved analysis' : ' saved analyses')}</p>
      </div>
      <div className="archive-actions">
        <Button disabled={!matches.length} onClick={() => download('truthlens-history.json', JSON.stringify(matches, null, 2))}
          title="Export all matching record summaries as JSON"><Download size={16}/>Export JSON</Button>
        <Link className="button primary" to="/"><Plus size={17}/>New analysis</Link>
      </div>
    </header>
    {!items.length ? <Panel className="archive-empty">
      <ArchiveIcon size={34}/><h2>No saved analyses</h2>
      <p>Select “Save to my analysis history” when analyzing a headline or article to keep its report here.</p>
      <Link to="/">Start an analysis <ArrowUpRight size={16}/></Link>
    </Panel> : <Panel as="section" className="archive-index" aria-label="Saved analyses">
      <Controls {...{filters, change, labels, clear}}/>
      {invalid && <ErrorBox error="Choose an end date on or after the start date."/>}
      {query && eligible.length > 0 && <div className="archive-scan">
        <span role="status">Titles and sources searched · {eligible.length - remaining.length} of {eligible.length} article texts checked</span>
        {pending != null ? <Button className="small" onClick={stop}>Stop loading</Button>
          : remaining.length > 0 && <Button className="small"
          onClick={() => load(remaining.slice(0, scanSize))}>
          <FileSearch size={16}/>{remaining.length > scanSize ? 'Search next ' + scanSize + ' texts' : 'Search remaining text'}
        </Button>}
      </div>}
      <ErrorBox error={error}/>
      <div className="archive-summary" tabIndex={-1} ref={results}>
        <span role="status">{matches.length ? (start + 1) + '–' + (start + visible.length) + ' of ' + matches.length : '0'} matching records</span>
        <span>Export includes matching summaries across all pages</span>
      </div>
      {matches.length ? <>
        <div className="archive-columns" aria-hidden="true">
          <span>Article &amp; source</span><span>Classification</span><span>Confidence</span><span>Saved</span><span>Actions</span>
        </div>
        <ol className="archive-records" start={start + 1}>
          {visible.map(item => <ArchiveRow key={item.id} text={texts[item.id]} {...{item, query, load, pending, requestDelete}}/>)}
        </ol>
        {pages > 1 && <nav className="archive-pages" aria-label="Archive pages">
          <Button disabled={page === 1} onClick={() => turn(page - 1)}><ChevronLeft size={16}/>Previous</Button>
          <span>{page} / {pages}</span>
          <Button disabled={page === pages} onClick={() => turn(page + 1)}>Next<ChevronRight size={16}/></Button>
        </nav>}
      </> : !invalid && <div className="archive-empty">
        <FileSearch size={32}/><h2>No matching records</h2>
        <p>{query && remaining.length ? 'Some article texts are still unchecked. Search them above or adjust the filters.' : 'Try another search or broaden the date range.'}</p>
        <Button onClick={clear}>Clear filters</Button>
      </div>}
    </Panel>}
  </>;
}

function SavedReport({record, requestDelete, api, user, toast, download}) {
  const article = useRef(null);
  return <>
    <div className="report-toolbar">
      <Link to="/history"><ArrowLeft size={16}/>Back to history</Link>
      <Button className="remove-record" onClick={() => requestDelete(record)}><Trash2 size={16}/>Delete analysis</Button>
    </div>
    <header className="saved-heading">
      <div className="eyebrow">Saved report · {savedTime(record.created_at)}</div>
      <h1>{record.title}</h1>
      <div><Status label={record.label}/><span>{record.confidence}% model confidence</span>
        {record.model && <span>{record.model}</span>}
        <button className="jump-text" onClick={() => {
          article.current.focus({preventScroll: true});
          article.current.scrollIntoView({block: 'start'});
        }}>Read analyzed text <ChevronDown size={14}/></button>
      </div>
    </header>
    <div className="saved-layout">
      <Panel as="article" className="saved-text" ref={article} tabIndex={-1}>
        <h2>Analyzed text</h2>
        <Source url={record.url}/>
        <p>{record.text}</p>
      </Panel>
      <Report result={record} {...{api, user, toast, download}}/>
    </div>
  </>;
}

export default function Archive({id, state, labels, reload, ...services}) {
  const {api, toast} = services;
  const navigate = useNavigate();
  const [filters, setFilters] = useState(defaults);
  const [texts, setTexts] = useState({});
  const [deleting, requestDelete] = useState(null);
  const home = useRef(null);
  const trigger = useRef(null);
  function openDialog(record) {
    trigger.current = document.activeElement;
    requestDelete(record);
  }
  function cancel() {
    requestDelete(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  useEffect(() => { requestDelete(null); }, [id]);
  // Reuse text already fetched when a report was opened from this archive.
  useEffect(() => {
    if (id && state.data?.text) {
      const body = state.data.text.replace(/\s+/g, ' ').trim();
      setTexts(previous => previous[id] === body ? previous : {...previous, [id]: body});
    }
  }, [id, state.data]);
  async function confirm(recordId) {
    await api('/history/' + recordId, 'DELETE', {});
    requestDelete(null);
    setTexts(previous => {
      const next = {...previous};
      delete next[recordId];
      return next;
    });
    toast('Analysis deleted.');
    if (id) navigate('/history', {replace: true});
    else {
      home.current?.focus({preventScroll: true});
      reload();
    }
  }
  return <div className="archive" ref={home} tabIndex={-1}>
    {state.loading ? <Loading/> : state.error ? <div>
      <ErrorBox error={state.error}/>
      <div className="archive-actions"><Button onClick={reload}>Retry</Button>{id && <Link to="/history">Back to history</Link>}</div>
    </div> : id ? <SavedReport record={state.data} {...services} requestDelete={openDialog}/>
      : <ArchiveList items={state.data.items} {...services} {...{labels, filters, setFilters, texts, setTexts}} requestDelete={openDialog}/>}
    {deleting && <DeleteDialog record={deleting} cancel={cancel} confirm={confirm}/>}
  </div>;
}
