
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CLS={bursa:{label:'Bursa Malaysia',short:'Bursa',cur:'MYR',v:'--c-bursa'},us:{label:'US stocks & ETFs',short:'US',cur:'USD',v:'--c-us'},crypto:{label:'Crypto',short:'Crypto',cur:'USD',v:'--c-crypto'},asnb:{label:'ASNB & unit trusts',short:'ASNB',cur:'MYR',v:'--c-asnb'},gold:{label:'Gold',short:'Gold',cur:'MYR',v:'--c-gold'},reit:{label:'REITs',short:'REIT',cur:'MYR',v:'--c-reit'}};
const TABS=[['overview','Overview'],['holdings','Holdings'],['daily','Daily log'],['stocks','Stocks'],['crypto','Crypto'],['asnb','ASNB'],['gold','Gold'],['reit','REITs'],['dividends','Dividends'],['ledger','Ledger']];
const DEF=()=>({fx:4.2,fxSet:false,cur:'MYR',targets:{bursa:30,us:30,crypto:10,asnb:15,gold:10,reit:5},goal:0,ret:6});
const S={assets:{},tx:{},settings:DEF(),daily:{snaps:{},notes:{}},meta:{updatedAt:0}};
const UI={tab:'overview',loaded:{},fresh:{},sort:{key:'value',dir:-1},timeout:false,mode:'connecting'};
const ymd=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:NaN};
const fx=()=>S.settings.fx>0?S.settings.fx:1;
const nf=(n,d=2)=>isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
const qf=q=>isFinite(q)?q.toLocaleString('en-US',{maximumFractionDigits:8}):'–';
const toCur=(myr,c)=>c==='USD'?myr/fx():myr;
const sym=c=>c==='USD'?'$':'RM ';
const money=(myr,c=S.settings.cur,d=2)=>{const v=toCur(myr,c);return(v<0?'−':'')+sym(c)+nf(Math.abs(v),d)};
const nat=(v,c,d=2)=>(v<0?'−':'')+sym(c)+nf(Math.abs(v),d);
const other=c=>c==='MYR'?'USD':'MYR';
const dual=myr=>`${money(myr)}<span class="s">${money(myr,other(S.settings.cur))}</span>`;
const sgnO=myr=>{const c=other(S.settings.cur);return(myr>0?'+':myr<0?'−':'')+sym(c)+nf(Math.abs(toCur(myr,c)),2)};
const sgn=(myr,d=2)=>(myr>0?'+':myr<0?'−':'')+sym(S.settings.cur)+nf(Math.abs(toCur(myr,S.settings.cur)),d);
const pct=(x,d=2)=>isFinite(x)?(x>0?'+':x<0?'−':'')+nf(Math.abs(x)*100,d)+'%':'–';
const cc=x=>x>0.0000001?'gain':x<-0.0000001?'loss':'';
const arr=x=>x>0.0000001?'▲':x<-0.0000001?'▼':'●';
const compact=v=>{const a=Math.abs(v);return(v<0?'−':'')+(a>=1e6?(a/1e6).toFixed(a>=1e7?0:1)+'M':a>=1e3?(a/1e3).toFixed(a>=1e4?0:1)+'k':a.toFixed(0))};
const slug=s=>String(s).trim().toLowerCase().replace(/[^a-z0-9_.~:@+-]+/g,'_').slice(0,60);
const aid=(c,s)=>c+'-'+slug(s);
const uid=()=>'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dfmt=d=>{try{return new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}catch(e){return d}};
const mfmt=k=>{const[y,m]=k.split('-');return['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m-1]+' '+y.slice(2)};
const ageDays=a=>a.priceAt?Math.floor((Date.now()-a.priceAt)/864e5):null;

/* ---------- settings kept on this device only (never written to Drive) ---------- */
const CFGK='ledger-cfg',LSK='ledger-v3',DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file',DRIVE='https://www.googleapis.com/drive/v3',UPLOAD='https://www.googleapis.com/upload/drive/v3',FILE_NAME='portfolio.json';
const cfg={clientId:'',finnhubKey:'',driveOn:false,driveFileId:'',remoteModified:'',syncedAt:0};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(CFGK)||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem(CFGK,JSON.stringify(cfg))}catch(e){}};

/* ---------- portfolio data: saved on this device, mirrored to Google Drive ---------- */
let saveT=null,saving=false,pendingSave=false;
const blob=()=>({app:'ledger',version:3,meta:S.meta,assets:S.assets,tx:S.tx,settings:S.settings,daily:S.daily});
function normAsset(a){if(!CLS[a.class]){const k=String(a.kind||'').toLowerCase();a.class=k==='gold'?'gold':k==='reit'?'reit':'asnb'}delete a.kind;return a}
function normTargets(t){t={...(t||{})};if('other'in t){if(!('asnb'in t)){const o=+t.other||0;t.asnb=Math.round(o*.6);t.gold=Math.round(o*.2);t.reit=o-t.asnb-t.gold}delete t.other}return{...DEF().targets,...t}}
function applyBlob(o){const st=o.settings||{};S.assets=o.assets&&!Array.isArray(o.assets)?o.assets:{};S.tx=o.tx&&!Array.isArray(o.tx)?o.tx:{};S.settings={...DEF(),...st,targets:normTargets(st.targets)};Object.values(S.assets).forEach(normAsset);S.daily={snaps:(o.daily||{}).snaps||{},notes:(o.daily||{}).notes||{}};S.meta={updatedAt:(o.meta&&o.meta.updatedAt)||0}}
function persist(){scheduleSave()}
function persistMeta(){scheduleSave()}
function putAsset(a){S.assets[a.id]=a;persist();scheduleSnap();render()}
function putTx(t){S.tx[t.id]=t;persist();scheduleSnap();render()}
function delTx(id){delete S.tx[id];persist();scheduleSnap();render()}
function delAsset(id){Object.values(S.tx).filter(t=>t.assetId===id).forEach(t=>delete S.tx[t.id]);delete S.assets[id];persist();scheduleSnap();render()}
function putSettings(){persistMeta();render()}
let snapT=null;
function scheduleSnap(){clearTimeout(snapT);snapT=setTimeout(()=>{const T=compute().tot;if(T.valueMYR>0){const old=S.daily.snaps[ymd()];if(!(old&&old.manual)){S.daily.snaps[ymd()]={v:Math.round(T.valueMYR*100)/100,c:Math.round(T.costMYR*100)/100,fx:S.settings.fx};persistMeta()}render()}},1200)}
function scheduleSave(){S.meta.updatedAt=Date.now();UI.dirty=true;setSync();clearTimeout(saveT);saveT=setTimeout(doSave,700)}
async function doSave(){
  if(saving){pendingSave=true;return}
  saving=true;
  try{localStorage.setItem(LSK,JSON.stringify(blob()));UI.localErr=false}catch(e){UI.localErr=true}
  if(cfg.driveOn){
    if(!tokenValid())UI.needAuth=true;
    else{try{await saveToDrive();UI.driveErr=null;UI.needAuth=false}catch(e){if(e.code==='auth')UI.needAuth=true;else UI.driveErr=e.message||'Drive error'}}}
  UI.dirty=false;saving=false;setSync();
  if(pendingSave){pendingSave=false;doSave()}}
function setSync(){
  const el=$('#sync');let c='busy',t='Saving…';
  if(!UI.ready)t='Loading…';
  else if(UI.localErr){c='err';t='Could not save on this device'}
  else if(UI.dirty||saving)t='Saving…';
  else if(cfg.driveOn&&UI.driveErr){c='err';t='Drive problem: '+UI.driveErr.slice(0,60)}
  else if(cfg.driveOn&&UI.needAuth){t='Saved here · Drive paused'}
  else if(cfg.driveOn){c='ok';t='Saved to Google Drive'}
  else{c='';t='Saved on this device'}
  el.className='sync '+c;el.lastElementChild.textContent=t;
  const b=$('#driveBtn');if(b)b.textContent=!cfg.driveOn?'Connect Drive':tokenValid()?'Drive ✓':'Reconnect Drive'}

/* ---------- Google sign-in (Google Identity Services) ---------- */
let token=null,tokenExp=0,tokenClient=null,tokenCid='',pend=null;
const tokenValid=()=>!!token&&Date.now()<tokenExp-30000;
const gisReady=()=>!!(window.google&&google.accounts&&google.accounts.oauth2);
const mkErr=(m,code)=>Object.assign(new Error(m),{code});
function requestToken(prompt){
  return new Promise((ok,no)=>{
    if(!cfg.clientId){no(mkErr('Add your Google OAuth Client ID first.','config'));return}
    if(!gisReady()){no(mkErr('Google sign-in did not load. Check your connection and reload the page.','gis'));return}
    if(!tokenClient||tokenCid!==cfg.clientId){tokenCid=cfg.clientId;
      tokenClient=google.accounts.oauth2.initTokenClient({client_id:cfg.clientId,scope:DRIVE_SCOPE,
        callback:r=>{const p=pend;pend=null;if(!p)return;if(r&&r.access_token){token=r.access_token;tokenExp=Date.now()+(+r.expires_in||3600)*1000;p.ok(token)}else p.no(mkErr((r&&(r.error_description||r.error))||'Sign-in failed','auth'))},
        error_callback:e=>{const p=pend;pend=null;if(p)p.no(mkErr(e&&e.type==='popup_closed'?'The sign-in window was closed.':e&&e.type==='popup_failed_to_open'?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':'Sign-in failed','auth'))}})}
    pend={ok,no};tokenClient.requestAccessToken({prompt})})}

/* ---------- Drive REST ---------- */
async function dapi(url,opts){
  if(!tokenValid())throw mkErr('Drive needs you to sign in again.','auth');
  const r=await fetch(url,{...opts,headers:{...((opts||{}).headers||{}),Authorization:'Bearer '+token}});
  if(r.status===401){token=null;throw mkErr('Drive needs you to sign in again.','auth')}
  if(r.status===403){let m='';try{m=(await r.json()).error.message}catch(e){}throw mkErr('Drive refused the request'+(m?' ('+m+')':'')+'. Check that the Google Drive API is enabled for your project.','drive')}
  if(!r.ok)throw mkErr('Drive error '+r.status,'drive');
  return r}
async function driveFind(){
  if(cfg.driveFileId){try{const f=await(await dapi(`${DRIVE}/files/${encodeURIComponent(cfg.driveFileId)}?fields=id,name,modifiedTime,trashed`)).json();if(!f.trashed)return f}catch(e){if(e.code==='auth')throw e}}
  const q=encodeURIComponent("name='"+FILE_NAME+"' and trashed=false");
  const j=await(await dapi(`${DRIVE}/files?q=${q}&spaces=drive&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)`)).json();
  return(j.files&&j.files[0])||null}
const driveRead=async id=>(await dapi(`${DRIVE}/files/${encodeURIComponent(id)}?alt=media`)).json();
async function driveCreate(body){
  const b='ledger'+Date.now().toString(36),meta=JSON.stringify({name:FILE_NAME,mimeType:'application/json'});
  const payload=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  return(await dapi(`${UPLOAD}/files?uploadType=multipart&fields=id,modifiedTime`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:payload})).json()}
async function driveUpdate(id,body){return(await dapi(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id,modifiedTime`,{method:'PATCH',headers:{'Content-Type':'application/json'},body})).json()}
const hasReal=()=>Object.values(S.assets).some(a=>!a.demo);
function takeRemote(remote,f){applyBlob(remote);cfg.remoteModified=f.modifiedTime;cfg.syncedAt=S.meta.updatedAt;cfg.driveFileId=f.id;saveCfg();try{localStorage.setItem(LSK,JSON.stringify(blob()))}catch(e){}UI.dirty=false;setSync();render()}
async function pushDrive(id){const j=await driveUpdate(id,JSON.stringify(blob()));cfg.driveFileId=id;cfg.remoteModified=j.modifiedTime;cfg.syncedAt=S.meta.updatedAt;saveCfg()}
async function syncFromDrive(){
  const f=await driveFind();
  if(!f){const j=await driveCreate(JSON.stringify(blob()));cfg.driveFileId=j.id;cfg.remoteModified=j.modifiedTime;cfg.syncedAt=S.meta.updatedAt;saveCfg();return'created'}
  cfg.driveFileId=f.id;
  const dirty=S.meta.updatedAt>(cfg.syncedAt||0);
  if(cfg.remoteModified&&f.modifiedTime===cfg.remoteModified){if(dirty){await pushDrive(f.id);return'pushed'}return'same'}
  const remote=await driveRead(f.id);
  if(!hasReal()||(cfg.remoteModified&&!dirty)){takeRemote(remote,f);return'loaded'}
  askConflict(remote,f);return'conflict'}
async function saveToDrive(){
  const f=await driveFind();
  if(!f){await syncFromDrive();return}
  if(cfg.remoteModified&&f.modifiedTime!==cfg.remoteModified){askConflict(await driveRead(f.id),f);return}
  await pushDrive(f.id)}
function mergeIn(remote){
  const rm=(remote.meta&&remote.meta.updatedAt)||0,localNewer=(S.meta.updatedAt||0)>=rm;
  const ra=Object.fromEntries(Object.entries(remote.assets||{}).map(([k,v])=>[k,normAsset({...v})])),rt=remote.tx||{},rd=remote.daily||{},rs=remote.settings||{};
  const assets={...ra};
  Object.entries(S.assets).forEach(([id,a])=>{const r=ra[id];if(!r){assets[id]=a;return}
    const m=localNewer?{...r,...a}:{...a,...r},pa=(a.priceAt||0)>=(r.priceAt||0)?a:r;
    m.price=pa.price;m.prevPrice=pa.prevPrice;m.priceAt=pa.priceAt;assets[id]=m});
  const tx={...rt};Object.entries(S.tx).forEach(([id,t])=>{if(!tx[id])tx[id]=t});
  const snaps={...(rd.snaps||{})};Object.entries(S.daily.snaps).forEach(([d,sn])=>{const r=snaps[d];if(!r||sn.manual||(!r.manual&&localNewer))snaps[d]=sn});
  const notes={...(rd.notes||{}),...S.daily.notes};
  const st=localNewer?{...rs,...S.settings,targets:{...(rs.targets||{}),...S.settings.targets}}:{...S.settings,...rs,targets:{...S.settings.targets,...(rs.targets||{})}};
  S.assets=assets;S.tx=tx;S.daily={snaps,notes};S.settings={...DEF(),...st,targets:normTargets(st.targets)}}
function askConflict(remote,f){
  const rt=(remote.meta&&remote.meta.updatedAt)||0,lt=S.meta.updatedAt||0,fmt=t=>t?new Date(t).toLocaleString():'an unknown time';
  openSheet('Drive and this device differ',`<p>Your Drive file <b>${FILE_NAME}</b> was last changed ${fmt(rt)}. This device has changes from ${fmt(lt)}. <b>Merge</b> keeps everything from both (a transaction you deleted on one side may come back). Or pick one side and the other is replaced.</p><div class="row"><button class="btn" id="cf-m">Merge both (recommended)</button><button class="btn alt" id="cf-d">Use the Drive version</button><button class="btn alt" id="cf-l">Keep this device’s version</button></div>`);
  const fresh=async()=>{try{const g=await driveFind();return g?{f:g,remote:await driveRead(g.id)}:{f,remote}}catch(e){return{f,remote}}};
  $('#cf-m').onclick=async()=>{const x=await fresh();mergeIn(x.remote);cfg.remoteModified=x.f.modifiedTime;cfg.driveFileId=x.f.id;saveCfg();closeSheet();persist();toast('Merged both versions')};
  $('#cf-d').onclick=async()=>{const x=await fresh();takeRemote(x.remote,x.f);closeSheet();toast('Loaded from Drive')};
  $('#cf-l').onclick=async()=>{closeSheet();try{const x=await fresh();await pushDrive(x.f.id);UI.driveErr=null;setSync();toast('Drive updated from this device')}catch(e){toast(e.message,true)}}}
function openConnections(){
  const on=cfg.driveOn,valid=tokenValid();
  openSheet('Connections',`
  <div class="sec-h">Google Drive</div>
  <p class="sub">Saves <b>${FILE_NAME}</b> to your Drive with the narrow <code>drive.file</code> permission, which can only reach files this app created. You need your own OAuth Client ID (the README explains how, about 5 minutes).</p>
  ${field('cn-cid','Google OAuth Client ID',`<input id="cn-cid" value="${esc(cfg.clientId)}" placeholder="1234567890-abc.apps.googleusercontent.com" autocomplete="off" spellcheck="false">`)}
  <div class="hint">Its authorised JavaScript origin must be exactly: <b>${esc(location.origin)}</b></div>
  <div class="row">${!on?'<button class="btn" id="cn-conn">Connect Google Drive</button>':valid?'<button class="btn" id="cn-sync">Sync now</button>':'<button class="btn" id="cn-conn">Reconnect</button>'}${on?'<button class="btn alt" id="cn-disc">Disconnect</button>':''}</div>
  <div class="sep"></div>
  <div class="sec-h">Finnhub (US stock and ETF prices)</div>
  <p class="sub">Get a free API key at finnhub.io. It is stored in this browser only and is never written to ${FILE_NAME}.</p>
  ${field('cn-fh','Finnhub API key',`<input id="cn-fh" type="password" value="${esc(cfg.finnhubKey)}" autocomplete="off" spellcheck="false">`)}
  <div class="row"><button class="btn alt" id="cn-save">Save keys</button><button class="btn alt" id="cn-test">Test Finnhub key</button></div>
  <div class="err" id="cn-err" role="alert"></div>`);
  const keep=()=>{cfg.clientId=$('#cn-cid').value.trim();cfg.finnhubKey=$('#cn-fh').value.trim();saveCfg()};
  const err=m=>{const e=$('#cn-err');if(e)e.textContent=m};
  $('#cn-save').onclick=()=>{keep();toast('Saved on this device')};
  $('#cn-test').onclick=async()=>{keep();if(!cfg.finnhubKey)return err('Paste your Finnhub key first.');err('Testing…');try{const q=await finnhubQuote('AAPL');err(q?'Key works. AAPL last price '+q.p+'.':'The key was accepted but returned no price.')}catch(e){err(e.message==='key'?'Finnhub rejected this key.':e.message==='limit'?'Rate limit reached. Try again in a minute.':'Could not reach Finnhub.')}};
  const c=$('#cn-conn');if(c)c.onclick=async()=>{keep();err('');try{await requestToken('');cfg.driveOn=true;saveCfg();UI.needAuth=false;const r=await syncFromDrive();setSync();if(r!=='conflict'){closeSheet();toast(r==='created'?'Connected. Created '+FILE_NAME+' in your Drive.':r==='loaded'?'Connected. Loaded your portfolio from Drive.':'Connected to Google Drive.');scheduleSnap()}}catch(e){err(e.message)}};
  const sy=$('#cn-sync');if(sy)sy.onclick=async()=>{keep();err('Syncing…');try{const r=await syncFromDrive();setSync();if(r!=='conflict'){closeSheet();toast(r==='loaded'?'Loaded the newer version from Drive':'Drive is up to date')}}catch(e){err(e.message)}};
  const dc=$('#cn-disc');if(dc)dc.onclick=()=>{try{if(token&&gisReady())google.accounts.oauth2.revoke(token,()=>{})}catch(e){}token=null;cfg.driveOn=false;saveCfg();UI.needAuth=false;setSync();closeSheet();toast('Disconnected. Your Drive file was left in place.')}}

async function initStore(){
  let o=null;try{o=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}
  if(o)applyBlob(o);else UI.fresh=true;
  ['assets','tx','settings','daily'].forEach(k=>UI.loaded[k]=true);UI.ready=true;UI.needAuth=cfg.driveOn;
  if(UI.fresh&&!S.settings.seeded)loadSample(true);
  else if(!cfg.driveOn&&compute().tot.valueMYR>0&&!S.daily.snaps[ymd()])scheduleSnap();
  setSync();render()}

/* ---------- calculations ---------- */
function compute(){
  const fxN=fx(),by={};
  Object.values(S.assets).forEach(a=>by[a.id]={a,qty:0,cost:0,costMYR:0,realized:0,realizedMYR:0,div:0,divMYR:0,div12MYR:0,txs:[]});
  const txs=Object.values(S.tx).sort((x,y)=>String(x.date).localeCompare(String(y.date))||(x.ts||0)-(y.ts||0));
  const cut=ymd(new Date(Date.now()-365*864e5));
  for(const t of txs){const r=by[t.assetId];if(!r)continue;r.txs.push(t);const f=r.a.currency==='MYR'?1:(t.fx>0?t.fx:fxN);
    if(t.type==='buy'){const c=t.qty*t.price+(t.fee||0);r.qty+=t.qty;r.cost+=c;r.costMYR+=c*f}
    else if(t.type==='sell'&&r.qty>0){const q=Math.min(t.qty,r.qty),avg=r.cost/r.qty,avgM=r.costMYR/r.qty,pr=q*t.price-(t.fee||0);r.realized+=pr-avg*q;r.realizedMYR+=pr*f-avgM*q;r.cost-=avg*q;r.costMYR-=avgM*q;r.qty-=q;if(r.qty<1e-9){r.qty=0;r.cost=0;r.costMYR=0}}
    else if(t.type==='dividend'){r.div+=t.amount||0;r.divMYR+=(t.amount||0)*f;if(t.date>=cut)r.div12MYR+=(t.amount||0)*f}}
  const rows=Object.values(by),tot={valueMYR:0,costMYR:0,unrealMYR:0,realizedMYR:0,divMYR:0,div12MYR:0,dayMYR:0},cls={};
  Object.keys(CLS).forEach(k=>cls[k]={valueMYR:0,costMYR:0,unrealMYR:0,realizedMYR:0,divMYR:0,n:0});
  for(const r of rows){const a=r.a,f=a.currency==='MYR'?1:fxN;r.price=a.price||0;r.f=f;r.value=r.qty*r.price;r.valueMYR=r.value*f;r.unreal=r.value-r.cost;r.unrealMYR=r.valueMYR-r.costMYR;r.pct=r.costMYR>0?r.unrealMYR/r.costMYR:0;r.avg=r.qty?r.cost/r.qty:0;r.yoc=r.costMYR>0?r.div12MYR/r.costMYR:0;r.dayMYR=a.prevPrice>0?r.qty*(r.price-a.prevPrice)*f:0;
    tot.valueMYR+=r.valueMYR;tot.costMYR+=r.costMYR;tot.unrealMYR+=r.unrealMYR;tot.realizedMYR+=r.realizedMYR;tot.divMYR+=r.divMYR;tot.div12MYR+=r.div12MYR;tot.dayMYR+=r.dayMYR;
    const c=cls[a.class]||cls.asnb;c.valueMYR+=r.valueMYR;c.costMYR+=r.costMYR;c.unrealMYR+=r.unrealMYR;c.realizedMYR+=r.realizedMYR;c.divMYR+=r.divMYR;if(r.qty>0)c.n++}
  rows.forEach(r=>r.w=tot.valueMYR>0?r.valueMYR/tot.valueMYR:0);
  tot.ret=tot.unrealMYR+tot.realizedMYR+tot.divMYR;
  return{rows,tot,cls,txs}
}

/* ---------- ui plumbing ---------- */
let rq=0;function render(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;draw()})}
function toast(m,bad){const t=$('#toast');t.textContent=m;t.className=bad?'bad':'';t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,3200)}
function openSheet(title,html){$('#shT').textContent=title;$('#shB').innerHTML=html;$('#ov').hidden=false;$('.sheet').scrollTop=0}
function closeSheet(){$('#ov').hidden=true;$('#shB').innerHTML=''}
const sheetOpen=()=>!$('#ov').hidden;

function draw(){
  const done=['assets','tx','settings','daily'].every(k=>UI.loaded[k]);
  $$('#curSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===S.settings.cur));
  $('#fxBtn').textContent='USD/MYR '+nf(S.settings.fx,4)+(S.settings.fxSet?'':' (set rate)');
  $('#tabs').innerHTML=TABS.map(([k,l])=>`<button role="tab" data-act="tab" data-t="${k}" aria-selected="${UI.tab===k}">${l}</button>`).join('');
  const v=$('#view');
  if(!done){v.innerHTML=`<div class="card empty"><h2>Loading your portfolio…</h2><p>${UI.timeout?'This is taking longer than usual. Your saved data may not be reachable right now. Check your connection and keep this page open; it will fill in when it connects.':'Fetching your saved holdings.'}</p></div>`;return}
  const C=compute();
  const f={overview:vOverview,holdings:vHoldings,daily:vDaily,stocks:vStocks,crypto:vCrypto,asnb:vAsnb,gold:vGold,reit:vReit,dividends:vDividends,ledger:vLedger}[UI.tab]||vOverview;
  v.innerHTML=f(C);
}

/* ---------- shared bits ---------- */
function ageBadge(a){const d=ageDays(a);if(!(a.price>0))return'<span class="age none">no price</span>';if(d==null)return'<span class="age old">undated</span>';if(d<=0)return'<span class="age">today</span>';return`<span class="age${d>3?' old':''}">${d}d ago</span>`}
function kpi(l,v,s,c){return`<div class="kpi"><small>${l}</small><b class="${c||''}">${v}</b>${s?`<span class="s">${s}</span>`:''}</div>`}
function sortRows(rows){const{key,dir}=UI.sort;const g={value:r=>r.valueMYR,pl:r=>r.unrealMYR,pct:r=>r.pct,w:r=>r.w,name:r=>r.a.symbol.toLowerCase()};const f=g[key]||g.value;return rows.slice().sort((x,y)=>{const a=f(x),b=f(y);return(a>b?1:a<b?-1:0)*dir})}
function th(label,k,left){return`<th class="${left?'l':''}"><button data-act="sort" data-k="${k}" title="Sort">${label}${UI.sort.key===k?(UI.sort.dir<0?' ↓':' ↑'):''}</button></th>`}
function holdingsTable(rows,cls,showClass){
  const open=sortRows(rows.filter(r=>r.qty>0)),closed=rows.filter(r=>r.qty<=0&&(r.txs.length));
  if(!open.length&&!closed.length)return`<div class="empty small">Nothing here yet. Use <b>+ Add</b> to record your first ${cls?esc(CLS[cls].short)+' ':''}buy.</div>`;
  const T=open.reduce((s,r)=>({v:s.v+r.valueMYR,c:s.c+r.costMYR,u:s.u+r.unrealMYR,d:s.d+r.divMYR}),{v:0,c:0,u:0,d:0});
  const maxW=Math.max(...open.map(r=>r.w),.0001);
  let h='';
  if(open.length)h=`<div class="tw"><table><thead><tr>${th('Asset','name',1)}<th>Qty</th><th>Avg buy price</th><th>Price</th>${th('Value','value')}${th('Unrealised P/L','pl')}<th>Dividends</th>${th('Weight','w')}</tr></thead><tbody>${open.map(r=>{const a=r.a;return`<tr class="clk" data-act="asset" data-id="${esc(a.id)}"><td><span class="sym">${esc(a.symbol)}</span>${a.kind?` <span class="tag">${esc(a.kind)}</span>`:''}${showClass?` <span class="tag">${esc(CLS[a.class].short)}</span>`:''}<div class="nm">${esc(a.name||'')}</div></td><td>${qf(r.qty)}</td><td>${nat(r.avg,a.currency,a.currency==='MYR'?3:2)}</td><td>${nat(r.price,a.currency,a.currency==='MYR'?3:2)}${ageBadge(a)}<button class="iconb" data-act="price" data-id="${esc(a.id)}" aria-label="Set price for ${esc(a.symbol)}" title="Set price">✎</button></td><td>${dual(r.valueMYR)}</td><td class="${cc(r.unrealMYR)}">${arr(r.unrealMYR)} ${sgn(r.unrealMYR)}<span class="s">${pct(r.pct)} · ${sgnO(r.unrealMYR)}</span></td><td>${r.divMYR?money(r.divMYR):'<span class="faint">–</span>'}</td><td>${nf(r.w*100,1)}%<span class="bar" style="width:${Math.max(3,r.w/maxW*46)}px"></span></td></tr>`}).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td></td><td></td><td>${dual(T.v)}</td><td class="${cc(T.u)}">${arr(T.u)} ${sgn(T.u)}<span class="s">${pct(T.c>0?T.u/T.c:0)} · ${sgnO(T.u)}</span></td><td>${money(T.d)}</td><td></td></tr></tfoot></table></div>`;
  if(closed.length)h+=`<p class="sub" style="margin:14px 0 6px">Closed positions</p><div class="tw"><table><tbody>${closed.map(r=>`<tr class="clk" data-act="asset" data-id="${esc(r.a.id)}"><td><span class="sym">${esc(r.a.symbol)}</span> <span class="nm">${esc(r.a.name||'')}</span></td><td>Realised <span class="${cc(r.realizedMYR)}">${sgn(r.realizedMYR)}</span></td><td>Dividends ${money(r.divMYR)}</td></tr>`).join('')}</tbody></table></div>`;
  return h}
function sectionCard(title,cls,C,extra){
  const rows=C.rows.filter(r=>r.a.class===cls),c=C.cls[cls];
  return`<section class="card" style="margin-bottom:14px"><div class="row" style="margin-bottom:8px"><div><h2><span class="dot" style="background:var(${CLS[cls].v})"></span>${title}</h2><p class="sub" style="margin:0">${c.n} holding${c.n===1?'':'s'} · ${money(c.valueMYR)} · <span class="${cc(c.unrealMYR)}">${sgn(c.unrealMYR)}</span> unrealised</p></div><span class="sp"></span><button class="btn alt" data-act="add" data-cls="${cls}">+ Add ${esc(CLS[cls].short)} holding</button></div>${extra||''}${holdingsTable(rows,cls)}</section>`}
function priceTools(){return`<div class="row" style="margin-bottom:10px"><button class="btn alt" data-act="refresh">↻ Refresh prices</button><button class="btn alt" data-act="paste">Paste prices</button><span class="faint" style="font-size:12px">Refresh fetches US stocks and ETFs from Finnhub (needs your free key), crypto from CoinGecko and the USD/MYR rate. Bursa, ASNB, gold and REITs are manual: ✎ or paste.</span></div>`}

/* ---------- charts ---------- */
const CH={};
function lineChart(id,pts){
  if(pts.length<2)return`<div class="empty small">The value history starts building once you have snapshots from two different days. Every price update or transaction saves today’s snapshot automatically.</div>`;
  const cur=S.settings.cur,W=560,H=300,L=44,R=62,T=16,B=30;
  const P=pts.map(p=>({d:p.d,v:toCur(p.v,cur),c:toCur(p.c,cur)}));
  const xs=P.map(p=>new Date(p.d+'T00:00:00').getTime()),x0=xs[0],x1=xs[xs.length-1];
  const all=P.flatMap(p=>[p.v,p.c]);let lo=Math.min(...all),hi=Math.max(...all);const pad=(hi-lo)*.14||hi*.1||1;lo=Math.max(0,lo-pad);hi+=pad;
  const X=t=>L+(x1===x0?0:(t-x0)/(x1-x0))*(W-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
  const path=k=>P.map((p,i)=>(i?'L':'M')+X(xs[i]).toFixed(1)+' '+Y(p[k]).toFixed(1)).join('');
  let g='';for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,y=Y(v);g+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L-8}" y="${y+4}" text-anchor="end" font-size="13" fill="var(--ink3)">${compact(v)}</text>`}
  const last=P[P.length-1];let yv=Y(last.v),yc=Y(last.c);if(Math.abs(yv-yc)<14){if(yv<=yc){yv-=7;yc+=7}else{yv+=7;yc-=7}}
  CH[id]={P,xs,X,Y,W,H,L,R,T,B,cur};
  return`<svg class="lc" data-chart="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Portfolio value compared with amount invested over time">${g}<text x="${L}" y="${H-8}" font-size="13" fill="var(--ink3)">${dfmt(P[0].d)}</text><text x="${W-R}" y="${H-8}" text-anchor="end" font-size="13" fill="var(--ink3)">${dfmt(last.d)}</text><path d="${path('c')}" fill="none" stroke="var(--ink3)" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/><path d="${path('v')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(xs[xs.length-1])}" cy="${Y(last.v)}" r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/><text x="${W-R+8}" y="${yv+4}" font-size="14" font-weight="600" fill="var(--ink)">Value</text><text x="${W-R+8}" y="${yc+4}" font-size="14" fill="var(--ink2)">Invested</text><g class="xh" hidden><line y1="${T}" y2="${H-B}" stroke="var(--ink3)"/><circle r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/></g></svg>`}
function donut(segs,centerTop,centerBot){
  const tot=segs.reduce((s,x)=>s+x.val,0);if(tot<=0)return'';
  const r=58,Cc=2*Math.PI*r;let off=0;
  const arcs=segs.filter(s=>s.val>0).map(s=>{const len=s.val/tot*Cc,gap=segs.filter(x=>x.val>0).length>1?2.5:0;const el=`<circle cx="90" cy="90" r="${r}" fill="none" stroke="var(${s.v})" stroke-width="24" stroke-dasharray="${Math.max(len-gap,.1)} ${Cc-Math.max(len-gap,.1)}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)" data-tip="${esc(s.label)}\n${esc(s.tip)}"/>`;off+=len;return el}).join('');
  return`<svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Allocation by asset class">${arcs}<text x="90" y="86" text-anchor="middle" font-size="12" fill="var(--ink2)">${esc(centerTop)}</text><text x="90" y="106" text-anchor="middle" font-size="16" font-weight="600" fill="var(--ink)">${esc(centerBot)}</text></svg>`}
function monthBars(map){
  const keys=[],n=new Date();for(let i=11;i>=0;i--){const d=new Date(n.getFullYear(),n.getMonth()-i,1);keys.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'))}
  const vals=keys.map(k=>toCur(map[k]||0,S.settings.cur)),mx=Math.max(...vals,1e-9);
  if(vals.every(v=>!v))return`<div class="empty small">No dividends recorded in the last 12 months.</div>`;
  const W=720,H=190,L=8,T=10,B=26,bw=(W-L*2)/12;
  return`<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dividends received per month">${keys.map((k,i)=>{const h=vals[i]/mx*(H-T-B),x=L+i*bw+5,w=bw-10,y=H-B-h;return`<g data-tip="${mfmt(k)}\n${sym(S.settings.cur)}${nf(vals[i])}"><rect x="${L+i*bw}" y="${T}" width="${bw}" height="${H-T-B}" fill="transparent"/>${vals[i]?`<path d="M${x} ${H-B}V${y+4}Q${x} ${y} ${x+4} ${y}H${x+w-4}Q${x+w} ${y} ${x+w} ${y+4}V${H-B}Z" fill="var(--accent)"/>`:`<rect x="${x}" y="${H-B-2}" width="${w}" height="2" rx="1" fill="var(--line)"/>`}<text x="${x+w/2}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--ink3)">${mfmt(k).split(' ')[0]}</text></g>`}).join('')}</svg>`}

/* ---------- views ---------- */
function vEmpty(){return`<div class="card empty"><h2>Let’s set up your portfolio</h2><p>Add a holding to begin, or load made-up sample data to see how every tab works. You can remove the sample data with one click.</p><div class="row" style="justify-content:center"><button class="btn" data-act="add">Add my first holding</button><button class="btn alt" data-act="sample">Load sample data</button><button class="btn alt" data-act="settings">Import a backup</button></div></div>`}
function hasSample(){return Object.values(S.assets).some(a=>a.demo)}
function alerts(C){
  const out=[];
  if(!S.settings.fxSet&&C.rows.some(r=>r.a.currency==='USD'))out.push('Set today’s USD/MYR rate. USD holdings are valued with a placeholder rate until you do. <button class="btn alt" data-act="settings" style="padding:3px 10px;margin-left:6px">Set rate</button>');
  const miss=C.rows.filter(r=>r.qty>0&&!(r.a.price>0));if(miss.length)out.push(`${miss.length} holding${miss.length>1?'s have':' has'} no price (${miss.slice(0,4).map(r=>esc(r.a.symbol)).join(', ')}). Totals leave ${miss.length>1?'them':'it'} out.`);
  const st=C.rows.filter(r=>r.qty>0&&r.a.price>0&&(ageDays(r.a)==null||ageDays(r.a)>3));if(st.length)out.push(`${st.length} price${st.length>1?'s are':' is'} more than 3 days old. Refresh before trusting today’s numbers.`);
  const big=C.rows.filter(r=>r.w>.25);big.forEach(r=>out.push(`${esc(r.a.symbol)} is ${nf(r.w*100,0)}% of your portfolio. One holding above 25% is a concentration risk.`));
  const tg=S.settings.targets,ts=Object.values(tg).reduce((a,b)=>a+(+b||0),0);
  if(C.tot.valueMYR>0&&Math.abs(ts-100)<.01)Object.keys(CLS).forEach(k=>{const d=C.cls[k].valueMYR/C.tot.valueMYR*100-tg[k];if(Math.abs(d)>=10)out.push(`${CLS[k].label} is ${nf(Math.abs(d),0)} points ${d>0?'above':'below'} your target.`)});
  return out}
function vOverview(C){
  if(!C.rows.length)return vEmpty();
  const T=C.tot,cur=S.settings.cur,o=other(cur),al=alerts(C);
  const pts=dailyRows(C).map(r=>({d:r.d,v:r.val,c:r.inv}));
  const segs=Object.keys(CLS).map(k=>({label:CLS[k].label,val:C.cls[k].valueMYR,v:CLS[k].v,tip:money(C.cls[k].valueMYR)+' · '+nf(T.valueMYR?C.cls[k].valueMYR/T.valueMYR*100:0,1)+'%'}));
  const tg=S.settings.targets,ts=Object.values(tg).reduce((a,b)=>a+(+b||0),0);
  const hs=C.rows.filter(r=>r.valueMYR>0).sort((a,b)=>b.valueMYR-a.valueMYR);
  const hsegs=hs.slice(0,7).map((r,i)=>({label:r.a.symbol+(r.a.name?' · '+r.a.name:''),val:r.valueMYR,v:'--s'+(i+1),tip:money(r.valueMYR)+' · '+nf(T.valueMYR?r.valueMYR/T.valueMYR*100:0,1)+'%'}));
  const restV=hs.slice(7).reduce((a,r)=>a+r.valueMYR,0);if(restV>0)hsegs.push({label:'Everything else',val:restV,v:'--ink3',tip:money(restV)+' · '+nf(T.valueMYR?restV/T.valueMYR*100:0,1)+'%'});
  const useH=UI.alloc==='holding',AS=useH?hsegs:segs;
  const drift=Object.keys(CLS).map(k=>{const act=T.valueMYR?C.cls[k].valueMYR/T.valueMYR*100:0,t=+tg[k]||0,need=(t-act)/100*T.valueMYR;return`<div class="tgt"><span><span class="dot" style="background:var(${CLS[k].v})"></span>${CLS[k].short}</span><div class="track"><i style="width:${Math.min(100,act)}%;background:var(${CLS[k].v});opacity:.85"></i><u style="left:${Math.min(100,t)}%" title="Target ${t}%"></u></div><span class="${Math.abs(need)<T.valueMYR*.01?'faint':''}">${nf(act,0)}% / ${t}%<br><small class="faint">${Math.abs(need)<T.valueMYR*.01?'on target':(need>0?'add ':'trim ')+money(Math.abs(need),cur,0)}</small></span></div>`}).join('');
  const mv=C.rows.filter(r=>r.qty>0&&r.costMYR>0).sort((a,b)=>b.pct-a.pct),best=mv.slice(0,3),worst=mv.slice(-3).reverse().filter(r=>!best.includes(r));
  const mrow=r=>`<tr class="clk" data-act="asset" data-id="${esc(r.a.id)}"><td><span class="sym">${esc(r.a.symbol)}</span></td><td class="${cc(r.unrealMYR)}">${arr(r.unrealMYR)} ${pct(r.pct)}</td><td class="${cc(r.unrealMYR)}">${sgn(r.unrealMYR,0)}</td></tr>`;
  // goal
  let goal='';const G=+S.settings.goal||0;
  if(G>0){const p=Math.min(1,T.valueMYR/G),cut=ymd(new Date(Date.now()-90*864e5));let net=0;C.txs.forEach(t=>{if(t.date>=cut&&(t.type==='buy'||t.type==='sell')){const a=S.assets[t.assetId];const f=a&&a.currency==='MYR'?1:(t.fx>0?t.fx:fx());net+=(t.type==='buy'?1:-1)*t.qty*t.price*f}});const mo=net/3,r=(+S.settings.ret||0)/100/12;let v=T.valueMYR,m=0;if(v<G&&(mo>0||r>0)){while(v<G&&m<600){v=v*(1+r)+Math.max(mo,0);m++}}
    goal=`<section class="card"><h2>Goal</h2><p class="sub">${money(G,cur,0)} target</p><div class="prog"><i style="width:${p*100}%"></i></div><p style="margin:10px 0 0;font-size:14px"><b>${nf(p*100,1)}%</b> there. ${T.valueMYR>=G?'Goal reached.':m>=600||(mo<=0&&r<=0)?'Add regular purchases to see a projection.':`At your recent pace (${money(Math.max(mo,0),cur,0)}/month invested) and ${S.settings.ret}% a year, about <b>${m<12?m+' months':nf(m/12,1)+' years'}</b>.`}</p></section>`}
  return`${hasSample()?`<div class="banner"><b>Sample data.</b> Every number here is made up so you can explore. <button class="btn alt" data-act="unsample">Remove sample data</button></div>`:''}
  <section class="card"><div class="hero"><div><div class="lbl">Total portfolio value</div><div class="big">${money(T.valueMYR)}</div><div class="sec">${money(T.valueMYR,o)} · at USD/MYR ${nf(S.settings.fx,4)}</div></div><div style="text-align:right"><span class="pill ${cc(T.ret)}">${arr(T.ret)} ${sgn(T.ret)} total return</span><div class="sec faint" style="font-size:13px;margin-top:6px">${T.dayMYR?`<span class="${cc(T.dayMYR)}">${sgn(T.dayMYR)}</span> since last price update`:'Price changes show after your next update'}</div></div></div>
  <div class="kpis">${kpi('Invested (cost)',money(T.costMYR),money(T.costMYR,o))}${kpi('Unrealised P/L',sgn(T.unrealMYR),pct(T.costMYR?T.unrealMYR/T.costMYR:0)+' on cost',cc(T.unrealMYR))}${kpi('Realised P/L',sgn(T.realizedMYR),'from sales',cc(T.realizedMYR))}${kpi('Dividends received',money(T.divMYR),money(T.div12MYR)+' in last 12 months')}</div></section>
  ${al.length?`<section class="alerts" style="margin-top:14px">${al.map(a=>`<div class="al"><b>!</b><span>${a}</span></div>`).join('')}</section>`:''}
  <div class="grid g2" style="margin-top:14px">
  <section class="card"><h2>Value vs invested</h2><p class="sub">In ${cur}. Invested is the net money you put in. The gap between the lines is your gain.</p>${lineChart('ov',pts)}</section>
  <section class="card"><h2>Allocation</h2><div class="row" style="margin-bottom:8px"><p class="sub" style="margin:0">${useH?'By holding':'By asset class, with your targets'}</p><span class="sp"></span><div class="seg"><button data-act="alloc" data-m="class" aria-pressed="${!useH}">Class</button><button data-act="alloc" data-m="holding" aria-pressed="${useH}">Holding</button></div></div><div class="donutw">${donut(AS,'Total',compact(toCur(T.valueMYR,cur)))}<div class="legend">${AS.map(s=>`<div><span class="dot" style="background:var(${s.v})"></span>${esc(s.label)}<span class="v">${nf(T.valueMYR?s.val/T.valueMYR*100:0,1)}%<br><small class="faint">${money(s.val,cur,0)}</small></span></div>`).join('')}</div></div><div class="sep"></div><div class="row"><b style="font-size:14px">Targets</b><span class="sp"></span><button class="iconb" data-act="settings">Edit</button></div>${Math.abs(ts-100)<.01?drift:`<p class="sub">Your targets add up to ${ts}%. Set them to 100% in Settings to see how far off you are.</p>`}</section>
  <section class="card"><h2>Best and worst</h2><p class="sub">Unrealised return on cost, including currency effects</p>${mv.length?`<div class="tw"><table><tbody>${best.map(mrow).join('')}${worst.length?`<tr><td colspan="3" class="faint" style="font-size:12px;padding-top:12px">Lagging</td></tr>${worst.map(mrow).join('')}`:''}</tbody></table></div>`:'<div class="empty small">Add holdings with prices to see your winners and laggards.</div>'}</section>
  ${goal||`<section class="card"><h2>Goal</h2><p class="sub">Set a target value and Ledger will estimate how long it takes.</p><button class="btn alt" data-act="settings">Set a goal</button></section>`}
  </div>`}

function dailyRows(C){
  const tx=C.txs,snaps=S.daily.snaps,notes=S.daily.notes;
  const dates=[...tx.map(t=>t.date),...Object.keys(snaps)].sort();
  if(!dates.length)return[];
  const flow={},div={},act={};
  tx.forEach(t=>{const a=S.assets[t.assetId],f=a&&a.currency==='MYR'?1:(t.fx>0?t.fx:fx()),k=t.date;(act[k]=act[k]||[]).push(t);
    if(t.type==='buy')flow[k]=(flow[k]||0)+(t.qty*t.price+(t.fee||0))*f;
    else if(t.type==='sell')flow[k]=(flow[k]||0)-(t.qty*t.price-(t.fee||0))*f;
    else if(t.type==='dividend')div[k]=(div[k]||0)+(t.amount||0)*f});
  const today=ymd(),d=new Date(dates[0]+'T12:00:00'),end=new Date(today+'T12:00:00'),live=C.tot.valueMYR,rows=[];
  let inv=0,val=null,guard=0;
  while(d<=end&&guard++<4000){const k=ymd(d),open=inv,fl=flow[k]||0,s=snaps[k],pv=val;let src;inv+=fl;
    if(k===today&&live>0&&!(s&&s.manual)){val=live;src='live'}
    else if(s){val=s.v;src=s.manual?'manual':'saved'}
    else{val=val==null?inv:val+fl;src='carried'}
    rows.push({d:k,open,flow:fl,inv,val,day:pv==null?0:val-pv-fl,total:val-inv,ret:inv>0?(val-inv)/inv:0,src,div:div[k]||0,acts:act[k]||[],note:notes[k]||''});
    d.setDate(d.getDate()+1)}
  return rows}
function vDaily(C){
  if(!C.rows.length)return vEmpty();
  const R=dailyRows(C),today=ymd(),quiet=r=>r.src==='carried'&&!r.flow&&!r.div&&!r.note&&!r.acts.length;
  const hidden=R.filter(r=>quiet(r)&&r.d!==today).length;
  const shown=R.filter(r=>UI.quiet||!quiet(r)||r.d===today).reverse().slice(0,300);
  const last=R[R.length-1]||{inv:0,val:0,total:0,ret:0,open:0,flow:0};
  const mo=today.slice(0,7),moIn=R.filter(r=>r.d.startsWith(mo)).reduce((a,r)=>a+r.flow,0);
  const c90=ymd(new Date(Date.now()-90*864e5)),avg=R.filter(r=>r.d>=c90).reduce((a,r)=>a+r.flow,0)/3;
  const pts=R.map(r=>({d:r.d,v:r.val,c:r.inv}));
  const srcTag=r=>r.src==='carried'?'<span class="age" title="No saved value for this day, so it carries the previous value forward plus that day’s money in or out">carried</span>':r.src==='live'?'<span class="age" title="Calculated from your latest prices">live</span>':r.src==='manual'?'<span class="age" title="You set this value yourself">manual</span>':'';
  const body=shown.map(r=>{const acts=r.acts.map(t=>{const a=S.assets[t.assetId];return`<span class="tag ${t.type}">${t.type}</span> ${esc(a?a.symbol:'?')}`}).join(' &nbsp;');
    return`<tr><td class="l">${dfmt(r.d)}${r.d===today?' <span class="age">today</span>':''}</td><td>${money(r.open)}</td><td class="${r.flow>0?'':r.flow<0?'loss':''}">${r.flow?(r.flow>0?'+':'−')+money(Math.abs(r.flow)).replace('−',''):'<span class="faint">–</span>'}</td><td><b>${money(r.inv)}</b></td><td>${money(r.val)} ${srcTag(r)}</td><td class="${cc(r.day)}">${r.day?arr(r.day)+' '+sgn(r.day):'<span class="faint">–</span>'}</td><td class="${cc(r.total)}">${sgn(r.total)}<span class="s">${pct(r.ret)}</span></td><td>${r.div?money(r.div):'<span class="faint">–</span>'}</td><td class="l" style="white-space:normal;min-width:140px">${acts||'<span class="faint">–</span>'}</td><td class="l note-c" style="white-space:normal;min-width:150px">${esc(r.note)} <button class="iconb" data-act="note" data-d="${r.d}" aria-label="Edit ${r.d}">✎</button></td></tr>`}).join('');
  return`${hasSample()?`<div class="banner"><b>Example lines.</b> These rows come from made-up sample transactions so you can see how the log works. <button class="btn alt" data-act="unsample">Remove example data</button></div>`:''}
  <section class="card"><div class="row"><div><h2>Daily log</h2><p class="sub" style="margin:0">Each day starts from the day before. Add that day’s transactions and the closing numbers update themselves.</p></div><span class="sp"></span><button class="btn" data-act="add">+ Add today’s transaction</button></div>
  <div class="kpis" style="margin:14px 0">${kpi('Net invested',money(last.inv),'money in minus money out')}${kpi('Value now',money(last.val),money(last.val,other(S.settings.cur)))}${kpi('Total P/L',sgn(last.total),pct(last.ret)+' on invested',cc(last.total))}${kpi('Invested this month',(moIn<0?'−':'')+money(Math.abs(moIn)).replace('−',''),'sum of this month’s buys and sales')}${kpi('Average per month',(avg<0?'−':'')+money(Math.abs(avg)).replace('−',''),'over the last 3 months')}</div>
  ${lineChart('dl',pts)}</section>
  <section class="card" style="margin-top:14px"><div class="row" style="margin-bottom:8px"><div><h2>Day by day</h2><p class="sub" style="margin:0">Opening + money in/out = closing invested. Value is your saved or live total; days without one carry the previous value forward.</p></div><span class="sp"></span>${hidden?`<button class="btn alt" data-act="quiet">${UI.quiet?'Hide':'Show'} quiet days (${hidden})</button>`:''}<button class="btn alt" data-act="snap">Save today’s value</button></div>
  <div class="tw"><table><thead><tr><th class="l">Date</th><th>Opening invested</th><th>In / out</th><th>Closing invested</th><th>Value</th><th>Day P/L</th><th>Total P/L</th><th>Dividends</th><th class="l">Activity</th><th class="l">Note</th></tr></thead><tbody>${body}</tbody></table></div></section>`}
function vHoldings(C){
  if(!C.rows.length)return vEmpty();
  const n=C.rows.filter(r=>r.qty>0).length;
  return`${priceTools()}<section class="card"><div class="row" style="margin-bottom:8px"><div><h2>All holdings</h2><p class="sub" style="margin:0">${n} position${n===1?'':'s'} · ${money(C.tot.valueMYR)} · <span class="${cc(C.tot.unrealMYR)}">${sgn(C.tot.unrealMYR)}</span> unrealised · ${sgnO(C.tot.unrealMYR)}</p></div><span class="sp"></span><button class="btn alt" data-act="add">+ Add</button></div>${holdingsTable(C.rows,null,true)}</section>`}
function vStocks(C){return`${priceTools()}${sectionCard('Bursa Malaysia','bursa',C)}${sectionCard('US stocks & ETFs','us',C)}`}
function vCrypto(C){return`${priceTools()}${sectionCard('Crypto','crypto',C)}`}
const UNIT_HINT={asnb:'Quantity is units and price is per unit (ASB is usually RM 1.00). Prices are manual.',gold:'Quantity is grams and price is per gram. Prices are manual.',reit:'Quantity is units and price is per unit. Prices are manual: ✎ or paste.'};
function vClass(cls,C){return`${priceTools()}${sectionCard(CLS[cls].label,cls,C,'<p class="faint" style="font-size:12px;margin:0 0 10px">'+UNIT_HINT[cls]+'</p>')}`}
const vAsnb=C=>vClass('asnb',C),vGold=C=>vClass('gold',C),vReit=C=>vClass('reit',C);
function vDividends(C){
  if(!C.rows.length)return vEmpty();
  const T=C.tot,byM={},pay=C.txs.filter(t=>t.type==='dividend').slice().reverse();
  pay.forEach(t=>{const a=S.assets[t.assetId],f=a&&a.currency==='MYR'?1:(t.fx>0?t.fx:fx());const k=t.date.slice(0,7);byM[k]=(byM[k]||0)+(t.amount||0)*f});
  const per=C.rows.filter(r=>r.divMYR>0).sort((a,b)=>b.div12MYR-a.div12MYR);
  const yoc=T.costMYR>0?T.div12MYR/T.costMYR:0;
  return`<section class="card"><h2>Dividend income</h2><p class="sub">Money your holdings paid you, shown in ${S.settings.cur}</p><div class="kpis">${kpi('Last 12 months',money(T.div12MYR),money(T.div12MYR,other(S.settings.cur)))}${kpi('Per month (avg)',money(T.div12MYR/12))}${kpi('Yield on cost',nf(yoc*100,2)+'%','12-month dividends ÷ cost')}${kpi('All time',money(T.divMYR))}</div><div style="margin-top:14px">${monthBars(byM)}</div></section>
  <section class="card" style="margin-top:14px"><h2>By holding</h2>${per.length?`<div class="tw"><table><thead><tr><th class="l">Asset</th><th>Last 12 months</th><th>All time</th><th>Yield on cost</th><th>Last payout</th></tr></thead><tbody>${per.map(r=>{const last=r.txs.filter(t=>t.type==='dividend').slice(-1)[0];return`<tr class="clk" data-act="asset" data-id="${esc(r.a.id)}"><td><span class="sym">${esc(r.a.symbol)}</span><div class="nm">${esc(r.a.name||'')}</div></td><td>${money(r.div12MYR)}</td><td>${money(r.divMYR)}</td><td>${r.qty>0?nf(r.yoc*100,2)+'%':'<span class="faint">closed</span>'}</td><td>${last?dfmt(last.date):'–'}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty small">No dividends yet. Choose <b>+ Add</b> then <b>Dividend</b> when one is paid.</div>'}</section>
  <div class="row" style="margin-top:14px"><button class="btn" data-act="add" data-type="dividend">+ Record dividend</button></div>`}

function vLedger(C){
  if(!C.rows.length)return vEmpty();
  const list=C.txs.slice().reverse();
  return`<section class="card"><div class="row" style="margin-bottom:10px"><div><h2>Ledger</h2><p class="sub" style="margin:0">Every buy, sell and dividend. The holdings tabs are calculated from this list.</p></div><span class="sp"></span><input id="lf" type="search" placeholder="Filter by symbol or note" aria-label="Filter ledger" style="border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:8px 11px;min-width:190px"></div><div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Type</th><th class="l">Asset</th><th>Qty</th><th>Price</th><th>Fee</th><th>Total</th><th class="l">Note</th><th></th></tr></thead><tbody id="lb">${list.map(t=>{const a=S.assets[t.assetId]||{symbol:'?',currency:'MYR'},cu=a.currency;const total=t.type==='dividend'?t.amount:t.qty*t.price;return`<tr data-q="${esc((a.symbol+' '+(a.name||'')+' '+(t.note||'')+' '+t.type).toLowerCase())}"><td class="l">${dfmt(t.date)}</td><td class="l"><span class="tag ${t.type}">${t.type}</span></td><td class="l"><span class="sym">${esc(a.symbol)}</span></td><td>${t.type==='dividend'?'':qf(t.qty)}</td><td>${t.type==='dividend'?'':nat(t.price,cu,cu==='MYR'?3:2)}</td><td>${t.fee?nat(t.fee,cu):''}</td><td>${nat(total,cu)}</td><td class="l note-c">${esc(t.note||'')}</td><td><button class="iconb" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit transaction">✎</button><button class="iconb" data-act="deltx" data-id="${esc(t.id)}" aria-label="Delete transaction">✕</button></td></tr>`}).join('')}</tbody></table></div></section>`}

/* ---------- transaction form ---------- */
const field=(id,label,inner,cls)=>`<div class="fld ${cls||''}" id="${id}-w"><label for="${id}">${label}</label>${inner}</div>`;
function openTx(init){
  init=init||{};const t=init.id?S.tx[init.id]:null;let type=t?t.type:(init.type||'buy');
  const assets=Object.values(S.assets).sort((a,b)=>a.symbol.localeCompare(b.symbol));
  const sel=t?t.assetId:(init.assetId||(init.cls||!assets.length?'__new':assets[0].id));
  const opts=Object.keys(CLS).map(k=>{const l=assets.filter(a=>a.class===k);return l.length?`<optgroup label="${esc(CLS[k].label)}">${l.map(a=>`<option value="${esc(a.id)}"${a.id===sel?' selected':''}>${esc(a.symbol)} · ${esc(a.name||'')}</option>`).join('')}</optgroup>`:''}).join('');
  const cls0=init.cls||'bursa';
  openSheet(t?'Edit transaction':'Add transaction',`
  <div class="seg full" id="f-type">${['buy','sell','dividend'].map(k=>`<button data-ty="${k}" aria-pressed="${k===type}">${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div>
  ${field('f-asset','Asset',`<select id="f-asset">${opts}<option value="__new"${sel==='__new'?' selected':''}>＋ New asset…</option></select>`)}
  <div id="f-newbox" hidden>
    <div class="f2">${field('f-class','Class',`<select id="f-class">${Object.keys(CLS).map(k=>`<option value="${k}"${k===cls0?' selected':''}>${esc(CLS[k].label)}</option>`).join('')}</select>`)}${field('f-cur','Currency',`<select id="f-cur"><option>MYR</option><option>USD</option></select>`)}</div>
    <div class="f2">${field('f-sym','Symbol',`<input id="f-sym" maxlength="20" placeholder="1155, AAPL, BTC, ASB…" autocomplete="off">`)}${field('f-name','Name',`<input id="f-name" maxlength="60" placeholder="Optional" autocomplete="off">`)}</div>
  </div>
  <div class="f2">${field('f-date','Date',`<input id="f-date" type="date" value="${esc(t?t.date:ymd())}" max="${ymd()}">`)}${field('f-fx','USD→MYR rate on that day',`<input id="f-fx" inputmode="decimal" value="${t&&t.fx?t.fx:S.settings.fx}">`)}</div>
  <div id="f-trade" class="f3">${field('f-qty','Quantity',`<input id="f-qty" inputmode="decimal" value="${t&&t.qty!=null?t.qty:''}" placeholder="0">`)}${field('f-price','Price per unit',`<input id="f-price" inputmode="decimal" value="${t&&t.price!=null?t.price:''}" placeholder="0.00">`)}${field('f-fee','Fees',`<input id="f-fee" inputmode="decimal" value="${t&&t.fee?t.fee:''}" placeholder="0.00">`)}</div>
  <div id="f-divbox" hidden>${field('f-amt','Dividend received (total, in the asset’s currency)',`<input id="f-amt" inputmode="decimal" value="${t&&t.amount!=null?t.amount:''}" placeholder="0.00">`)}</div>
  ${field('f-note','Note',`<input id="f-note" maxlength="200" value="${esc(t?t.note||'':'')}" placeholder="Optional">`)}
  <div class="hint" id="f-prev"></div><div class="err" id="f-err" role="alert"></div>
  <div class="row"><button class="btn" id="f-save">${t?'Save changes':'Save'}</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  const g=id=>$('#'+id);
  const curOf=()=>g('f-asset').value==='__new'?g('f-cur').value:((S.assets[g('f-asset').value]||{}).currency||'MYR');
  const upd=()=>{const nw=g('f-asset').value==='__new',c=curOf();g('f-newbox').hidden=!nw;g('f-fx-w').hidden=c!=='USD';g('f-trade').hidden=type==='dividend';g('f-divbox').hidden=type!=='dividend';
    $$('#f-type button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ty===type));
    let s='';if(type==='dividend'){const a=num(g('f-amt').value);if(a>0)s=`Total ${nat(a,c)}${c==='USD'?` ≈ ${money(a*(num(g('f-fx').value)||fx()),'MYR')}`:''}`}else{const q=num(g('f-qty').value),p=num(g('f-price').value),f=num(g('f-fee').value)||0;if(q>0&&p>=0){const tt=q*p+(type==='buy'?f:-f);s=`${type==='buy'?'Total cost':'Net proceeds'} ${nat(tt,c,c==='MYR'?2:2)}${c==='USD'?` ≈ ${money(tt*(num(g('f-fx').value)||fx()),'MYR')}`:''}`}}g('f-prev').textContent=s};
  $$('#f-type button').forEach(b=>b.onclick=()=>{type=b.dataset.ty;upd()});
  g('f-class').onchange=()=>{g('f-cur').value=CLS[g('f-class').value].cur;upd()};
  ['f-asset','f-cur','f-qty','f-price','f-fee','f-amt','f-fx'].forEach(i=>g(i).addEventListener('input',upd));g('f-asset').onchange=upd;
  g('f-cur').value=CLS[cls0].cur;upd();
  g('f-save').onclick=()=>{
    const err=m=>{g('f-err').textContent=m;return null};
    const date=g('f-date').value;if(!/^\d{4}-\d\d-\d\d$/.test(date))return err('Choose a date.');
    let a;const nw=g('f-asset').value==='__new';
    if(nw){const s=g('f-sym').value.trim().toUpperCase();if(!s)return err('Enter a symbol for the new asset.');const cl=g('f-class').value,id=aid(cl,s);a=S.assets[id]?{...S.assets[id]}:{id,symbol:s,name:g('f-name').value.trim(),class:cl,currency:g('f-cur').value};}
    else a={...S.assets[g('f-asset').value]};
    if(!a.id)return err('Choose an asset.');
    const o={id:t?t.id:uid(),assetId:a.id,type,date,note:g('f-note').value.trim(),ts:t?t.ts:Date.now()};
    if(a.currency==='USD'){const f=num(g('f-fx').value);if(!(f>0))return err('Enter the USD→MYR rate.');o.fx=f}
    if(type==='dividend'){const am=num(g('f-amt').value);if(!(am>0))return err('Enter the dividend amount.');o.amount=am}
    else{const q=num(g('f-qty').value),p=num(g('f-price').value),f=num(g('f-fee').value)||0;if(!(q>0))return err('Quantity must be more than zero.');if(!(p>=0))return err('Enter the price per unit.');if(f<0)return err('Fees cannot be negative.');o.qty=q;o.price=p;if(f)o.fee=f;
      if(type==='sell'){const held=(compute().rows.find(r=>r.a.id===a.id)||{qty:0}).qty+((t&&t.assetId===a.id&&t.type==='sell')?t.qty:0);if(q>held+1e-9)return err(`You only hold ${qf(held)} of ${a.symbol}.`)}
      if(!(a.price>0)){a.price=p;a.priceAt=new Date(date+'T12:00:00').getTime()}}
    if(!S.assets[a.id]||JSON.stringify(S.assets[a.id])!==JSON.stringify(a))putAsset(a);
    putTx(o);closeSheet();toast(t?'Transaction updated':'Transaction saved')};
}

/* ---------- asset detail, price, paste, notes ---------- */
function openAsset(id){
  const C=compute(),r=C.rows.find(x=>x.a.id===id);if(!r)return;const a=r.a,cu=a.currency;
  const list=r.txs.slice().reverse();
  openSheet(a.symbol+(a.name?' · '+a.name:''),`
  <div class="stat-grid">${kpi('Holding',qf(r.qty),CLS[a.class].short)}${kpi('Value',money(r.valueMYR),money(r.valueMYR,other(S.settings.cur)))}${kpi('Average cost',nat(r.avg,cu,cu==='MYR'?3:2),'cost '+money(r.costMYR))}${kpi('Latest price',nat(r.price,cu,cu==='MYR'?3:2),a.priceAt?'updated '+(ageDays(a)<=0?'today':ageDays(a)+' days ago'):'not dated')}${kpi('Unrealised',sgn(r.unrealMYR),pct(r.pct)+(cu==='MYR'?'':' incl. FX'),cc(r.unrealMYR))}${cu==='MYR'?'':kpi('Price-only P/L',nat(r.unreal,cu),'before currency moves',cc(r.unreal))}${kpi('Realised',sgn(r.realizedMYR),'from sales',cc(r.realizedMYR))}${kpi('Dividends',money(r.divMYR),r.qty>0?nf(r.yoc*100,2)+'% yield on cost (12m)':'')}</div>
  <div class="row" style="margin-bottom:14px"><button class="btn" data-act="add" data-asset="${esc(a.id)}" data-type="buy">Buy more</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="sell">Sell</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="dividend">Dividend</button><button class="btn alt" data-act="price" data-id="${esc(a.id)}">Set price</button></div>
  <div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Type</th><th>Qty</th><th>Price</th><th>Total</th><th></th></tr></thead><tbody>${list.map(t=>`<tr><td class="l">${dfmt(t.date)}</td><td class="l"><span class="tag ${t.type}">${t.type}</span></td><td>${t.type==='dividend'?'':qf(t.qty)}</td><td>${t.type==='dividend'?'':nat(t.price,cu,cu==='MYR'?3:2)}</td><td>${nat(t.type==='dividend'?t.amount:t.qty*t.price,cu)}</td><td><button class="iconb" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit">✎</button></td></tr>`).join('')||'<tr><td colspan="6" class="faint">No transactions.</td></tr>'}</tbody></table></div>
  <div class="sep"></div><button class="btn danger" id="a-del">Delete this asset and its history</button>`);
  let armed=false;$('#a-del').onclick=function(){if(!armed){armed=true;this.textContent='Click again to confirm. This cannot be undone.';setTimeout(()=>{armed=false;if(this.isConnected)this.textContent='Delete this asset and its history'},4000)}else{delAsset(a.id);closeSheet();toast('Asset deleted')}}}
function openPrice(id){
  const a=S.assets[id];if(!a)return;
  openSheet('Set price · '+a.symbol,`<p class="sub">Currently ${a.price>0?nat(a.price,a.currency,4):'not set'}${a.priceAt?' · updated '+dfmt(ymd(new Date(a.priceAt))):''}.</p>${field('p-v','Latest price per unit ('+a.currency+')',`<input id="p-v" inputmode="decimal" value="${a.price>0?a.price:''}" autofocus>`)}<div class="err" id="p-err"></div><div class="row"><button class="btn" id="p-save">Save price</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  const go=()=>{const v=num($('#p-v').value);if(!(v>=0)){$('#p-err').textContent='Enter a valid price.';return}setPrice(a.id,v);closeSheet();toast('Price saved')};
  $('#p-save').onclick=go;$('#p-v').onkeydown=e=>{if(e.key==='Enter')go()};setTimeout(()=>$('#p-v')&&$('#p-v').select(),30)}
function setPrice(id,v,prev){const a={...S.assets[id]};if(prev>0)a.prevPrice=prev;else if(a.price!==v&&a.price>0)a.prevPrice=a.price;a.price=v;a.priceAt=Date.now();putAsset(a)}
function openPaste(){
  openSheet('Paste prices',`<p class="sub">One per line: symbol, then price. Commas, spaces or = all work. Add a line like <b>USDMYR 4.23</b> to update the exchange rate too.</p><div class="fld"><textarea id="pp" rows="8" placeholder="1155 9.90&#10;AAPL 240.15&#10;BTC 95000&#10;USDMYR 4.23" style="font-family:ui-monospace,monospace"></textarea></div><div class="err" id="pp-e"></div><div class="row"><button class="btn" id="pp-go">Apply prices</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  $('#pp-go').onclick=()=>{const by={};Object.values(S.assets).forEach(a=>by[a.symbol.toUpperCase()]=a);let ok=0,miss=[],fxv=null;const set=[];
    $('#pp').value.split('\n').forEach(ln=>{const l=ln.trim();if(!l)return;const m=l.match(/^([A-Za-z0-9._:-]+)[\s,;=\t]+(?:RM|\$|USD|MYR)?\s*(\d[\d,]*\.?\d*)$/i);if(!m){miss.push(l);return}const k=m[1].toUpperCase(),v=num(m[2]);if(k==='USDMYR'||k==='FX'){fxv=v;return}const a=by[k];if(a&&v>=0)set.push([a.id,v]);else miss.push(m[1])});
    if(!set.length&&!fxv){$('#pp-e').textContent='Nothing matched. Check the symbols match your holdings.';return}
    set.forEach(([id,v])=>{setPrice(id,v);ok++});if(fxv>0){S.settings.fx=fxv;S.settings.fxSet=true;persistMeta('settings')}
    closeSheet();toast(`Updated ${ok} price${ok===1?'':'s'}${fxv?' and the exchange rate':''}${miss.length?` · not matched: ${miss.slice(0,4).join(', ')}`:''}`)}}
function openNote(d){
  const sn=S.daily.snaps[d],manual=sn&&sn.manual;
  openSheet(dfmt(d),`${field('nt-v','Closing value for this day (MYR)',`<input id="nt-v" inputmode="decimal" value="${manual?sn.v:''}" placeholder="Leave empty to calculate it">`)}<div class="hint">Optional. Use it to correct a day when you know the real total. Empty means Ledger carries forward or calculates it.</div><div class="fld"><label for="nt">Note</label><textarea id="nt" rows="4" maxlength="500" placeholder="Why did you buy or sell? Anything to remember…">${esc(S.daily.notes[d]||'')}</textarea></div><div class="row"><button class="btn" id="nt-s">Save</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  $('#nt-s').onclick=()=>{const v=$('#nt').value.trim(),mv=num($('#nt-v').value);if(v)S.daily.notes[d]=v;else delete S.daily.notes[d];
    if(mv>=0&&$('#nt-v').value.trim()!==''){const row=dailyRows(compute()).find(r=>r.d===d);S.daily.snaps[d]={v:mv,c:row?row.inv:0,manual:true,fx:S.settings.fx}}else if(manual)delete S.daily.snaps[d];
    persistMeta();closeSheet();render();toast('Saved')};setTimeout(()=>$('#nt')&&$('#nt').focus(),30)}


const CG={BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',BNB:'binancecoin',DOGE:'dogecoin',ADA:'cardano',USDT:'tether',USDC:'usd-coin',DOT:'polkadot',LTC:'litecoin',AVAX:'avalanche-2',TRX:'tron',LINK:'chainlink'};
async function finnhubQuote(sym){
  const r=await fetch('https://finnhub.io/api/v1/quote?symbol='+encodeURIComponent(sym)+'&token='+encodeURIComponent(cfg.finnhubKey));
  if(r.status===401||r.status===403)throw new Error('key');
  if(r.status===429)throw new Error('limit');
  if(!r.ok)throw new Error('http');
  const j=await r.json();return j&&j.c>0?{p:j.c,prev:j.pc>0?j.pc:0}:null}
let refreshing=false;
async function refreshPrices(){
  if(refreshing)return;
  const held=new Set(compute().rows.filter(r=>r.qty>0).map(r=>r.a.id));
  const list=Object.values(S.assets).filter(a=>held.has(a.id));
  if(!list.length){toast('Add a holding first');return}
  refreshing=true;toast('Refreshing prices…');
  const out={prices:{},failed:[],manual:list.filter(a=>a.class!=='us'&&a.class!=='crypto').map(a=>a.symbol)};
  const us=list.filter(a=>a.class==='us'),cr=list.filter(a=>a.class==='crypto');
  try{
    try{const j=await(await fetch('https://open.er-api.com/v6/latest/USD')).json();if(j&&j.rates&&j.rates.MYR>0)out.fx=j.rates.MYR}catch(e){}
    if(us.length){
      if(!cfg.finnhubKey)out.nokey=true;
      else for(let i=0;i<us.length&&!out.stop;i+=5){const res=await Promise.all(us.slice(i,i+5).map(a=>finnhubQuote(a.symbol.toUpperCase()).then(q=>({a,q}),e=>({a,e}))));
        for(const x of res){if(x.e){if(x.e.message==='key'){out.badkey=true;out.stop=true}else if(x.e.message==='limit'){out.limit=true;out.stop=true}else out.failed.push(x.a.symbol)}else if(x.q)out.prices[x.a.id]=x.q;else out.failed.push(x.a.symbol)}}}
    const cg=cr.filter(a=>CG[a.symbol.toUpperCase()]);cr.filter(a=>!CG[a.symbol.toUpperCase()]).forEach(a=>out.manual.push(a.symbol));
    if(cg.length){try{const ids=[...new Set(cg.map(a=>CG[a.symbol.toUpperCase()]))].join(',');const j=await(await fetch('https://api.coingecko.com/api/v3/simple/price?ids='+ids+'&vs_currencies=usd')).json();cg.forEach(a=>{const q=j[CG[a.symbol.toUpperCase()]];if(q&&q.usd>0)out.prices[a.id]={p:q.usd,prev:0};else out.failed.push(a.symbol)})}catch(e){cg.forEach(a=>out.failed.push(a.symbol))}}
    const f=out.fx>0?out.fx:fx();let n=0;
    if(out.fx>0){S.settings.fx=out.fx;S.settings.fxSet=true;persistMeta()}
    Object.entries(out.prices).forEach(([id,q])=>{const a=S.assets[id];if(!a||!(q.p>0))return;const k=(a.class==='crypto'&&a.currency==='MYR')?f:1;setPrice(id,q.p*k,q.prev>0?q.prev*k:0);n++});
    scheduleSnap();render();
    const parts=[`Updated ${n} price${n===1?'':'s'}${out.fx>0?' and USD/MYR':''}`];
    if(out.nokey)parts.push('add your Finnhub key in Connections for US prices');
    if(out.badkey)parts.push('Finnhub rejected your key');
    if(out.limit)parts.push('Finnhub rate limit reached, try again in a minute');
    if(out.failed.length)parts.push('no price for '+out.failed.slice(0,4).join(', '));
    if(out.manual.length)parts.push('set by hand: '+out.manual.slice(0,4).join(', '));
    toast(parts.join(' · '),n===0&&!(out.fx>0))
  }catch(e){console.error(e);toast('Could not refresh prices. Check your connection, or set them by hand with ✎.',true)}
  refreshing=false}
/* ---------- settings, backup ---------- */
function backupObj(){return{app:'ledger',version:1,exportedAt:new Date().toISOString(),settings:S.settings,daily:S.daily,assets:Object.values(S.assets),tx:Object.values(S.tx)}}
function saveFile(name,data,fallbackTitle){
  try{const type=/\.csv$/.test(name)?'text/csv':'application/json',url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('Downloading '+name);
    return}catch(e){}
  showCopy(name,data,fallbackTitle)}
function showCopy(name,data,title){
  openSheet(title,`<p class="sub">If the download did not start, copy this text into a file named <b>${esc(name)}</b>.</p><div class="fld"><textarea id="fb" rows="10" readonly></textarea></div><button class="btn" id="fb-c">Copy</button>`);$('#fb').value=data;$('#fb-c').onclick=async()=>{try{await navigator.clipboard.writeText(data);toast('Copied')}catch(e){$('#fb').select();toast('Press copy on your keyboard')}}}
const csvc=v=>{let s=String(v==null?'':v);if(/^[=+\-@]/.test(s))s="'"+s;return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function ledgerCsv(){const h=['Date','Type','Symbol','Name','Class','Currency','Quantity','Price','Fee','Dividend amount','USDMYR','Note'];const rows=compute().txs.map(t=>{const a=S.assets[t.assetId]||{};return[t.date,t.type,a.symbol,a.name,a.class,a.currency,t.qty,t.price,t.fee,t.amount,t.fx,t.note].map(csvc).join(',')});return[h.join(','),...rows].join('\n')}
function openSettings(){
  const s=S.settings,tg=s.targets;
  openSheet('Settings & backup',`
  <div class="row" style="margin-bottom:12px"><button class="btn alt" data-act="conn">Connections: Google Drive and Finnhub</button></div>
  ${field('s-fx','USD→MYR rate today',`<input id="s-fx" inputmode="decimal" value="${s.fx}">`)}<div class="hint">Used to value USD holdings and to show every total in both currencies. Update it when you refresh prices.</div>
  <div class="sec-h" style="margin:6px 0 8px">Target allocation (%)</div><div class="f2">${Object.keys(CLS).map(k=>field('s-t-'+k,esc(CLS[k].label),`<input id="s-t-${k}" inputmode="decimal" value="${+tg[k]||0}">`)).join('')}</div>
  <div class="f2">${field('s-goal','Goal portfolio value (MYR)',`<input id="s-goal" inputmode="decimal" value="${s.goal||''}" placeholder="e.g. 100000">`)}${field('s-ret','Assumed return a year (%)',`<input id="s-ret" inputmode="decimal" value="${s.ret}">`)}</div>
  <div class="err" id="s-err"></div><div class="row"><button class="btn" id="s-save">Save settings</button></div>
  <div class="sep"></div><div class="sec-h">Backup</div><p class="sub">Your data is saved on this device${cfg.driveOn?' and mirrored to Google Drive':''}. A downloaded backup is a cheap safety net. API keys are never included.</p>
  <div class="row"><button class="btn alt" id="b-json">Download full backup (.json)</button><button class="btn alt" id="b-csv">Download ledger (.csv)</button><button class="btn alt" id="b-txt">Show backup as text</button><label class="btn alt" style="cursor:pointer">Restore from backup<input id="b-imp" type="file" accept=".json,application/json" hidden></label></div>
  <div class="sep"></div><div class="sec-h">Clean up</div>
  <div class="row" style="margin-top:8px">${hasSample()?'<button class="btn alt" id="c-sample">Remove sample data</button>':''}<button class="btn danger" id="c-erase">Erase everything…</button></div>`);
  $('#s-save').onclick=()=>{const f=num($('#s-fx').value);if(!(f>0))return $('#s-err').textContent='Enter a valid exchange rate.';const t={};for(const k of Object.keys(CLS)){const v=num($('#s-t-'+k).value);if(!(v>=0&&v<=100))return $('#s-err').textContent='Targets must be between 0 and 100.';t[k]=v}
    const sum=Object.values(t).reduce((a,b)=>a+b,0);const gl=num($('#s-goal').value),rt=num($('#s-ret').value);
    S.settings={...S.settings,fx:f,fxSet:true,targets:t,goal:gl>0?gl:0,ret:rt>=0?rt:6};putSettings();scheduleSnap();closeSheet();toast(Math.abs(sum-100)<.01?'Settings saved':`Saved. Targets add up to ${sum}%, not 100%.`)};
  $('#b-json').onclick=()=>saveFile('ledger-backup-'+ymd()+'.json',JSON.stringify(backupObj(),null,1),'Backup');
  $('#b-txt').onclick=()=>showCopy('ledger-backup-'+ymd()+'.json',JSON.stringify(backupObj(),null,1),'Backup as text');
  $('#b-csv').onclick=()=>saveFile('ledger-transactions-'+ymd()+'.csv',ledgerCsv(),'Ledger CSV');
  $('#b-imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await importBackup(JSON.parse(await f.text()))}catch(er){toast('That file could not be read as a Ledger backup.',true)}};
  const cs=$('#c-sample');if(cs)cs.onclick=()=>{unsample();closeSheet()};
  let armed=false;$('#c-erase').onclick=function(){if(!armed){armed=true;this.textContent='Click again to erase all holdings, transactions and notes';setTimeout(()=>{armed=false;if(this.isConnected)this.textContent='Erase everything…'},4000)}else{eraseAll();closeSheet()}}}
async function importBackup(o){
  if(!o||!Array.isArray(o.assets)||!Array.isArray(o.tx))throw new Error('bad');
  let n=0;for(const a of o.assets){if(a&&typeof a.id==='string'&&a.symbol){S.assets[a.id]=normAsset({...a});persist('assets',a.id);n++}}
  for(const t of o.tx){if(t&&typeof t.id==='string'&&S.assets[t.assetId]&&['buy','sell','dividend'].includes(t.type)&&/^\d{4}-\d\d-\d\d$/.test(t.date)){S.tx[t.id]={...t};persist('tx',t.id)}}
  if(o.settings&&o.settings.targets){S.settings={...DEF(),...o.settings};persistMeta('settings')}
  if(o.daily&&o.daily.snaps){S.daily={snaps:{...S.daily.snaps,...o.daily.snaps},notes:{...S.daily.notes,...(o.daily.notes||{})}};persistMeta('daily')}
  closeSheet();render();toast(`Restored ${n} assets and ${o.tx.length} transactions`)}
function eraseAll(){Object.keys(S.tx).forEach(id=>{delete S.tx[id];persist('tx',id)});Object.keys(S.assets).forEach(id=>{delete S.assets[id];persist('assets',id)});S.daily={snaps:{},notes:{}};persistMeta('daily');render();toast('Everything erased')}

/* ---------- sample data ---------- */
function loadSample(silent){
  const d=n=>ymd(new Date(Date.now()-n*864e5)),now=Date.now();
  const A=[['bursa','1155','Malayan Banking','MYR','',9.9,9.7],['bursa','1295','Public Bank','MYR','',4.4,4.35],['bursa','5183','Petronas Chemicals','MYR','',5.6,5.75],['us','VOO','Vanguard S&P 500 ETF','USD','',560,553],['us','AAPL','Apple Inc.','USD','',240,243],['us','NVDA','NVIDIA Corp.','USD','',135,131],['crypto','BTC','Bitcoin','USD','',95000,93200],['crypto','ETH','Ethereum','USD','',3400,3510],['asnb','ASB','ASB units','MYR','',1,1],['gold','GOLD','Gold (grams)','MYR','',480,476],['reit','SAMPLEREIT','Sample REIT','MYR','',1.3,1.28]];
  const T=[['1155','buy',320,200,8.6],['1155','buy',150,300,9.1],['1155','dividend',100,0,28],['1155','dividend',20,0,36],['1295','buy',280,500,4.1],['1295','dividend',60,0,40],['5183','buy',200,300,6.9],['5183','sell',40,100,6.0],['VOO','buy',300,3,480],['VOO','buy',120,2,525],['VOO','dividend',45,0,3.1],['AAPL','buy',250,8,205],['NVDA','buy',210,15,115],['NVDA','buy',90,10,128],['NVDA','sell',30,5,140],['BTC','buy',260,.02,62000],['BTC','buy',110,.015,88000],['ETH','buy',230,.5,2500],['ASB','buy',330,5000,1],['ASB','buy',200,3000,1],['ASB','dividend',45,0,140],['GOLD','buy',180,10,410],['SAMPLEREIT','buy',140,2000,1.2],['SAMPLEREIT','dividend',25,0,55],['ASB','buy',300,1000,1],['ASB','buy',270,500,1],['ASB','buy',240,500,1],['ASB','buy',170,500,1],['ASB','buy',140,500,1],['ASB','buy',110,800,1],['ASB','buy',80,500,1],['ASB','buy',50,500,1],['ASB','buy',21,500,1],['ASB','buy',3,500,1],['VOO','buy',270,1,490],['VOO','buy',210,1,505],['VOO','buy',75,1,540],['VOO','buy',14,1,556],['1155','buy',9,100,9.8],['BTC','buy',60,.005,91000],['BTC','buy',6,.004,94500],['ETH','buy',100,.1,3200],['1295','buy',5,200,4.38]];
  S.settings={...S.settings,fx:4.25,fxSet:true,seeded:true,goal:S.settings.goal||120000};persistMeta('settings');
  A.forEach(([c,s,n,cu,k,p,pp])=>{const a={id:aid(c,s),symbol:s,name:n,class:c,currency:cu,price:p,prevPrice:pp,priceAt:now,demo:true};if(k)a.kind=k;S.assets[a.id]=a;persist('assets',a.id)});
  T.forEach(([s,ty,ago,q,p],i)=>{const a=Object.values(S.assets).find(x=>x.symbol===s),t={id:'demo'+i,assetId:a.id,type:ty,date:d(ago),ts:now-ago*864e5,demo:true,note:''};if(a.currency==='USD')t.fx=ago>200?4.5:ago>100?4.35:4.25;if(ty==='dividend')t.amount=p;else{t.qty=q;t.price=p}S.tx[t.id]=t;persist('tx',t.id)});
  // made-up history: invested amount from the transactions, value with a gentle upward drift
  const snaps={};const txs=Object.values(S.tx);
  for(let ago=330,i=0;ago>=1;ago-=4,i++){const day=d(ago);let c=0;txs.forEach(t=>{if(t.date<=day&&(t.type==='buy'||t.type==='sell')){const f=S.assets[t.assetId].currency==='MYR'?1:t.fx;c+=(t.type==='buy'?1:-1)*t.qty*t.price*f}});if(c>0){const prog=(330-ago)/330;snaps[day]={v:Math.round(c*(1+.11*prog+.035*Math.sin(i/2.6))*100)/100,c:Math.round(c*100)/100,fx:4.25}}}
  S.daily={snaps,notes:{[d(150)]:'Sample note: added to Maybank after the dip.',[d(40)]:'Sample note: trimmed NVDA to lock in some profit.'}};persistMeta('daily');
  scheduleSnap();render();if(!silent)toast('Example data loaded. Every number is made up.')}
function unsample(){Object.values(S.tx).filter(t=>t.demo).forEach(t=>{delete S.tx[t.id];persist('tx',t.id)});Object.values(S.assets).filter(a=>a.demo).forEach(a=>{delete S.assets[a.id];persist('assets',a.id)});if(!Object.keys(S.assets).length){S.daily={snaps:{},notes:{}};persistMeta('daily')}render();toast('Sample data removed')}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  if(e.target.id==='ov'){closeSheet();return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,D=b.dataset;
  switch(a){
    case'tab':UI.tab=D.t;draw();window.scrollTo(0,0);break;
    case'cur':S.settings.cur=D.c;putSettings();break;
    case'sort':UI.sort=UI.sort.key===D.k?{key:D.k,dir:-UI.sort.dir}:{key:D.k,dir:D.k==='name'?1:-1};render();break;
    case'add':openTx({type:D.type,cls:D.cls,assetId:D.asset});break;
    case'edit':openTx({id:D.id});break;
    case'deltx':{if(b.dataset.armed){delTx(D.id);toast('Transaction deleted')}else{b.dataset.armed='1';b.textContent='Sure?';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='✕'}},3000)}break}
    case'asset':openAsset(D.id);break;
    case'price':openPrice(D.id);break;
    case'paste':openPaste();break;
    case'refresh':refreshPrices();break;
    case'conn':openConnections();break;
    case'alloc':UI.alloc=D.m;render();break;
    case'quiet':UI.quiet=!UI.quiet;render();break;
    case'note':openNote(D.d);break;
    case'snap':{const T=compute().tot;if(T.valueMYR>0){S.daily.snaps[ymd()]={v:Math.round(T.valueMYR*100)/100,c:Math.round(T.costMYR*100)/100,fx:S.settings.fx};persistMeta('daily');render();toast('Snapshot saved for today')}else toast('Add holdings with prices first',true);break}
    case'settings':openSettings();break;
    case'sample':loadSample();break;
    case'unsample':unsample();break;
    case'close':closeSheet();break}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOpen())closeSheet()});
document.addEventListener('input',e=>{if(e.target.id==='lf'){const q=e.target.value.trim().toLowerCase();$$('#lb tr').forEach(r=>r.hidden=q&&!r.dataset.q.includes(q))}});
const tip=$('#tip');
function hideHover(){tip.hidden=true;$$('.xh').forEach(x=>x.setAttribute('hidden',''))}
document.addEventListener('pointermove',e=>{
  const dt=e.target.closest&&e.target.closest('[data-tip]'),svg=e.target.closest&&e.target.closest('svg.lc[data-chart]');let txt=null;
  if(dt)txt=dt.getAttribute('data-tip');
  else if(svg){const c=CH[svg.dataset.chart];if(c){const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*c.W;let bi=0,bd=1e9;c.xs.forEach((t,i)=>{const dd=Math.abs(c.X(t)-x);if(dd<bd){bd=dd;bi=i}});const p=c.P[bi],g=$('.xh',svg),px=c.X(c.xs[bi]);g.removeAttribute('hidden');$('line',g).setAttribute('x1',px);$('line',g).setAttribute('x2',px);const ci=$('circle',g);ci.setAttribute('cx',px);ci.setAttribute('cy',c.Y(p.v));const s=sym(c.cur);txt=`${dfmt(p.d)}\nValue ${s}${nf(p.v,0)}\nInvested ${s}${nf(p.c,0)}\nGain ${p.v>=p.c?'+':'−'}${s}${nf(Math.abs(p.v-p.c),0)}`}}
  if(txt==null){hideHover();return}
  tip.textContent=txt;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;tip.style.left=Math.max(6,x)+'px';tip.style.top=Math.max(6,y)+'px'});
document.addEventListener('pointerleave',hideHover);

/* ---------- start ---------- */
draw();initStore();
})();
