import React from 'react';
import {CircleAlert, Info, X} from 'lucide-react';

export function Lens({size = 43, className = ''}) {
  return <img className={className} src="/lens.svg" width={size} height={size} alt=""/>;
}

export function Button({variant = 'neutral', className = '', type = 'button', ...props}) {
  return <button type={type} className={['button', variant, className].join(' ')} {...props}/>;
}

export function Panel({as: Tag = 'div', className = '', ...props}) {
  return <Tag className={'card ' + className} {...props}/>;
}

export function Loading() {
  return <Panel className="empty" role="status">
    <div className="skeleton"/><p>Loading workspace…</p>
  </Panel>;
}

export function ErrorBox({error}) {
  return error ? <div className="error" role="alert"><CircleAlert size={18}/><span>{error}</span></div> : null;
}

export function Toast({message, dismiss}) {
  return message && <div role="status" className="toast">
    <Info size={18}/>{message}
    <button className="icon" onClick={dismiss} aria-label="Dismiss notification"><X size={18}/></button>
  </div>;
}

export function Head({eyebrow, title, description, action}) {
  return <div className="page-head">
    <div>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {action}
  </div>;
}

export const labelClass = label => label === 'Likely Reliable' ? 'good'
  : label === 'Potentially Misleading' ? 'warn' : 'uncertain';

export function Status({label}) {
  return <span className={'badge ' + labelClass(label)}><i/>{label}</span>;
}

export function Stat({icon: Icon, title, value, cls = '', detail}) {
  return <Panel className="stat">
    <span className={'stat-icon ' + cls}><Icon size={21}/></span>
    <span>{title}</span><strong>{value}</strong>
    {detail && <small>{detail}</small>}
  </Panel>;
}

export function ChartPanel({title, description, children}) {
  return <Panel as="section" className="chart" aria-label={title}>
    <h3>{title}</h3><p>{description}</p>{children}
  </Panel>;
}
