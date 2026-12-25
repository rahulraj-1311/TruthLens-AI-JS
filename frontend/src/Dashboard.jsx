import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CheckCircle2, CircleAlert,
  Clock3, FileText, Gauge, Plus, RefreshCw, ShieldQuestion, Table2, ChartNoAxesColumn
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import {Button, ChartPanel, ErrorBox, Loading, Panel, Stat, Status, labelClass} from './ui';
import './dashboard.css';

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
    <div className="overview-actions">
      <button className="icon" onClick={refresh} disabled={loading} aria-label="Refresh dashboard" title="Refresh dashboard">
        <RefreshCw size={17} className={loading ? 'spin' : ''}/>
      </button>
      <Link className="button primary" to="/"><Plus size={18}/>New analysis</Link>
    </div>
  </header>;
}

function Metrics({total, distribution, confidence, scope, history}) {
  return <Panel as="section" className="metrics-strip" aria-label="Saved analysis totals">
    <Stat icon={FileText} title="Total saved" value={number(total)}/>
    {distribution.map(({label, count, tone}) =>
      <Stat key={label} icon={icons[tone]} title={label} value={number(count)} cls={tone}/>
    )}
    <Stat icon={Gauge} title="Avg. confidence" value={history?.loading ? '…' : confidence.mean}
      detail={scope}/>
  </Panel>;
}

function ChartTip({active, payload}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return <div className="chart-tip" role="status">
    <span>{row.label}</span>
    <strong>{number(row.count)} {row.count === 1 ? 'analysis' : 'analyses'}</strong>
  </div>;
}

function Timeline({rows, histogram}) {
  const Chart = histogram ? BarChart : AreaChart;
  const tick = {fontSize: 11, fill: 'var(--muted)'};
  return <div className="timeline">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <Chart data={rows} margin={{left: 0, right: 12, top: 12, bottom: 0}} accessibilityLayer
        title={histogram ? 'Saved analyses by confidence range' : 'Saved analyses by UTC day'}>
        <defs>
          <linearGradient id="activity-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity=".29"/>
            <stop offset="100%" stopColor="var(--accent)" stopOpacity=".01"/>
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5"/>
        <XAxis dataKey="tick" tick={tick} tickLine={false} axisLine={false} interval={0} tickMargin={9}
          angle={histogram ? -43 : 0} textAnchor={histogram ? 'end' : 'middle'} height={histogram ? 60 : 32}/>
        <YAxis allowDecimals={false} width="auto" tick={tick} axisLine={false} tickLine={false} tickMargin={9}/>
        <Tooltip content={<ChartTip/>} cursor={histogram ? {fill: 'var(--surface-3)'} : {stroke: 'var(--muted)'}} isAnimationActive={false}/>
        {histogram
          ? <Bar dataKey="count" name="Saved" fill="var(--accent)" radius={[4,4,0,0]} maxBarSize={52} isAnimationActive={false}/>
          : <Area type="linear" dataKey="count" name="Saved" stroke="var(--accent)" strokeWidth={2.5}
              fill="url(#activity-fill)" dot={{r: 4, strokeWidth: 2, fill: 'var(--surface)'}}
              activeDot={{r: 5}} isAnimationActive={false}/>}
      </Chart>
    </ResponsiveContainer>
  </div>;
}

function Trends({daily, confidence, scope, history, refresh}) {
  const [histogram, setHistogram] = useState(false);
  const [table, setTable] = useState(false);
  const days = activityDays(daily);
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
    {histogram && history?.loading ? <div className="skeleton" role="status" aria-label="Loading scores"/>
      : histogram && history?.error ? <><ErrorBox error={history.error}/><Button onClick={refresh}>Retry</Button></>
      : table ? <table className="trend-table" aria-label={histogram ? 'Confidence distribution' : 'Analysis activity'}>
          <thead><tr><th>{histogram ? 'Confidence' : 'Date (UTC)'}</th><th>Saved</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.label}><td>{row.label}</td><td>{number(row.count)}</td></tr>)}</tbody>
        </table>
      : !histogram && !weekly ? <div className="quiet-week"><Clock3/><p>No analyses saved in the last seven days.</p></div>
      : <Timeline key={String(histogram)} rows={rows} histogram={histogram}/>}
  </ChartPanel>;
}

function Distribution({distribution, total}) {
  const visible = distribution.filter(row => row.count > 0);
  return <ChartPanel title="Classification mix" description="All saved predictions">
    <div className="mix-plot">
      <div className="mix-ring">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart title="Classification distribution" accessibilityLayer>
            <Pie data={visible} dataKey="count" nameKey="label" innerRadius="72%" outerRadius="96%"
              startAngle={90} endAngle={-270} stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}>
              {visible.map(row => <Cell key={row.label} fill={colors[row.tone]}/>)}
            </Pie>
            <Tooltip content={<ChartTip/>} isAnimationActive={false}/>
          </PieChart>
        </ResponsiveContainer>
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
}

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
  const distribution = labels.map(label => ({
    label, tone: labelClass(label), count: data?.counts.find(row => row.label === label)?.count ?? 0
  }));
  const confidence = confidenceSummary(history ? history.data?.items ?? [] : data?.recent ?? []);
  const scope = history?.loading ? 'Loading scores…' : history?.error ? 'Scores unavailable'
    : confidence.size < total ? 'Latest ' + number(confidence.size) + ' saved' : 'All saved analyses';
  return <div className="intelligence">
    <Overview {...{user, health, refresh}} loading={loading || health.loading || modelState.loading || history?.loading}/>
    {loading ? <Loading/> : error ? <div><ErrorBox error={error}/><Button onClick={refresh}>Retry</Button></div>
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
              <Link className="button neutral" to="/">Analyze your first article <ArrowRight size={16}/></Link>
            </Panel>}
          <ModelSummary {...{modelState, health, refresh}}/>
        </div>
      </>}
  </div>;
}
