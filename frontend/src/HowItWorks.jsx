import React, {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, FileText, Gauge,
  Layers, ListFilter, LoaderCircle, Play, Scale, ScrollText
} from 'lucide-react';
import {Button, ErrorBox, Panel, Status} from './ui';
import './how-it-works.css';

const steps = [
  [FileText, 'News input', 'Start with the words',
    'The JavaScript classifier reads the headline or article text you submit. The optional title names your report. A source URL helps you revisit the story. Neither field contributes to the score.'],
  [ListFilter, 'Preprocessing', 'Separate the text into tokens',
    'TruthLens converts the text to lowercase and finds sequences of letters a–z and digits 0–9. Spaces and punctuation separate these pieces, called tokens.'],
  [Layers, 'Feature extraction', 'Look at words in context',
    'The classifier counts single tokens and neighboring pairs. It keeps terms in its training vocabulary, weights them with TF-IDF and normalizes the resulting list of numbers.'],
  [Scale, 'Classification', 'Compare two language patterns',
    'Logistic Regression combines the feature weights learned during training. It gives the text two complementary scores, one for each training label.'],
  [Gauge, 'Confidence', 'Decide when to hold back',
    'Confidence is the higher of the two class scores. TruthLens returns Uncertain if the text has fewer than 8 alphabetic tokens, vocabulary coverage below 35%, or confidence below 70%.'],
  [ScrollText, 'Report & verification', 'Check the claim yourself',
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

function Tokens({items}) {
  return <div className="lesson-tokens">
    {items.slice(0, 10).map((term, i) =>
      <code key={i} style={{animationDelay: i * 32 + 'ms'}}>{term}</code>)}
    {items.length > 10 && <small>+{items.length - 10} more</small>}
  </div>;
}

function Illustration({step, text}) {
  // Mirror the tokenizer for teaching only. No model vocabulary or weights are shipped here.
  const words = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  const pairs = words.slice(1).map((word, i) => words[i] + ' ' + word);
  return <div className="lesson-output">
    {step === 0 && <blockquote>{text}</blockquote>}
    {step === 1 && <>
      <small>{words.length} tokens in reading order</small>
      <Tokens items={words}/>
    </>}
    {step === 2 && <>
      <small>Adjacent pairs before vocabulary filtering</small>
      <Tokens items={pairs}/>
      <p>TF-IDF stands for term frequency–inverse document frequency. It favors terms that recur here but appear in fewer training articles. These are candidate pairs. The API does not expose their learned weights.</p>
    </>}
    <small className="lesson-caption">Illustrative example · No prediction at this stage</small>
  </div>;
}

function Prediction({result, step, busy, error, run}) {
  if (!result) return <div className="lesson-output">
    <p>Run this example through the current model to see its actual scores. The sample won’t be saved to your history.</p>
    <ErrorBox error={error}/>
    <Button variant="primary" onClick={run} disabled={busy}>
      {busy ? <LoaderCircle className="spin" size={16}/> : <Play size={15}/>}
      {busy ? 'Analyzing…' : error ? 'Retry sample' : 'Run sample'}
    </Button>
  </div>;
  return <div className="lesson-output">
    <small className="lesson-caption">API result · {result.model}{result.demo && ' · Demo model'}</small>
    {step === 3 && <>
      {Object.entries(result.probabilities).map(([key, value]) =>
        <div className="lesson-score" key={key}>
          <span>{key === 'reliable' ? 'Reliable pattern' : 'Misleading pattern'}</span>
          <b>{value}%</b>
          <div><i className={key === 'reliable' ? 'good' : 'warn'} style={{width: value + '%'}}/></div>
        </div>)}
      <p>The two scores add up to 100%. They describe language patterns and cannot establish whether a claim is true.</p>
    </>}
    {step === 4 && <>
      <dl className="lesson-numbers">
        <div><dt>Model confidence</dt><dd>{result.confidence}%</dd></div>
        <div><dt>Vocabulary coverage</dt><dd>{result.coverage}%</dd></div>
      </dl>
      <p>Coverage measures how many alphabetic tokens occur in the training vocabulary. A familiar vocabulary alone cannot guarantee a high score.</p>
    </>}
    {step === 5 && <>
      <div className="lesson-outcome"><Status label={result.label}/><span>{result.confidence}% confidence</span></div>
      <p>What primary source would you need to check this example? Start by identifying a specific event, date or quotation you can verify.</p>
    </>}
    {step >= 4 && <ul>{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
  </div>;
}

function Walkthrough({samples, api}) {
  const [step, setStep] = useState(0);
  const [sample, setSample] = useState(samples[0]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [, , heading, copy] = steps[step];
  const stage = useRef(null);

  function moveTo(next) {
    setStep(next);
    requestAnimationFrame(() => {
      const panel = stage.current;
      if (!panel) return;
      panel.focus({preventScroll: true});
      panel.scrollIntoView({block: 'start'});
    });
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
          setStep(0);
        }}>{samples.map(item => <option key={item.title}>{item.title}</option>)}</select>
      </label>
    </div>
    <Panel className="lesson">
      <ol className="lesson-steps" aria-label="Analysis steps">
        {steps.map(([Icon, title], i) => <li key={title}>
          <button aria-current={i === step ? 'step' : undefined} aria-controls="lesson-stage"
            onClick={() => setStep(i)}>
            <span>{number(i)}</span><Icon size={17}/>{title}
          </button>
        </li>)}
      </ol>
      <div id="lesson-stage" ref={stage} tabIndex={-1} aria-labelledby="lesson-title">
        <div className="lesson-copy" aria-live="polite">
          <div key={step + sample.title} className="lesson-intro">
            <div className="eyebrow">Step {number(step)} / 06</div>
            <h3 id="lesson-title">{heading}</h3>
            <p>{copy}</p>
          </div>
          {step < 3 ? <Illustration step={step} text={sample.text}/>
            : <Prediction {...{step, result, run, busy, error}}/>}
        </div>
        <div className="lesson-navigation">
          <Button disabled={step === 0} onClick={() => moveTo(step - 1)}><ArrowLeft size={15}/>Back</Button>
          {step < 5 ? <Button onClick={() => moveTo(step + 1)}>Next step<ArrowRight size={15}/></Button>
            : <a href="#verification" onClick={jumpToSection} className="button neutral">Verify claims<ArrowDown size={15}/></a>}
        </div>
      </div>
    </Panel>
  </section>;
}

function Training({model}) {
  const paired = model?.source === 'User-supplied Fake/True dataset' && !model.demo;
  return <section className="method-story">
    <div>
      <div className="eyebrow">The algorithms</div>
      <h2>Two ways to classify text</h2>
      <p>Text classification assigns a category to writing based on patterns learned from labeled examples. TruthLens uses traditional machine learning in JavaScript.</p>
      <h3>Logistic Regression <small>Prediction model</small></h3>
      <p>Each feature has a learned weight that pushes the result toward one class or the other. A mathematical curve called a sigmoid turns their combined effect into a score between zero and one.</p>
      <h3>Multinomial Naive Bayes <small>Comparison model</small></h3>
      <p>This model starts with how common each class was in training. It combines evidence from individual terms as though they were independent within each class. A higher test score doesn’t switch the live classifier.</p>
    </div>
    <aside>
      <div className="eyebrow">Training &amp; evaluation</div>
      <h2>What the model learns from</h2>
      {paired ? <p>The project uses the ISOT Fake and Real News Dataset. Training maps articles in Fake.csv to “misleading” and True.csv to “reliable.” Those are the labels the models learn to predict.</p>
        : <p>{model?.demo ? 'The current model uses synthetic demonstration examples.' : 'The project uses the labels “misleading” and “reliable.”'} The ISOT training workflow imports Fake.csv and True.csv for these two classes.</p>}
      <p>After removing duplicates and conflicting labels, the trainer shuffles each class and holds out about a quarter for testing. Only training articles contribute to the vocabulary, TF-IDF weights and fitted models.</p>
      {Number.isInteger(model?.train_count) && Number.isInteger(model?.test_count) &&
        <dl className="lesson-numbers">
          <div><dt>Training articles</dt><dd>{model.train_count.toLocaleString()}</dd></div>
          <div><dt>Held-out articles</dt><dd>{model.test_count.toLocaleString()}</dd></div>
        </dl>}
      <p>The binary test compares predictions with the held-out labels. It skips the live uncertainty checks. Related topics, publishers or dates can occur on both sides of the split, so performance can change on unfamiliar news.</p>
      <Link to="/model">Explore model insights <ArrowUpRight size={16}/></Link>
    </aside>
  </section>;
}

export default function HowItWorks({api, samples, model}) {
  return <div className="field-guide">
    <header className="guide-cover">
      <div>
        <div className="eyebrow">How it works</div>
        <h1>How a story<br/>becomes <em>a score.</em></h1>
        <p>Follow a headline from its first words to a model prediction. See what the score can tell you and which questions still need evidence.</p>
        <a href="#walkthrough" onClick={jumpToSection}>Explore the six steps <ArrowDown size={16}/></a>
      </div>
      <figure>
        <img src="/typewriter.jpg" width="1080" height="720" alt="Illustration of a typewriter turning newsprint into orderly columns of text." fetchPriority="high"/>
      </figure>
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
