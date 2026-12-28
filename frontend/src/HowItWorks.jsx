import React, {useLayoutEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Play
} from 'lucide-react';
import {Sculpture} from './Sculpture';
import {BusyIcon, Button, Counter, ErrorBox, Panel, Status, labelClass} from './ui';
import {usePanelReveal} from './Hero';
import './pages.css';

const steps = [
  ['News input', 'Start with the words',
    'The JavaScript classifier reads the headline or article text you submit. The optional title names your report. A source URL helps you revisit the story. Neither field contributes to the score.'],
  ['Preprocessing', 'Separate the text into tokens',
    'TruthLens converts the text to lowercase and finds sequences of letters a–z and digits 0–9. Spaces and punctuation separate these pieces, called tokens.'],
  ['TF-IDF', 'Look at words in context',
    'The classifier counts single tokens and neighboring pairs. It keeps terms in its training vocabulary, weights them with TF-IDF and normalizes the resulting list of numbers.'],
  ['Classification', 'Compare two language patterns',
    'Logistic Regression is the live classifier. It combines the weighted features into two complementary scores. Naive Bayes uses the same feature representation in a separate evaluation. It never determines your prediction.'],
  ['Analysis report', 'Check the claim yourself',
    'Read the prediction alongside its reasons. Follow the source back to the original evidence and compare independent reporting. TruthLens does not retrieve or verify that evidence for you.']
];

const checks = [
  ['Trace the original source', 'Follow links and quotations back to the first publication, document or recording. Check who produced it and whether you can inspect the evidence directly.'],
  ['Check both dates', 'Compare the date of publication with the date the event happened. Look for corrections or later updates before sharing an older story.'],
  ['Compare independent accounts', 'Find coverage from reporters who gathered their own evidence. Several sites repeating the same press release still give you only one source.'],
  ['Read beyond the headline', 'Compare the headline with the full article. Look for missing conditions, cropped quotations and headlines that turn a possibility into a certainty.'],
  ['Separate claims from opinions', 'Underline statements that could be checked against records. A writer’s judgment about an event needs different scrutiny from a claim about when it happened.'],
  ['Treat uncertainty as a prompt to investigate', 'A short passage, unfamiliar vocabulary or close scores can all lead to Uncertain. Try the complete article for context. Even a confident classification needs independent evidence.']
];

const number = i => String(i + 1).padStart(2, '0');

function jumpToSection(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  if (!section) return;
  event.preventDefault();
  section.focus({preventScroll: true});
  section.scrollIntoView({block: 'start'});
}

// Mirror the tokenizer for teaching. No fitted vocabulary or IDF is shipped here.
const tokenize = text => text.toLowerCase().match(/[a-z0-9]+/g) || [];

function Terms({words, features}) {
  const [pairs, setPairs] = useState(true);
  const [index, select] = useState(0);
  const items = features && pairs ? words.slice(1).map((word, i) => words[i] + ' ' + word) : words;
  const term = items[index];
  const count = items.filter(item => item === term).length;
  return <>
    {features && <div className="term-kind" role="group" aria-label="Candidate features">
      {['Single tokens', 'Adjacent pairs'].map((label, i) =>
        <button key={label} aria-pressed={pairs === Boolean(i)} onClick={() => {
          setPairs(Boolean(i));
          select(0);
        }}>{label}</button>)}
    </div>}
    <small>{items.length} {features ? 'candidates before vocabulary filtering' : 'tokens in reading order'}. Select one to inspect it.</small>
    <div className="lesson-tokens" key={String(pairs)}>
      {items.slice(0, 10).map((item, i) =>
        <button key={i} aria-pressed={i === index} onClick={() => select(i)}
          style={{animationDelay: 'calc(var(--token-step) * ' + Math.min(i, 6) + ')'}}>{item}</button>)}
      {items.length > 10 && <small>+{items.length - 10} more</small>}
    </div>
    {term && <div className="term-reading" aria-live="polite">
      <strong>{term}</strong>
      <span>Occurrences in text <b>{count}</b></span>
      {features ? <span>1 + ln({count}) = <b>{(1 + Math.log(count)).toFixed(3)}</b></span>
        : <span>Token position <b>{index + 1}</b></span>}
    </div>}
    {features && <p>TF-IDF means term frequency times inverse document frequency. The number above is the log-scaled frequency only. The model multiplies it by a learned IDF for known terms, then normalizes the vector. The API does not expose individual weights.</p>}
  </>;
}

function Illustration({step, text}) {
  return <div className="lesson-output">
    {step === 0 ? <blockquote>{text}</blockquote> : <Terms words={tokenize(text)} features={step === 2}/>}
    <small className="lesson-caption">Illustrative example before prediction</small>
  </div>;
}

function Prediction({result, step, busy, error, run, text}) {
  if (!result) return <div className="lesson-output">
    {step === 4 && <strong>Illustrative report · Unscored</strong>}
    <p>Run this example through the current model to see its actual scores. The sample won’t be saved to your history.</p>
    <ErrorBox error={error}/>
    <Button variant="primary" onClick={run} disabled={busy}>
      {busy ? <BusyIcon size={16}/> : <Play size={15}/>}
      {busy ? 'Analyzing…' : error ? 'Retry sample' : 'Run sample'}
    </Button>
  </div>;
  return <div className="lesson-output">
    <small className="lesson-caption">API result · {result.model}{result.demo && ' · Demo model'}</small>
    {Object.entries(result.probabilities).map(([key, value]) =>
      <div className="lesson-score" key={key}>
        <span>{key === 'reliable' ? 'Reliable pattern' : 'Misleading pattern'}</span>
        <b>{value}%</b>
        <div><i className={key === 'reliable' ? 'good' : 'warn'} style={{width: value + '%'}}/></div>
      </div>)}
    <p>The two scores add up to 100%. They describe language patterns and cannot establish whether a claim is true.</p>
    {step === 3 && <>
      <dl className="lesson-numbers">
        <div><dt>Alphabetic tokens</dt><dd>{tokenize(text).filter(word => /^[a-z]+$/.test(word)).length}</dd></div>
        <div><dt>Model confidence</dt><dd>{result.confidence}%</dd></div>
        <div><dt>Vocabulary coverage</dt><dd>{result.coverage}%</dd></div>
      </dl>
      <div className="threshold-track" aria-hidden="true">
        <i style={{transform: 'scaleX(' + result.confidence / 100 + ')'}}/>
      </div>
      <small>Model confidence against the 70% minimum</small>
      <p>The model checks the scores before rounding. Coverage measures the share of alphabetic tokens found in the training vocabulary. A familiar vocabulary alone cannot guarantee a high score.</p>
    </>}
    {step === 4 && <>
      <div className="lesson-outcome"><Status label={result.label}/><span>{result.confidence}% confidence</span></div>
      <p>What primary source would you need to check this example? Start by identifying a specific event, date or quotation you can verify.</p>
    </>}
    <ul>{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
  </div>;
}

function Walkthrough({samples, api}) {
  const [step, setStep] = useState(0);
  const [sample, setSample] = useState(samples[0]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sections = useRef([]);
  const terms = tokenize(sample.text).join(' ');

  // Disconnect during the route commit, before the next page resets scroll.
  useLayoutEffect(() => {
    let disposed = false;
    const sync = () => {
      if (disposed) return;
      const index = sections.current.findLastIndex(node =>
        node?.isConnected && node.getBoundingClientRect().top <= innerHeight * .4);
      setStep(Math.max(0, index));
    };
    sync();
    window.addEventListener('scroll', sync, {passive:true});
    window.addEventListener('resize', sync);
    const observer = window.ResizeObserver && new ResizeObserver(sync);
    sections.current.forEach(section => {
      if (section?.isConnected) observer?.observe(section);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  function moveTo(index) {
    const section = sections.current[index];
    if (!section?.isConnected) return;
    section.focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  }

  function visual(index) {
    const tone = index === 4 && result ? labelClass(result.label) : 'ready';
    return <figure className="lesson-art">
      <Sculpture kind="journey" stage={index} text={terms} tone={tone}/>
      <figcaption>{index === 3
        ? <><span>Logistic Regression<br/><b>Live model</b></span><span>Naive Bayes<br/><b>Evaluation only</b></span></>
        : index === 4 ? (result ? result.label + ' · ' + result.confidence + '% confidence' : 'Sample report layout')
        : ['Sample article', 'Tokens in reading order', 'Illustrative feature weights'][index]}</figcaption>
    </figure>;
  }

  async function run() {
    setBusy(true);
    setError('');
    try {
      const response = await api('/analyze', 'POST', {text: sample.text, save: false});
      setResult(response);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="walkthrough" id="walkthrough" aria-labelledby="walk-title" tabIndex={-1}>
    <div className="lesson-heading">
      <h2 id="walk-title">Follow a sample through the model</h2>
      <label>Example
        <select disabled={busy} value={sample.title} onChange={e => {
          setSample(samples.find(item => item.title === e.target.value));
          setResult(null);
          setError('');
        }}>{samples.map(item => <option key={item.title}>{item.title}</option>)}</select>
      </label>
    </div>
    <div className="lesson">
      <span className="sr-only" role="status">{result && (result.label + ', ' + result.confidence + '% confidence')}</span>
      <Panel className="lesson-map">
        {visual(step)}
        <nav aria-label="Analysis stages">
          <ol className="lesson-steps">
            {steps.map(([title], i) => <li key={title}>
              <button aria-current={i === step ? 'step' : undefined} aria-controls={'stage-' + i}
                aria-label={number(i) + ' ' + title} onClick={() => moveTo(i)}>
                <span>{number(i)}</span>{' '}<span>{title}</span>
              </button>
            </li>)}
          </ol>
        </nav>
      </Panel>
      <div className="lesson-story">
        {steps.map(([title, heading, copy], i) =>
          <section ref={node => { sections.current[i] = node; }} key={title} className="card lesson-copy" id={'stage-' + i}
            tabIndex={-1} aria-labelledby={'stage-title-' + i}>
            <div className="eyebrow">Stage {number(i)} / 05 · {title}</div>
            <h3 id={'stage-title-' + i}>{heading}</h3>
            {visual(i)}
            <p>{copy}</p>
            {i === 3 && <p>Confidence is the higher class score. TruthLens returns Uncertain for fewer than 8 alphabetic tokens, vocabulary coverage below 35%, or confidence below 70%.</p>}
            {i < 3 ? <Illustration key={sample.title} step={i} text={sample.text}/>
              : <Prediction step={i} text={sample.text} {...{result, run, busy, error}}/>}
            <div className="lesson-navigation">
              <Button disabled={i === 0} onClick={() => moveTo(i - 1)}><ArrowLeft size={15}/>Back</Button>
              {i < 4 ? <Button onClick={() => moveTo(i + 1)}>Next stage<ArrowRight size={15}/></Button>
                : <a href="#verification" onClick={jumpToSection} className="button neutral">Verify claims<ArrowDown size={15}/></a>}
            </div>
          </section>)}
      </div>
    </div>
  </section>;
}

function Training({model}) {
  const paired = model?.source === 'User-supplied Fake/True dataset' && !model.demo;
  return <section className="method-story">
    <Panel>
      <div className="eyebrow">The algorithms</div>
      <h2>Two ways to classify text</h2>
      <p>Text classification assigns a category to writing based on patterns learned from labeled examples. TruthLens uses traditional machine learning in JavaScript.</p>
      <h3>Logistic Regression <small>Prediction model</small></h3>
      <p>Each feature has a learned weight that pushes the result toward one class or the other. A mathematical curve called a sigmoid turns their combined effect into a score between zero and one.</p>
      <details><summary>How the live score is calculated</summary>
        <p>Multiply each normalized TF-IDF value by its learned coefficient. Add the products and the bias. The sigmoid maps that sum to the reliable score. The misleading score is one minus the reliable score.</p>
      </details>
      <h3>Multinomial Naive Bayes <small>Comparison model</small></h3>
      <p>This model starts with how common each class was in training. It combines evidence from individual terms as though they were independent within each class. A higher test score doesn’t switch the live classifier.</p>
      <details><summary>How the comparison is calculated</summary>
        <p>For each class, start with its log prior and add the weighted log likelihoods of the terms. The evaluator compares these sums on the same held-out articles. It stores aggregate results only.</p>
      </details>
    </Panel>
    <Panel as="aside">
      <div className="eyebrow">Training &amp; evaluation</div>
      <h2>What the model learns from</h2>
      {paired ? <p>The project identifies the paired CSV files as the ISOT Fake and Real News Dataset. The model metadata alone cannot verify their origin. Training maps articles in Fake.csv to “misleading” and True.csv to “reliable.” Those are the labels the models learn to predict.</p>
        : <p>{model?.demo ? 'The current model uses synthetic demonstration examples.' : 'The project uses the labels “misleading” and “reliable.”'} The ISOT training workflow imports Fake.csv and True.csv for these two classes.</p>}
      <p>After removing duplicates and conflicting labels, the trainer shuffles each class and holds out about a quarter for testing. Only training articles contribute to the vocabulary, TF-IDF weights and fitted models.</p>
      {Number.isInteger(model?.train_count) && Number.isInteger(model?.test_count) &&
        <dl className="lesson-numbers">
          <div><dt>Training articles</dt><dd><Counter value={model.train_count.toLocaleString()}/></dd></div>
          <div><dt>Held-out articles</dt><dd><Counter value={model.test_count.toLocaleString()}/></dd></div>
        </dl>}
      <p>The binary test compares predictions with the held-out labels. It skips the live uncertainty checks. Related topics, publishers or dates can occur on both sides of the split, so performance can change on unfamiliar news.</p>
      <Link to="/model">Explore model insights <ArrowUpRight size={16}/></Link>
    </Panel>
  </section>;
}

export default function HowItWorks({api, samples, model}) {
  const page = useRef(null);
  usePanelReveal(page);
  return <div className="field-guide" ref={page}>
    <header className="guide-cover">
      <div>
        <div className="eyebrow">How it works</div>
        <h1>How a story<br/>becomes <em>a score.</em></h1>
        <p>Follow a headline from its first words to a model prediction. See what the score can tell you and which questions still need evidence.</p>
        <a href="#walkthrough" onClick={jumpToSection}>Explore the five stages <ArrowDown size={16}/></a>
      </div>
      <figure><Sculpture kind="journey" stage={-1}/></figure>
    </header>
    <Walkthrough {...{samples, api}}/>
    <Training model={model}/>
    <section className="verification-guide" id="verification" tabIndex={-1}>
      <div>
        <div className="eyebrow">Independent verification</div>
        <h2>Before you share</h2>
        <p>A model score describes language patterns. It cannot confirm that an event happened or that a quotation is authentic.</p>
      </div>
      <div>{checks.map(([title, copy], i) => <details key={title}>
        <summary><span>{number(i)}</span>{title}<ChevronDown size={17}/></summary>
        <p>{copy}</p>
      </details>)}</div>
    </section>
    <Panel as="section" className="guide-start">
      <div><h2>Try a story of your own</h2><p>Paste the full text for context and keep the original source handy.</p></div>
      <Link to="/" className="button primary">Analyze news <ArrowRight size={18}/></Link>
    </Panel>
  </div>;
}
