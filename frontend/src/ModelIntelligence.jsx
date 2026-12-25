import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Check, Database, FileText, Gauge, Layers, ListFilter, RefreshCw, Scale, ScrollText, X} from 'lucide-react';
import {Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Button, ErrorBox, Loading, Panel} from './ui';
import './intelligence.css';

const measures = [
  ['accuracy', 'Accuracy', 'Share of held-out articles placed in the correct class.'],
  ['precision', 'Macro precision', 'For each predicted class, what fraction of the predictions were correct? Both classes receive equal weight.'],
  ['recall', 'Macro recall', 'For each actual class, what fraction of its articles did the model identify? Both classes receive equal weight.'],
  ['f1', 'Macro F1', 'The harmonic mean of precision and recall is computed for each class, then averaged across the two classes.']
];
const validRate = value => Number.isFinite(value) && value >= 0 && value <= 1;
const validCount = value => Number.isSafeInteger(value) && value >= 0;
const percentage = value => validRate(value) ? (value * 100).toFixed(2) + '%' : 'Unavailable';
const count = value => validCount(value) ? value.toLocaleString('en-US') : 'Unavailable';
const pairedFiles = data => !data.demo && data.source === 'User-supplied Fake/True dataset';

function LayersDiagram() {
  return <svg className="lab-diagram" viewBox="0 0 420 218" aria-hidden="true" fill="none">
    <defs>
      <pattern id="lab-grid" width="26" height="14" patternUnits="userSpaceOnUse">
        <path d="M0 7 13 0 26 7 13 14Z" stroke="currentColor" strokeWidth=".45"/>
      </pattern>
    </defs>
    <path d="M1 114 195 10 405 114 210 216Z" fill="url(#lab-grid)" opacity=".18"/>
    <path d="M62 60v96M194 7v98M326 60v96M194 113v93" stroke="currentColor" strokeDasharray="2 4" opacity=".58"/>
    {[2,1,0].map(level => <g key={level} transform={'translate(0 ' + level * 46 + ')'}>
      <path className="lab-plane" d="M62 60 194 7 326 60 194 113Z" fillOpacity=".91" stroke="currentColor"/>
      <path d="M62 64 194 117 326 64" stroke="currentColor" opacity=".5"/>
      <g transform="matrix(1 .4 -1 .4 194 16)" stroke="currentColor">
        {level === 0 && <>
          <path d="M16 14H92M16 23H64" strokeWidth="5"/>
          {Array.from({length: 8}, (_, i) => <path key={i} d={'M16 ' + (38 + i * 8) + 'h36m9 0h33'} strokeWidth="2" opacity=".85"/>)}
        </>}
        {level === 1 && Array.from({length: 9}, (_, i) =>
          <path key={i} d={'M' + (14 + i * 10) + ' 14V98'} strokeDasharray="4 4"/>)}
        {level === 2 && <path d="M14 63H98M16 74H79M16 85H96" strokeWidth="4"/>}
      </g>
      <path d="M326 60h16l8-8h51" stroke="currentColor" strokeWidth=".8"/>
      <circle cx="326" cy="60" r="3" fill="currentColor"/>
      <text x="351" y="45" fill="currentColor">{['TEXT','TF-IDF','SCORE'][level]}</text>
    </g>)}
  </svg>;
}

function LabHeader({data, health, retry, loading}) {
  const ready = health.data?.ml?.status === 'ready';
  return <Panel as="header" className="lab-hero">
    <div>
      <div className="eyebrow">Machine learning · Evaluation</div>
      <h1>Model <em>intelligence</em></h1>
      <p>{pairedFiles(data) ? 'ISOT Fake and Real News Dataset' : data.source || 'Dataset unavailable'}</p>
      <div className="lab-status">
        <span role="status"><i className={!health.loading && ready ? 'good' : 'uncertain'}/>
          {health.loading ? 'Checking model' : ready ? (health.data.ml.demo ? 'Demo model ready' : 'Model ready') : 'Model status unknown'}
        </span>
        <button className="icon" aria-label="Refresh model information" title="Refresh model information"
          disabled={loading || health.loading} onClick={retry}><RefreshCw size={15}/></button>
      </div>
    </div>
    <LayersDiagram/>
  </Panel>;
}

function MetricTip({active, payload}) {
  const row = payload?.[0]?.payload;
  return active && row ? <div role="status" className="lab-tip">{row.name}<strong>{percentage(row.value)}</strong></div> : null;
}

function Performance({models, selected, samples}) {
  const [choice, choose] = useState(0);
  const [key, title, explanation] = measures[choice];
  const current = models.find(model => model.name === selected);
  const rows = models.map(({name, scores}) => ({name, value: scores[key]}));
  const comparable = rows.length > 1 && rows.every(row => validRate(row.value));
  const leaders = comparable ? rows.filter(row => row.value === Math.max(...rows.map(r => r.value))) : [];
  const color = name => name === selected ? 'var(--accent)' : 'var(--info)';
  return <Panel as="section" className="lab-performance">
    <div className="lab-heading">
      <h2>Prediction model <em>{current?.name || 'Unavailable'}</em></h2>
      <span><Database size={15}/>{count(samples)} test examples</span>
    </div>
      <p className="metric-instruction">Select a metric to compare both models on the same test split.</p>
      <div className="metric-picker" role="group" aria-label="Select a metric to compare">
      {measures.map(([id, label], i) => <button key={id} aria-pressed={choice === i}
        onClick={() => choose(i)} aria-controls="model-comparison">
        <span>{label}</span><strong>{percentage(current?.scores[id])}</strong>
      </button>)}
    </div>
    <div id="model-comparison">
      <div className="measure-copy" aria-live="polite">
        <h3>{title} comparison</h3>
        <p>{explanation}</p>
        {comparable && <p className="lab-leader">{leaders.length === 1
          ? 'Highest ' + title.toLowerCase() + ' · ' + leaders[0].name
          : 'Equal highest ' + title.toLowerCase() + ' · ' + leaders.map(r => r.name).join(', ')}</p>}
        {!comparable && <p>Both model scores are needed for a comparison.</p>}
      </div>
      <div className="measure-plot">
        <ul>{rows.map(row => <li key={row.name}>
          <i style={{background: color(row.name)}}/>{row.name}<b>{percentage(row.value)}</b>
        </li>)}</ul>
        {comparable && <div key={key} className="lab-bars">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={rows} layout="vertical" accessibilityLayer title={title + ' by model'}
              margin={{left: 12, right: 18, bottom: 0, top: 3}}>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3"/>
              <XAxis type="number" domain={[0,1]} ticks={[0,.25,.5,.75,1]} tickFormatter={v => v * 100 + '%'}
                tick={{fontSize: 11, fill: 'var(--muted)'}} tickLine={false} axisLine={false}/>
              <YAxis type="category" dataKey="name" hide/>
              <Tooltip content={<MetricTip/>} cursor={false} isAnimationActive={false}/>
              <Bar dataKey="value" name={title} barSize={12} radius={[0,3,3,0]} isAnimationActive={false}>
                {rows.map(row => <Cell key={row.name} fill={color(row.name)}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>}
      </div>
    </div>
  </Panel>;
}

// classifier.js uses LABELS.indexOf(label) and matrix[actual][prediction].
const classes = ['Misleading', 'Reliable'];
function Matrix({name, scores, selected, peak, highest}) {
  const [cell, setCell] = useState(null);
  const matrix = scores.confusion_matrix;
  const complete = classes.every((_, i) => classes.every((_, j) => validCount(matrix?.[i]?.[j])));
  return <Panel as="section" className="lab-matrix">
    <h3>{name}</h3>
    <div className="matrix-meta">
        <span>{selected == null ? 'Evaluated model' : selected ? 'Prediction model' : 'Comparison model'}</span>
      {highest && <span>Highest accuracy</span>}
      <b>{percentage(scores.accuracy)}</b>
    </div>
    {!complete ? <p>Confusion matrix unavailable.</p> : <>
      <table aria-label={name + ' confusion matrix'}>
        <colgroup><col/></colgroup><colgroup span={2}/>
        <thead><tr><td/><th colSpan={2} scope="colgroup">Predicted class</th></tr>
          <tr><th>Actual class</th>{classes.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{classes.map((actual, i) => <tr key={actual}><th scope="row">{actual}</th>
          {classes.map((predicted, j) => {
            const value = matrix[i][j];
            const correct = i === j;
            const Icon = correct ? Check : X;
            const text = count(value) + ' labeled ' + actual.toLowerCase() + ', predicted ' + predicted.toLowerCase() + '.';
            return <td key={predicted}>
              <button className={correct ? 'good' : 'warn'} style={{'--heat': peak ? value / peak : 0}}
                aria-label={(correct ? 'Correct. ' : 'Incorrect. ') + text}
                onFocus={() => setCell(text)} onClick={() => setCell(text)} onMouseEnter={() => setCell(text)}>
                <Icon size={15}/><strong>{count(value)}</strong>
              </button>
            </td>;
          })}
        </tr>)}</tbody>
      </table>
      <p role="status">{cell || 'Select a cell to inspect its actual and predicted classes.'}</p>
    </>}
  </Panel>;
}

function Matrices({models, selected}) {
  const values = models.flatMap(({scores}) => classes.flatMap((_, i) =>
    classes.map((_, j) => scores.confusion_matrix?.[i]?.[j]))).filter(validCount);
  const peak = Math.max(0, ...values);
  const rates = models.map(m => m.scores.accuracy);
  const rank = rates.length > 1 && rates.every(validRate);
  return <section>
    <div className="lab-heading"><h2>Confusion matrices</h2>
      <span><Check size={16} className="good"/>Correct <X size={16} className="warn"/>Incorrect</span>
    </div>
    <p>Rows show dataset labels. Columns show binary predictions at the 50% cutoff. Stronger shading means more articles on the same scale across both models.</p>
    <div className="matrix-pair">
      {models.map(model => <Matrix key={model.name} {...model} selected={selected ? model.name === selected : null}
        peak={peak} highest={rank && model.scores.accuracy === Math.max(...rates)}/>)}
    </div>
  </section>;
}

function Dataset({data}) {
  const {train_count: train, test_count: test, class_counts: counts} = data;
  const total = validCount(train) && validCount(test) ? train + test : null;
  return <Panel as="section" className="lab-dataset">
    <div>
      <div className="eyebrow">Dataset &amp; method</div>
      <h2>{pairedFiles(data) ? 'ISOT Fake and Real News Dataset' : data.source || 'Dataset information unavailable'}</h2>
      <p>{pairedFiles(data) ? 'The project identifies this dataset as ISOT. The model metadata records the source as “' + data.source + '”.' : data.implementation}</p>
      {pairedFiles(data) && <p>Training combines each title and body. Fake.csv maps to misleading and True.csv to reliable.</p>}
      <p>{data.split}</p>
        <p>Training normalizes whitespace, limits text to 15,000 characters and drops entries shorter than 30 characters. It merges case-insensitive duplicates and excludes conflicting labels. The API does not report removal counts.</p>
    </div>
    <div className="lab-counts">
      <div><span>Processed records</span><strong>{count(total)}</strong></div>
      {classes.map(label => <div key={label}><span>{label}</span><b>{count(counts?.[label.toLowerCase()])}</b></div>)}
      {total > 0 && <div className="split-scale" aria-hidden="true"><i style={{width: train / total * 100 + '%'}}/></div>}
      <div><span>Training {total > 0 && percentage(train / total)}</span><b>{count(train)}</b></div>
      <div><span>Test {total > 0 && percentage(test / total)}</span><b>{count(test)}</b></div>
    </div>
  </Panel>;
}

const stages = [
  [FileText, 'News input', 'The classifier receives the submitted article or headline text.'],
  [ListFilter, 'Preprocessing', 'Lowercase the text and extract runs of English letters and digits.'],
  [Layers, 'Features', 'Count single words and adjacent pairs. Apply log-scaled TF-IDF and L2 normalization.'],
  [Scale, 'Classification', 'Logistic Regression weights the features and applies a sigmoid to produce a class score.'],
  [Gauge, 'Confidence', 'Take the higher class score and check text length, vocabulary coverage and confidence.'],
  [ScrollText, 'Report', 'Show the label, both pattern scores, model reasons and independent research links.']
];

function Method() {
  return <section className="lab-method">
    <h2>From text to report</h2>
    <p>The JavaScript classifier uses a vocabulary and inverse document frequencies learned from training articles alone.</p>
    <ol>{stages.map(([Icon, title, description]) => <li key={title}>
      <Icon size={20}/><h3>{title}</h3><p>{description}</p>
    </li>)}</ol>
  </section>;
}

function Transparency({data}) {
  return <section className="lab-notes">
    <h2>Reading the results</h2>
    <div>
      <article><h3>What the test measures</h3>
        <p>Held-out accuracy measures agreement with dataset labels. {data.note || 'A random split can share sources, topics and dates across training and testing.'}</p>
        <p>Multinomial Naive Bayes compares class-specific term weights and class priors on the same split. Its evaluation score does not switch the prediction model.</p>
      </article>
      <article><h3>Why predictions can be uncertain</h3>
        <p>Live analysis returns Uncertain for fewer than eight alphabetic tokens, vocabulary coverage below 35%, or confidence below 70%. The binary evaluation does not apply these checks.</p>
        <p>All three built-in examples returned Uncertain in browser testing because their scores fell below the threshold. The short claim also triggered the length check.</p>
        <p>Confidence is not a calibrated probability that a claim is true. Check primary documents and independent reporting before sharing.</p>
        <Link to="/">Analyze news <ArrowRight size={15}/></Link>
      </article>
    </div>
  </section>;
}

export default function ModelIntelligence({state, health, retry}) {
  const {data, error, loading} = state;
  if (loading) return <Loading/>;
  if (error || !data) return <Panel className="lab-failure">
    <h1>Model intelligence</h1><ErrorBox error={error || 'Model information unavailable.'}/>
    <Button onClick={retry}>Retry</Button>
  </Panel>;
  const models = Object.entries(data.models || {}).map(([name, scores]) => ({name, scores: scores || {}}));
  return <div className="laboratory">
    <LabHeader {...{data, health, retry, loading}}/>
    {data.demo && <div className="notice">Synthetic demonstration data. These scores do not measure real-world reliability.</div>}
    {models.length ? <>
      <Performance models={models} selected={data.selected_model} samples={data.test_count}/>
      <Matrices models={models} selected={data.selected_model}/>
    </> : <ErrorBox error="No evaluation metrics were returned for this model."/>}
    <Dataset data={data}/>
    <Method/>
    <Transparency data={data}/>
  </div>;
}
