import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CheckCircle2, CircleAlert,
  Clock3, FileText, Gauge, Plus, RefreshCw, ShieldQuestion, Table2, ChartNoAxesColumn
} from 'lucide-react';
import {BusyIcon, Button, Counter, ChartPanel, ErrorBox, Loading, Panel, Stat, Status, labelClass} from './ui';
import './pages.css';
import {Sculpture} from './Sculpture';

const number = value => value.toLocaleString();
const percent = value => value.toLocaleString(undefined, {maximumFractionDigits: 1}) + '%';
const colors = {good: 'var(--positive)', warn: 'var(--negative)', uncertain: 'var(--uncertain)'};
const icons = {good: CheckCircle2, warn: CircleAlert, uncertain: ShieldQuestion};
const shortDate = new Intl.DateTimeFormat(undefined, {month: 'short', day: 'numeric', timeZone: 'UTC'});
const timestamp = new Intl.DateTimeFormat(undefined, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
});

function activityDays(daily) {
  // SQLite groups by UTC calendar date, including the current partial day.
  const now = Date.now();
  return Array.from({length: 7}, (_, i) => {
    const date = new Date(now - (6 - i) * 86400000);
    const iso = date.toISOString().slice(0, 10);
    return {
      label: shortDate.format(date), tick: date.getUTCDate(),
      count: daily.find(row => row.date === iso)?.count ?? 0
    };
  });
}

function confidenceSummary(items) {
  const scores = items.map(item => item.confidence).filter(Number.isFinite);
  // The API supplies scores in percent. Keep boundary values in the upper bin.
  const bins = [0, 60, 70, 80, 90].map((start, i, edges) => {
    const end = edges[i + 1];
    const label = start === 0 ? 'Below 60%' : end ? start + ' to under ' + end + '%' : '90–100%';
    return {
      label, tick: start === 0 ? '<60' : end ? start + '–' + (end - 0.1) : '90–100',
      count: scores.filter(score => score >= start && (end == null || score < end)).length
    };
  });
  return {
    bins, size: scores.length,
    mean: scores.length ? percent(scores.reduce((sum, score) => sum + score, 0) / scores.length) : '—'
  };
}

function ModelStatus({health}) {
  const ready = !health.loading && health.data?.ml?.status === 'ready';
  return <span className="model-status">
    <i className={ready ? 'good' : 'uncertain'}/>
    {health.loading ? 'Checking model' : !ready ? 'Model status unknown'
      : health.data.ml.demo ? 'Demo model ready' : 'Model ready'}
  </span>;
}

function Overview({user, health, refresh, loading}) {
  return <header className="overview">
    <div>
      <div className="eyebrow">Intelligence overview</div>
      <h1>Welcome back, <em>{user.name.trim().split(/\s+/)[0]}.</em></h1>
      <div className="overview-meta"><ModelStatus health={health}/><span>Personal workspace</span></div>
    </div>
    <Sculpture kind="core"/>
    <div className="overview-actions">
      <button className="icon" onClick={refresh} disabled={loading} aria-label="Refresh dashboard" title="Refresh dashboard">
        {loading ? <BusyIcon icon={RefreshCw} size={17}/> : <RefreshCw size={17}/>}
      </button>
      <Link className="button primary" to="/"><Plus size={18}/>New analysis</Link>
    </div>
  </header>;
}

function Metrics({total, distribution, confidence, scope, history}) {
  return <section className="metrics-strip" aria-label="Saved analysis totals">
    <Stat icon={FileText} title="Total saved" value={<Counter value={number(total)}/>}/>
    {distribution.map(({label, count, tone}) =>
      <Stat key={label} icon={icons[tone]} title={label} value={<Counter value={number(count)}/>} cls={tone}/>
    )}
    <Stat icon={Gauge} title="Avg. confidence" value={history?.loading && !history.data ? '…' : <Counter value={confidence.mean}/>}
      detail={scope}/>
  </section>;
}

// Five bins or seven days share one plot. Use percentages so resizing needs
// neither a measurement pass nor a new chart instance.
function useChartCursor(rows) {
  const [cursor, setIndex] = useState(null);
  const index = rows[cursor] ? cursor : null;
  const keyboard = React.useRef(false);
  function dismiss() {
    keyboard.current = false;
    setIndex(null);
  }
  const controls = {
    tabIndex: 0, role: 'group',
    onBlur: dismiss,
    onPointerLeave: event => { if (!keyboard.current && event.pointerType !== 'touch') dismiss(); },
    onFocus: () => setIndex(i => i ?? 0),
    onKeyDown(event) {
      const last = rows.length - 1;
      const next = {
        ArrowRight: index == null ? 0 : Math.min(index + 1, last),
        ArrowLeft: index == null ? last : Math.max(0, index - 1),
        Home: 0, End: last, Escape: null
      };
      if (!Object.hasOwn(next,event.key)) return;
      event.preventDefault();
      keyboard.current = true;
      setIndex(next[event.key]);
    }
  };
  const row = index == null ? null : rows[index];
  const tip = <div role="status" className="chart-tip">{row && <>
    <span>{row.label}</span><strong>{number(row.count)} {row.count === 1 ? 'analysis' : 'analyses'}</strong>
  </>}</div>;
  function target(i) {
    const select = () => {
      keyboard.current = false;
      if (index !== i) setIndex(i);
    };
    // Scrolling a focused plot into view can fire pointerenter under a
    // stationary mouse. Keep the arrow-key selection until a real move.
    return {onPointerDown: select, onPointerMove: e => {
      if (!keyboard.current || e.movementX || e.movementY) select();
    }};
  }
  return {controls, target, tip, index};
}

const Timeline = React.memo(function Timeline({rows, histogram}) {
  const {controls, target, tip, index} = useChartCursor(rows);
  const max = Math.max(1,...rows.map(row => row.count));
  const step = Math.ceil(max / 4);
  const ticks = Math.ceil(max / step);
  const width = 100 / (rows.length - (histogram ? 0 : 1));
  const points = rows.map((row,i) => ({
    x: (i + (histogram ? .5 : 0)) * width,
    y: 100 - row.count / (ticks * step) * 100
  }));
  const path = points.map(({x,y}) => x + ',' + y).join(' ');
  return <div className="timeline" {...controls}
    aria-label={(histogram ? 'Confidence ranges' : 'Activity by UTC day') + '. Use left and right arrows to explore.'}>
    <div className={histogram ? 'plot histogram' : 'plot'} style={{left: Math.max(30,number(ticks*step).length*8+15)}}>
      {Array.from({length: ticks+1}, (_,i) =>
        <span key={i} className="grid-line" style={{bottom: i/ticks*100+'%'}}><span>{number(i*step)}</span></span>)}
      {points.map(({x},i) => <span key={i} className="tick" style={{left:x+'%'}}>{rows[i].tick}</span>)}
      <svg width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="bar-fill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--accent)"/><stop offset="100%" stopColor="var(--info)" stopOpacity=".72"/>
          </linearGradient>
          <linearGradient id="activity-fill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--accent)" stopOpacity=".45"/>
            <stop offset="68%" stopColor="var(--info)" stopOpacity=".12"/>
            <stop offset="100%" stopColor="var(--accent)" stopOpacity=".01"/>
          </linearGradient>
        </defs>
        {histogram ? <g className="bars">{points.map(({x,y},i) =>
          <rect key={i} x={x+'%'} y={y+'%'} height={100-y+'%'} rx="7"
            fill={index===i ? 'var(--accent)' : 'url(#bar-fill)'}/>)}</g>
          : <g className="activity">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points={'0,100 '+path+' 100,100'} fill="url(#activity-fill)"/>
              <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
            </svg>
            {points.map(({x,y},i) => <circle key={i} cx={x+'%'} cy={y+'%'} r={index===i ? 6 : 4}
              fill={index===i ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth="2"/>)}
          </g>}
        {points.map(({x},i) => <rect key={i} {...target(i)} x={Math.max(0,x-width/2)+'%'} width={(!histogram && (i===0 || i===rows.length-1) ? width/2 : width)+'%'} height="100%"
          fill={histogram && index===i ? 'var(--sea)' : 'transparent'}/>)}
        {!histogram && points[index] && <line x1={points[index].x+'%'} x2={points[index].x+'%'} y2="100%"
          stroke="var(--accent)" strokeDasharray="4 4" pointerEvents="none"/>}
      </svg>
      {tip}
    </div>
  </div>;
});

function Trends({daily, confidence, scope, history, refresh}) {
  const [histogram, setHistogram] = useState(false);
  const [table, setTable] = useState(false);
  const days = React.useMemo(() => activityDays(daily), [daily]);
  const rows = histogram ? confidence.bins : days;
  const weekly = days.reduce((sum, row) => sum + row.count, 0);
  const description = histogram ? 'Model confidence (%) · ' + scope
    : days[0].label + ' – ' + days[6].label + ' UTC · ' + number(weekly) + ' saved';
  return <ChartPanel title={histogram ? 'Confidence distribution' : 'Analysis activity'} description={description}>
    <div className="trend-controls">
      <div role="group" aria-label="Chart metric">
        <button aria-pressed={!histogram} onClick={() => setHistogram(false)}>Activity</button>
        <button aria-pressed={histogram} onClick={() => setHistogram(true)}>Confidence</button>
      </div>
      <button className="icon" title={table ? 'Show chart' : 'Show data table'}
        aria-label={table ? 'Show chart' : 'Show data table'} onClick={() => setTable(!table)}>
        {table ? <ChartNoAxesColumn size={17}/> : <Table2 size={17}/>}
      </button>
    </div>
    {histogram && history?.loading && !history.data ? <div className="skeleton" role="status" aria-label="Loading scores"/>
      : histogram && history?.error ? <><ErrorBox error={history.error}/><Button onClick={refresh}>Retry</Button></>
      : table ? <table className="trend-table" aria-label={histogram ? 'Confidence distribution' : 'Analysis activity'}>
          <thead><tr><th>{histogram ? 'Confidence' : 'Date (UTC)'}</th><th>Saved</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.label}><td>{row.label}</td><td>{number(row.count)}</td></tr>)}</tbody>
        </table>
      : !histogram && !weekly ? <div className="quiet-week"><Clock3/><p>No analyses saved in the last seven days.</p></div>
      : <Timeline key={histogram} rows={rows} histogram={histogram}/>}
  </ChartPanel>;
}

const Distribution = React.memo(function Distribution({distribution, total}) {
  const visible = distribution.filter(row => row.count > 0);
  const {controls, target, tip, index} = useChartCursor(visible);
  let offset = 0;
  return <ChartPanel title="Classification mix" description="Saved model predictions. Verify claims independently.">
    <div className="mix-plot">
      <div className="mix-ring" {...controls} aria-label="Classification distribution. Use left and right arrows to explore.">
        <svg viewBox="0 0 174 174" height="174" width="174" aria-hidden="true">
          <g transform="rotate(-90 87 87)" fill="none" strokeWidth="20">
            {visible.map((row, i) => {
              const size = row.count / total * 100;
              const start = offset;
              offset += size;
              const gap = visible.length === 1 ? 0 : Math.min(.4, size/10);
              return <circle key={row.label} {...target(i)} cx="87" cy="87" r="69" pathLength="100"
                stroke={colors[row.tone]} strokeDasharray={size-gap+' 100'} strokeDashoffset={-start}
                opacity={index == null || index===i ? 1 : .55}/>;
            })}
          </g>
        </svg>
        {tip}
        <div><strong>{number(total)}</strong><small>Saved</small></div>
      </div>
      <ul className="mix-key">
        {distribution.map(row => <li key={row.label}>
          <i className={row.tone}/><span>{row.label}</span>
          <b>{number(row.count)}</b><span>{percent(row.count / total * 100)}</span>
        </li>)}
      </ul>
    </div>
  </ChartPanel>;
});

function Recent({items}) {
  return <Panel as="section" className="dispatches">
    <div className="section-line"><h2>Recent analyses</h2><Link to="/history">View history <ArrowRight size={15}/></Link></div>
    <ol>{items.map(item => {
      const date = new Date(item.created_at.replace(' ', 'T') + 'Z');
      return <li key={item.id}>
        <Link to={'/history/' + item.id}>
          <div className="dispatch-title">
            <strong>{item.title}</strong>
            <time dateTime={date.toISOString()}>{timestamp.format(date)} UTC</time>
          </div>
          <Status label={item.label}/>
          <span className="dispatch-score">{item.confidence}%<small>Confidence</small></span>
          <ArrowUpRight size={17}/>
        </Link>
      </li>;
    })}</ol>
  </Panel>;
}

function ModelSummary({modelState, health, refresh}) {
  const {data, loading, error} = modelState;
  return <Panel as="section" className="model-brief">
    <div className="section-line"><h2>Model intelligence</h2><BrainCircuit size={21}/></div>
    <ModelStatus health={health}/>
    {loading ? <div className="skeleton" role="status" aria-label="Loading model information"/>
      : error ? <><ErrorBox error={error}/><Button onClick={refresh}>Retry</Button></>
      : <>
        <p className="dataset">{data.source}</p>
        <p>{number(data.train_count)} training · {number(data.test_count)} test examples</p>
        <div className="evaluation">
          <h3>Held-out accuracy</h3>
          {Object.entries(data.models).map(([name, metrics]) =>
            <div key={name}>
              <span>{name}{name === data.selected_model && <small>Selected classifier</small>}</span>
              <b>{(metrics.accuracy * 100).toFixed(2)}%</b>
            </div>
          )}
        </div>
        <p>These scores measure performance on the held-out dataset. They don’t establish the accuracy of real-world fact-checking.</p>
      </>}
    <Link to="/model">Model insights <ArrowRight size={15}/></Link>
  </Panel>;
}

export default function Dashboard({user, health, modelState, summary, total, labels, history, refresh}) {
  const {data, loading, error} = summary;
  // Keep charts mounted during a refresh. Other service updates should not
  // rebuild chart data or restart an entrance while someone is reading it.
  const distribution = React.useMemo(() => labels.map(label => ({
    label, tone: labelClass(label), count: data?.counts.find(row => row.label === label)?.count ?? 0
  })), [labels, data?.counts]);
  const scores = history ? history.data?.items : data?.recent;
  const confidence = React.useMemo(() => confidenceSummary(scores ?? []), [scores]);
  const scope = history?.loading ? 'Loading scores…' : history?.error ? 'Scores unavailable'
    : confidence.size < total ? 'Latest ' + number(confidence.size) + ' saved' : 'All saved analyses';
  return <div className="intelligence" aria-busy={Boolean(loading || history?.loading)}>
    <Overview {...{user, health, refresh}} loading={loading || health.loading || modelState.loading || history?.loading}/>
    {loading && !data ? <Loading message="Loading your dashboard"/> : error ? <Panel className="empty">
      <h2>Dashboard unavailable</h2><ErrorBox error={error}/><Button onClick={refresh}>Retry</Button>
    </Panel>
      : <>
        {total > 0 && <>
          <Metrics {...{total, distribution, confidence, scope, history}}/>
          <div className="insight-pair">
            <Trends daily={data.daily} {...{confidence, scope, history, refresh}}/>
            <Distribution {...{distribution, total}}/>
          </div>
        </>}
        <div className="insight-pair">
          {total ? <Recent items={data.recent}/> :
            <Panel as="section" className="first-report">
              <BookOpen size={36} strokeWidth={1.25}/>
              <h2>Your archive is empty</h2>
              <p>Analyze a headline or article with “Save to my analysis history” selected. Your activity and classification breakdown will appear here.</p>
              <Link className="button primary" to="/">Analyze your first article <ArrowRight size={16}/></Link>
            </Panel>}
          <ModelSummary {...{modelState, health, refresh}}/>
        </div>
      </>}
  </div>;
}
