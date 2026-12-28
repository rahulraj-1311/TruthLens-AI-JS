import React,{useState,useEffect,useContext,createContext} from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,Routes,Route,Navigate,useLocation,useNavigate,useParams} from 'react-router-dom';
import {Info,FileText,Search,Users,MessageSquare,ArrowRight,ChevronRight,LockKeyhole} from 'lucide-react';
import {lazyPage} from './lazyPage';
import {useSession} from './useSession';
import Shell,{supportsSnapshots} from './Shell';
import {Loading,ErrorBox,Head,Stat,Button,Toast} from './ui';
import './tokens.css';
import './motion.css';
import './styles.css';
import './shell.css';
import {Workspace} from './Workspace';
import './workspace.css';
import './polish.css';

// Share one device budget between the decorative canvas and glass effects.
if (navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2 || navigator.connection?.saveData) {
  document.documentElement.dataset.lite = '';
}
const Context=createContext();
const onlineHost=!['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
const useApp=()=>useContext(Context);
const labels=['Likely Reliable','Potentially Misleading','Uncertain'];
const HowItWorks=lazyPage(()=>import('./HowItWorks'));
const Account=lazyPage(()=>import('./Account'));
const Archive=lazyPage(()=>import('./Archive'));
const ModelIntelligence=lazyPage(()=>import('./ModelIntelligence'));
const IntelligenceDashboard=lazyPage(()=>import('./Dashboard'));
const sampleArticles=[
 {title:'Community update',text:'A city council published its meeting minutes on the official municipal website. The budget proposal will be discussed at the next public meeting. The full document is available for public review.'},
 {title:'Viral message',text:'SHOCKING secret revealed! They are hiding the truth from everyone. Share this unbelievable discovery now before the authorities delete it forever. Anonymous insiders claim the secret is being hidden by powerful people.'},
 {title:'Short claim',text:'A new discovery was announced today.'}
];
async function api(url,method='GET',body,signal){
  let res;
  try{res=await fetch('/api'+url,{method,signal,credentials:'same-origin',headers:body!==undefined?{'Content-Type':'application/json'}:undefined,body:body!==undefined?JSON.stringify(body):undefined});}
  catch{throw new Error('Unable to reach the backend. Check your connection and try again.');}
  let data;
  try{data=await res.json();}catch{throw new Error('Backend unavailable: the API returned a non-JSON response. Check the deployment configuration.');}
  if(!res.ok){
    const expired=res.status===401 && data?.error==='Sign in to continue.';
    if(expired)window.dispatchEvent(new Event('truthlens:session-ended'));
    if(res.status===429)throw new Error('Too many requests. Please wait before trying again.');
    if(url.startsWith('/auth/') || url.startsWith('/profile')){
      if(expired)throw new Error('Your session ended. Sign in again to continue.');
      if(url==='/auth/login' && res.status===401)throw new Error('Unable to sign in. Check your email and password or account availability.');
      if(url==='/auth/register' && res.status===409)throw new Error('An account already exists for this email. Sign in instead.');
      if(url==='/profile/password' && res.status===401)throw new Error('Your current password is incorrect.');
      if(res.status===400)throw new Error('Check the information you entered and try again.');
      throw new Error('The account service could not complete your request. Please try again.');
    }
    throw new Error(data?.error||'Request failed.');
  }
  if(!data||typeof data!=='object')throw new Error('Unexpected API response. Please try again.');
  return data;
}
function date(value){if(!value)return '—';return new Date(value.includes('T')?value:value.replace(' ','T')+'Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}
function download(name,value,type='application/json'){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([value],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function useLoad(url,refresh=0){
 const [state,setState]=useState(null);
 useEffect(()=>{
   if(!url)return;
   const request=new AbortController();
   api(url,'GET',undefined,request.signal).then(data=>!request.signal.aborted&&setState({url,refresh,data,error:''}))
     .catch(e=>!request.signal.aborted&&setState({url,refresh,data:null,error:e.message}));
   return()=>request.abort();
 },[url,refresh]);
 // Never render the previous response when navigating between saved reports.
 if(!state || state.url!==url)return {data:null,error:'',loading:true};
 return {...state,loading:state.refresh!==refresh};
}
function App(){
 const [theme,setTheme]=useState(()=>localStorage.getItem('truthlens-theme')||'dark'),[toast,setToast]=useState('');
 const navigate=useNavigate();
 const [accountBusy,setAccountBusy]=useState('');
 const session=useSession(api,accountBusy,setToast);
 const {user,setUser,ready,sessionError}=session;
 React.useLayoutEffect(()=>{
   document.documentElement.dataset.theme=theme;
   document.querySelector('meta[name="theme-color"]').content=theme==='light'?'#e5e6ed':'#08090f';
   localStorage.setItem('truthlens-theme',theme);
 },[theme]);
 function switchTheme(){
   const change=()=>setTheme(t=>t==='dark'?'light':'dark');
   if(!supportsSnapshots || matchMedia('(prefers-reduced-motion: reduce)').matches){
     change();
     return;
   }
   document.startViewTransition({
     types:['theme'],
     update:()=>flushSync(change)
   });
 }
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t)}},[toast]);
 async function logout(){
   if(accountBusy)return;
   setAccountBusy('logout');
   try{
     await api('/auth/logout','POST',{});
     React.startTransition(()=>{
       setUser(null, false);
       navigate('/',{replace:true});
     });
     setToast('Signed out successfully.');
   }catch(e){setToast(e.message)}
   finally{setAccountBusy('')}
 }
 const [refresh,setRefresh]=useState(0);
 const {pathname}=useLocation();
 const previousPath=React.useRef(pathname);
 useEffect(()=>{
   if((pathname==='/dashboard'||pathname==='/model') && previousPath.current!==pathname)setRefresh(n=>n+1);
   previousPath.current=pathname;
 },[pathname]);
 const health=useLoad("/health",refresh);
 const modelState=useLoad("/model",refresh);
 const retryServices=()=>setRefresh(n=>n+1);
 return <Context.Provider value={{...session,
   accountBusy,setAccountBusy,logout,model:modelState.data,modelState,health,retryServices,toast:setToast}}>
   <Shell user={ready && !sessionError ? user : null} ready={ready && !sessionError} logout={logout} accountBusy={accountBusy} theme={theme}
     toggleTheme={switchTheme}
     health={health} retry={retryServices}>
   <Routes>
    <Route path="/" element={<Analyze/>}/><Route path="/login" element={<AccountRoute page="login"/>}/><Route path="/register" element={<AccountRoute page="register"/>}/>
    <Route path="/dashboard" element={<Protected><Dashboard/></Protected>}/><Route path="/history/:id?" element={<Protected><HistoryPage/></Protected>}/>
    <Route path="/model" element={<ModelPage/>}/><Route path="/about" element={<About/>}/><Route path="/profile" element={<Protected><AccountRoute page="profile"/></Protected>}/><Route path="/feedback" element={<Protected><SupportPage feedback/></Protected>}/><Route path="/privacy" element={<SupportPage/>}/><Route path="/admin" element={<Protected admin><Admin/></Protected>}/><Route path="*" element={<div className="empty card"><Search size={38}/><h2>Page not found</h2><Link to="/" className="button primary">Back to analyzer</Link></div>}/>
   </Routes>
   </Shell>
   <Toast message={toast} dismiss={()=>setToast('')}/>
 </Context.Provider>
}
function SessionError(){
 const {sessionError,checkSession}=useApp();
 return <div className="card empty"><h2>Unable to check your session</h2>
   <ErrorBox error={sessionError}/><button className="button neutral" onClick={checkSession}>Retry</button>
 </div>;
}
function SessionGate({children,requiresLogin=false,admin=false}){
 const {user,ready,sessionError}=useApp();
 const location=useLocation();
 const pending=!ready || !!sessionError;
 if(requiresLogin && !pending && !user)return <Navigate to="/login" state={{from:location.pathname}} replace/>;
 if(admin && !pending && user?.role!=='admin')return <div className="card empty"><LockKeyhole/><h2>Administrator access required</h2><Link to="/">Return to analyzer</Link></div>;
 // Hide protected content during resume but keep same-account form state.
 return <>
   {!ready ? <Loading message="Checking your session"/> : sessionError && <SessionError/>}
   {user!==undefined && (!requiresLogin || user) && <React.Activity key={user?.id ?? 'guest'} mode={pending?'hidden':'visible'}>
     {children}
   </React.Activity>}
 </>;
}
function Protected(props){
 return <SessionGate {...props} requiresLogin/>;
}
function DemoNote(){const {model}=useApp();return model?.demo?<div className="notice"><Info size={18}/><div><b>Demonstration model</b><p>Trained on synthetic sample text. Its scores do not measure real-world truth or accuracy. Train it on a labeled dataset before evaluation.</p></div><Link to="/model">Model details <ChevronRight size={15}/></Link></div>:null}
function Analyze(){
  const {user, model, toast, ready, sessionError, checkSession, draft, revision} = useApp();
  return <Workspace key={revision} {...{user, model, toast, api, download, ready, sessionError, checkSession, draft}} samples={sampleArticles}
    extractionEnabled={model?.deployment?.extraction ?? !onlineHost}>
    <DemoNote/>
  </Workspace>;
}
function AccountRoute({page}){
  const app=useApp();
  const form=<Account key={page} page={page} api={api} app={app}/>;
  return page==='profile' ? form : <SessionGate>{form}</SessionGate>;
}
function Dashboard(){
  const {user,health,modelState,retryServices}=useApp();
  const [version,setVersion]=useState(0);
  const summary=useLoad('/dashboard',version);
  const total=summary.data?.counts.reduce((sum,row)=>sum+row.count,0) ?? 0;
  const needsHistory=total > (summary.data?.recent.length ?? 0);
  const history=useLoad(needsHistory ? '/history' : null,version);
  function refresh(){
    setVersion(n=>n+1);
    retryServices();
  }
  return <IntelligenceDashboard {...{user,health,modelState,summary,total,labels,refresh}}
      history={needsHistory ? history : null}/>;
}
function HistoryPage(){
  const {user,toast}=useApp();
  const {id}=useParams();
  const [refresh,setRefresh]=useState(0);
  const valid=id===undefined || /^[1-9]\d*$/.test(id);
  const state=useLoad(valid ? (id ? '/history/'+id : '/history') : null,refresh);
  if(!valid)return <Navigate to="/history" replace/>;
  return <Archive key={user.id} {...{id,user,toast,api,labels,download,state}} reload={()=>setRefresh(n=>n+1)}/>;
}
function ModelPage(){
  const {health,modelState,retryServices}=useApp();
  return <ModelIntelligence health={health} state={modelState} retry={retryServices}/>;
}
function About(){
  const {model}=useApp();
  return <HowItWorks model={model} samples={sampleArticles} api={api}/>;
}
const Support=lazyPage(()=>import('./Support'));
function SupportPage({feedback=false}){
  const {user,model,health}=useApp();
  return <Support key={user?.id} feedback={feedback} api={api} useLoad={useLoad}
      deployment={model?.deployment ?? health.data?.deployment} demo={model?.demo ?? health.data?.ml?.demo}/>;
}
function Admin(){
  const {toast}=useApp();
  const [refresh,setRefresh]=useState(0);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const {data,loading,error:loadError}=useLoad('/admin',refresh);
  const busy=saving||loading;
  async function update(url,body){
    if(busy)return;
    setSaving(true);
    setError('');
    try{
      await api(url,'PATCH',body);
      setRefresh(n=>n+1);
      toast('Change saved.');
    }catch(e){setError(e.message)}
    finally{setSaving(false)}
  }
  if(loading&&!data)return <Loading/>;
  if(loadError)return <div><ErrorBox error={loadError}/><Button onClick={()=>setRefresh(n=>n+1)}>Retry</Button></div>;
  return <>
    <Head eyebrow="ADMINISTRATION" title="Admin workspace" description="Manage accounts, feedback and aggregate usage."/>
    <ErrorBox error={error}/>
    <div className="stat-grid three admin-stats">
      <Stat icon={Users} title="Registered accounts" value={data.userTotal}/>
      <Stat icon={FileText} title="Saved analyses" value={data.analysisTotal}/>
      <Stat icon={MessageSquare} title="Open feedback (latest 500)" value={data.feedback.filter(f=>f.status==='open').length}/>
    </div>
    <section className="card padded admin-panel" aria-busy={busy}>
      <h2 id="accounts-heading">Accounts</h2>
      <p>Latest 500 accounts. Administrator roles are assigned through a private operator command.</p>
      <div className="table-wrap" role="region" aria-labelledby="accounts-heading" tabIndex={0}>
        <table aria-labelledby="accounts-heading">
          <thead><tr>{['Name','Email','Role','Status','Action'].map(title=><th scope="col" key={title}>{title}</th>)}</tr></thead>
          <tbody>{data.users.map(u=><tr key={u.id}>
            <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.active?'Active':'Disabled'}</td>
            <td>{u.role==='admin'?null:<Button className="small" disabled={busy}
              aria-label={(u.active?'Disable ':'Enable ')+u.email}
              onClick={()=>{
                if(!u.active||window.confirm('Disable this account and end its sessions?'))
                  update('/admin/users/'+u.id,{active:!u.active});
              }}>{u.active?'Disable':'Enable'}</Button>}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    <section className="card padded admin-panel" aria-busy={busy}>
      <div className="section-header"><h2>User feedback</h2><Link to="/model">Model metrics <ArrowRight size={15}/></Link></div>
      {data.feedback.length?data.feedback.map(f=><div key={f.id} className="feedback-item">
        <div><b>{f.name}</b> <span className="caption">{date(f.created_at)} &middot; {f.status}
          {f.analysis_id && ' / Analysis #'+f.analysis_id}</span><p>{f.message}</p></div>
        <Button className="small" disabled={busy}
          aria-label={(f.status==='open'?'Mark reviewed':'Reopen')+' feedback #'+f.id+' from '+f.name}
          onClick={()=>update('/admin/feedback/'+f.id,{status:f.status==='open'?'reviewed':'open'})}>
          {f.status==='open'?'Mark reviewed':'Reopen'}
        </Button>
      </div>):<div className="empty"><MessageSquare/><p>No feedback submitted yet.</p></div>}
    </section>
  </>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>);
