
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CLS={
us:{label:'US stocks & ETFs',short:'US',tab:'US stocks',cur:'USD',kind:'pos',v:'--c-us'},
bursa:{label:'Malaysian stocks (Bursa)',short:'MY',tab:'MY stocks',cur:'MYR',kind:'pos',v:'--c-bursa'},
crypto:{label:'Crypto',short:'Crypto',tab:'Crypto',cur:'USD',kind:'pos',v:'--c-crypto'},
asnb:{label:'ASB / ASNB',short:'ASB',tab:'ASB',cur:'MYR',kind:'acct',v:'--c-asnb'},
unittrust:{label:'Unit trusts',short:'Unit trust',tab:'Unit trust',cur:'MYR',kind:'acct',v:'--c-ut'},
robo:{label:'Robo-advisor',short:'Robo',tab:'Robo',cur:'MYR',kind:'acct',v:'--c-robo'},
gold:{label:'Gold',short:'Gold',tab:'Gold',cur:'MYR',kind:'acct',v:'--c-gold'},
reit:{label:'REITs',short:'REIT',tab:'REITs',cur:'MYR',kind:'pos',v:'--c-reit'},
mmf:{label:'Money market',short:'Money mkt',tab:'Money market',cur:'MYR',kind:'acct',v:'--c-mmf'},
cash:{label:'Cash',short:'Cash',tab:'Cash',cur:'MYR',kind:'acct',v:'--c-cash'}};
const TABS=[['overview','Overview'],['daily','Daily log'],['holdings','Holdings'],['dividends','Dividends'],['history','Price history'],['calc','Calculator'],...Object.keys(CLS).map(k=>[k,CLS[k].tab]),['ledger','Ledger']];
const DEF=()=>({fx:4.2,fxSet:false,cur:'USD',targets:{us:35,bursa:15,crypto:10,asnb:15,gold:10,reit:5,unittrust:0,robo:0,mmf:5,cash:5},goal:0,ret:6});
const S={assets:{},tx:{},settings:DEF(),daily:{snaps:{},notes:{}},hist:{},meta:{updatedAt:0}};
const UI={tab:'overview',loaded:{},fresh:{},sort:{key:'value',dir:-1},timeout:false,mode:'connecting'};
const ymd=(d=new Date())=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:NaN};
const fx=()=>S.settings.fx>0?S.settings.fx:1;
const nf=(n,d=2)=>isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
const qf=q=>isFinite(q)?q.toLocaleString('en-US',{maximumFractionDigits:8}):'–';
const ccys=()=>['MYR','USD',...(S.settings.ccys||[]).filter(c=>c!=='MYR'&&c!=='USD')];
const rate=c=>c==='MYR'?1:c==='USD'?fx():((S.settings.rates||{})[c]>0?S.settings.rates[c]:1);
const toCur=(myr,c)=>myr/rate(c);
const SYMS={MYR:'RM ',USD:'$',SGD:'S$ ',EUR:'€',GBP:'£',JPY:'¥',AUD:'A$ ',CNY:'CN¥ '};
const sym=c=>SYMS[c]||(c+' ');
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
const cfg={provider:'finnhub',keys:{},customUrl:'',customPath:'',customPrev:'',sheetUrl:'',clientId:'',finnhubKey:'',driveOn:false,driveFileId:'',remoteModified:'',syncedAt:0};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(CFGK)||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem(CFGK,JSON.stringify(cfg))}catch(e){}};

/* ---------- portfolio data: saved on this device, mirrored to Google Drive ---------- */
let saveT=null,saving=false,pendingSave=false;
const blob=()=>({app:'ledger',version:4,meta:S.meta,assets:S.assets,tx:S.tx,settings:S.settings,daily:S.daily,hist:S.hist});
function normAsset(a){if(!CLS[a.class]){const k=String(a.kind||'').toLowerCase();a.class=k==='gold'?'gold':k==='reit'?'reit':'asnb'}delete a.kind;return a}
function normTargets(t){t={...(t||{})};if('other'in t){if(!('asnb'in t)){const o=+t.other||0;t.asnb=Math.round(o*.6);t.gold=Math.round(o*.2);t.reit=o-t.asnb-t.gold}delete t.other}if(!Object.keys(t).length)return DEF().targets;const z={};Object.keys(CLS).forEach(k=>z[k]=0);return{...z,...t}}
function applyBlob(o){const st=o.settings||{};S.assets=o.assets&&!Array.isArray(o.assets)?o.assets:{};S.tx=o.tx&&!Array.isArray(o.tx)?o.tx:{};S.settings={...DEF(),...st,targets:normTargets(st.targets)};Object.values(S.assets).forEach(normAsset);S.daily={snaps:(o.daily||{}).snaps||{},notes:(o.daily||{}).notes||{}};S.hist=o.hist&&typeof o.hist==='object'&&!Array.isArray(o.hist)?o.hist:{};S.meta={updatedAt:(o.meta&&o.meta.updatedAt)||0}}
function persist(){scheduleSave()}
function persistMeta(){scheduleSave()}
function putAsset(a){S.assets[a.id]=a;persist();scheduleSnap();render()}
function putTx(t){S.tx[t.id]=t;persist();scheduleSnap();render()}
function delTx(id){delete S.tx[id];persist();scheduleSnap();render()}
function delAsset(id){Object.values(S.tx).filter(t=>t.assetId===id).forEach(t=>delete S.tx[t.id]);delete S.assets[id];persist();scheduleSnap();render()}
function putSettings(){persistMeta();render()}
let snapT=null;
function snapObj(C){const k={};Object.keys(CLS).forEach(c=>{const v=C.cls[c].valueMYR;if(v>0)k[c]=Math.round(v*100)/100});const a={};C.rows.forEach(r=>{if(r.a.mode!=='funding'&&r.valueMYR>0)a[r.a.id]=Math.round(r.valueMYR*100)/100});return{v:Math.round(C.tot.valueMYR*100)/100,c:Math.round(C.tot.costMYR*100)/100,fx:S.settings.fx,k,a}}
function recordHist(C){let ch=false;const d=ymd();C.rows.forEach(r=>{const a=r.a;if(a.mode==='funding'||!(a.price>0))return;if(!a.mode&&!(r.qty>0))return;const h=S.hist[a.id]=S.hist[a.id]||{},v=Math.round(a.price*1e6)/1e6;if(h[d]!==v){h[d]=v;ch=true}});return ch}
function scheduleSnap(){clearTimeout(snapT);snapT=setTimeout(()=>{const C=compute();if(C.tot.valueMYR>0){let ch=recordHist(C);const old=S.daily.snaps[ymd()];if(!(old&&old.manual)){const n=snapObj(C);if(!old||JSON.stringify(old)!==JSON.stringify(n)){S.daily.snaps[ymd()]=n;ch=true}}if(ch)persistMeta()}render()},1200)}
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
  const notes={...(rd.notes||{}),...S.daily.notes};const hist={...(remote.hist||{})};Object.entries(S.hist).forEach(([id,h])=>{hist[id]={...(hist[id]||{}),...h}});
  const st=localNewer?{...rs,...S.settings,targets:{...(rs.targets||{}),...S.settings.targets}}:{...S.settings,...rs,targets:{...S.settings.targets,...(rs.targets||{})}};
  S.assets=assets;S.tx=tx;S.hist=hist;S.daily={snaps,notes};S.settings={...DEF(),...st,targets:normTargets(st.targets)}}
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
  <div class="sec-h">Price provider (stocks and ETFs)</div>
  <p class="sub">Keys and links stay in this browser only and are never written to ${FILE_NAME}. Google Finance has no public API: to use its prices, put <code>=GOOGLEFINANCE("AAPL")</code> in a Google Sheet (symbol in column A, price in B, previous close in C), publish it as CSV and choose “Google Sheet”. Crypto uses CoinGecko and the exchange rates use open.er-api.com, both without a key.</p>
  ${field('cn-prov','Provider',`<select id="cn-prov">${Object.entries(PROVIDERS).map(([k,l])=>`<option value="${k}"${(cfg.provider||'finnhub')===k?' selected':''}>${l}</option>`).join('')}</select>`)}
  <div id="cn-pf"></div>
  <div class="row"><button class="btn alt" id="cn-save">Save</button><button class="btn alt" id="cn-test">Test provider</button></div>
  <div class="err" id="cn-err" role="alert"></div>`);
  let curP=cfg.provider||'finnhub';
  const pf=()=>{const p=curP,key=field('cn-k',PROVIDERS[p]+' API key',`<input id="cn-k" type="password" value="${esc(provKey(p))}" autocomplete="off" spellcheck="false">`);
    $('#cn-pf').innerHTML=p==='sheet'?field('cn-sheet','Published CSV link',`<input id="cn-sheet" value="${esc(cfg.sheetUrl)}" placeholder="https://docs.google.com/spreadsheets/d/e/…/pub?output=csv" autocomplete="off">`)+'<div class="hint">File → Share → Publish to web → choose the sheet and CSV. Symbols must match the ones in Ledger (or set a lookup symbol on the holding).</div>'
    :p==='custom'?field('cn-curl','URL template',`<input id="cn-curl" value="${esc(cfg.customUrl)}" placeholder="https://api.example.com/quote?symbol={symbol}&apikey={key}" autocomplete="off">`)+'<div class="f2">'+field('cn-cpath','Price field',`<input id="cn-cpath" value="${esc(cfg.customPath)}" placeholder="data.price">`)+field('cn-cprev','Previous close field (optional)',`<input id="cn-cprev" value="${esc(cfg.customPrev)}" placeholder="data.prevClose">`)+'</div>'+key+'<div class="hint">The service must allow requests from a web page (CORS). Use dots to reach into the JSON, for example <code>0.price</code>.</div>'
    :key};
  const read=()=>{const p=curP,v=id=>($('#'+id)||{value:''}).value.trim();if(p==='sheet'){cfg.sheetUrl=v('cn-sheet');sheetCache=null}else if(p==='custom'){cfg.customUrl=v('cn-curl');cfg.customPath=v('cn-cpath');cfg.customPrev=v('cn-cprev');cfg.keys=cfg.keys||{};cfg.keys.custom=v('cn-k')}else if(p==='finnhub')cfg.finnhubKey=v('cn-k');else{cfg.keys=cfg.keys||{};cfg.keys[p]=v('cn-k')}};
  pf();$('#cn-prov').onchange=()=>{read();curP=$('#cn-prov').value;cfg.provider=curP;saveCfg();pf()};
  const keep=()=>{cfg.clientId=$('#cn-cid').value.trim();read();cfg.provider=curP;saveCfg()};
  const err=m=>{const e=$('#cn-err');if(e)e.textContent=m};
  $('#cn-save').onclick=()=>{keep();toast('Saved on this device')};
  $('#cn-test').onclick=async()=>{keep();if(provNeeds(curP))return err(curP==='sheet'||curP==='custom'?'Add the link first.':'Paste your key first.');err('Testing…');try{if(curP==='sheet'){const t=await sheetTable(true);err('Read '+Object.keys(t).length+' prices from your sheet.')}else{const q=await providerQuote({symbol:'AAPL'});err(q?'Works. AAPL last price '+q.p+'.':'Reached the provider but got no price back.')}}catch(e){err(e.message==='key'?'The provider rejected this key.':e.message==='limit'?'Rate limit reached. Try again later.':'Could not reach the provider (a network block or CORS can cause this).')}};
  const c=$('#cn-conn');if(c)c.onclick=async()=>{keep();err('');try{await requestToken('');cfg.driveOn=true;saveCfg();UI.needAuth=false;const r=await syncFromDrive();setSync();if(r!=='conflict'){closeSheet();toast(r==='created'?'Connected. Created '+FILE_NAME+' in your Drive.':r==='loaded'?'Connected. Loaded your portfolio from Drive.':'Connected to Google Drive.');scheduleSnap()}}catch(e){err(e.message)}};
  const sy=$('#cn-sync');if(sy)sy.onclick=async()=>{keep();err('Syncing…');try{const r=await syncFromDrive();setSync();if(r!=='conflict'){closeSheet();toast(r==='loaded'?'Loaded the newer version from Drive':'Drive is up to date')}}catch(e){err(e.message)}};
  const dc=$('#cn-disc');if(dc)dc.onclick=()=>{try{if(token&&gisReady())google.accounts.oauth2.revoke(token,()=>{})}catch(e){}token=null;cfg.driveOn=false;saveCfg();UI.needAuth=false;setSync();closeSheet();toast('Disconnected. Your Drive file was left in place.')}}

async function initStore(){
  let o=null;try{o=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}
  if(o)applyBlob(o);else UI.fresh=true;
  ['assets','tx','settings','daily'].forEach(k=>UI.loaded[k]=true);UI.ready=true;UI.needAuth=cfg.driveOn;setTimeout(()=>loadAutoPrices(false),2500);setTimeout(()=>loadAutoPrices(false),9000);
  if(UI.fresh&&!S.settings.seeded)loadSample(true);
  else if(!cfg.driveOn&&compute().tot.valueMYR>0&&!S.daily.snaps[ymd()])scheduleSnap();
  setSync();render()}

/* ---------- calculations ---------- */
function compute(){
  const fxN=fx(),by={};
  Object.values(S.assets).forEach(a=>by[a.id]={a,qty:0,cost:0,costMYR:0,realized:0,realizedMYR:0,div:0,divMYR:0,divPLMYR:0,div12MYR:0,dep:0,depMYR:0,wd:0,wdMYR:0,txs:[]});
  const txs=Object.values(S.tx).sort((x,y)=>String(x.date).localeCompare(String(y.date))||(x.ts||0)-(y.ts||0));
  const cut=ymd(new Date(Date.now()-365*864e5));
  for(const t of txs){const r=by[t.assetId];if(!r)continue;r.txs.push(t);const f=r.a.currency==='MYR'?1:(t.fx>0?t.fx:rate(r.a.currency));
    if(t.type==='buy'){const c=t.qty*t.price+(t.fee||0);r.qty+=t.qty;r.cost+=c;r.costMYR+=c*f}
    else if(t.type==='sell'&&r.qty>0){const q=Math.min(t.qty,r.qty),avg=r.cost/r.qty,avgM=r.costMYR/r.qty,pr=q*t.price-(t.fee||0);r.realized+=pr-avg*q;r.realizedMYR+=pr*f-avgM*q;r.cost-=avg*q;r.costMYR-=avgM*q;r.qty-=q;if(r.qty<1e-9){r.qty=0;r.cost=0;r.costMYR=0}}
    else if(t.type==='split'){if(r.qty>0&&t.ratio>0)r.qty*=t.ratio}
    else if(t.type==='deposit'){r.dep+=t.amount||0;r.depMYR+=(t.amount||0)*f}
    else if(t.type==='withdraw'){r.wd+=t.amount||0;r.wdMYR+=(t.amount||0)*f}
    else if(t.type==='dividend'){r.div+=t.amount||0;r.divMYR+=(t.amount||0)*f;if(r.a.mode!=='balance'||t.reinv===false)r.divPLMYR+=(t.amount||0)*f;if(t.date>=cut)r.div12MYR+=(t.amount||0)*f}}
  const fundCls=new Set();Object.values(by).forEach(r=>{if(r.a.mode==='funding'&&r.txs.length)fundCls.add(r.a.class)});
  const rows=Object.values(by),tot={valueMYR:0,costMYR:0,unrealMYR:0,realizedMYR:0,divMYR:0,div12MYR:0,dayMYR:0,ret:0},cls={};
  Object.keys(CLS).forEach(k=>cls[k]={valueMYR:0,costMYR:0,unrealMYR:0,realizedMYR:0,divMYR:0,divPLMYR:0,plMYR:0,inMYR:0,outMYR:0,fund:fundCls.has(k),fundNet:0,rowCost:0,n:0});
  for(const r of rows){const a=r.a,f=rate(a.currency),md=a.mode;r.price=a.price||0;r.f=f;
    if(md==='funding'){r.value=0;r.valueMYR=0;r.cost=r.dep-r.wd;r.costMYR=r.depMYR-r.wdMYR;r.unreal=0;r.unrealMYR=0;r.pct=0;r.avg=0;r.yoc=0;r.dayMYR=0;r.qty=0}
    else if(md==='balance'){r.qty=r.price>0?1:0;r.value=r.price;r.valueMYR=r.value*f;if(a.cash){r.cost=r.value;r.costMYR=r.valueMYR}else{r.cost=r.dep-r.wd;r.costMYR=r.depMYR-r.wdMYR}r.unreal=r.value-r.cost;r.unrealMYR=r.valueMYR-r.costMYR;r.pct=r.costMYR>0?r.unrealMYR/r.costMYR:0;r.avg=0;r.yoc=r.costMYR>0?r.div12MYR/r.costMYR:0;r.dayMYR=0}
    else{r.value=r.qty*r.price;r.valueMYR=r.value*f;r.unreal=r.value-r.cost;r.unrealMYR=r.valueMYR-r.costMYR;r.pct=r.costMYR>0?r.unrealMYR/r.costMYR:0;r.avg=r.qty?r.cost/r.qty:0;r.yoc=r.costMYR>0?r.div12MYR/r.costMYR:0;r.dayMYR=a.prevPrice>0?r.qty*(r.price-a.prevPrice)*f:0}
    const c=cls[a.class]||cls.asnb;c.valueMYR+=r.valueMYR;c.realizedMYR+=r.realizedMYR;c.divMYR+=r.divMYR;c.divPLMYR+=r.divPLMYR;
    if(md==='funding'){c.fundNet+=r.costMYR;c.inMYR+=r.depMYR;c.outMYR+=r.wdMYR}else{c.rowCost+=r.costMYR;if(r.qty>0)c.n++;if(md==='balance'&&!a.cash){c.inMYR+=r.depMYR;c.outMYR+=r.wdMYR}}
    tot.realizedMYR+=r.realizedMYR;tot.divMYR+=r.divMYR;tot.div12MYR+=r.div12MYR;tot.dayMYR+=r.dayMYR;tot.valueMYR+=r.valueMYR}
  Object.values(cls).forEach(c=>{c.costMYR=c.fund?c.fundNet:c.rowCost;c.unrealMYR=c.valueMYR-c.costMYR;c.plMYR=c.unrealMYR+(c.fund?0:c.realizedMYR+c.divPLMYR);tot.costMYR+=c.costMYR;tot.unrealMYR+=c.unrealMYR;tot.ret+=c.plMYR});
  rows.forEach(r=>r.w=tot.valueMYR>0?r.valueMYR/tot.valueMYR:0);
  return{rows,tot,cls,txs,fundCls}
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
  {const tb=$('#tabs'),sel=tb.querySelector('[aria-selected=true]');if(sel&&(sel.offsetLeft<tb.scrollLeft||sel.offsetLeft+sel.offsetWidth>tb.scrollLeft+tb.clientWidth))tb.scrollLeft=Math.max(0,sel.offsetLeft-48)}
  const v=$('#view');
  if(!done){v.innerHTML=`<div class="card empty"><h2>Loading your portfolio…</h2><p>${UI.timeout?'This is taking longer than usual. Your saved data may not be reachable right now. Check your connection and keep this page open; it will fill in when it connects.':'Fetching your saved holdings.'}</p></div>`;return}
  const C=compute();
  const f=CLS[UI.tab]?(C=>vClass(UI.tab,C)):({overview:vOverview,holdings:vHoldings,daily:vDaily,history:vHistory,dividends:vDividends,ledger:vLedger,calc:vCalc}[UI.tab]||vOverview);
  v.innerHTML=f(C);
}

/* ---------- shared bits ---------- */
function ageBadge(a){const d=ageDays(a),bal=a.mode==='balance';if(!(a.price>0))return`<span class="age none">${bal?'no balance':'no price'}</span>`;if(d==null)return'<span class="age old">undated</span>';if(d<=0)return'<span class="age">today</span>';return`<span class="age${d>(bal?35:3)?' old':''}">${d}d ago</span>`}
const assetLabel=a=>!a?'?':a.mode==='funding'?CLS[a.class].short+' funding':a.symbol;
function kpi(l,v,s,c){return`<div class="kpi"><small>${l}</small><b class="${c||''}">${v}</b>${s?`<span class="s">${s}</span>`:''}</div>`}
function sortRows(rows){const{key,dir}=UI.sort;const g={value:r=>r.valueMYR,pl:r=>r.unrealMYR,pct:r=>r.pct,w:r=>r.w,name:r=>r.a.symbol.toLowerCase()};const f=g[key]||g.value;return rows.slice().sort((x,y)=>{const a=f(x),b=f(y);return(a>b?1:a<b?-1:0)*dir})}
function th(label,k,left){return`<th class="${left?'l':''}"><button data-act="sort" data-k="${k}" title="Sort">${label}${UI.sort.key===k?(UI.sort.dir<0?' ↓':' ↑'):''}</button></th>`}
function holdingsTable(rows,cls,showClass){
  rows=rows.filter(r=>!r.a.mode);const open=sortRows(rows.filter(r=>r.qty>0)),closed=rows.filter(r=>r.qty<=0&&(r.txs.length));
  if(!open.length&&!closed.length)return'';
  const T=open.reduce((s,r)=>({v:s.v+r.valueMYR,c:s.c+r.costMYR,u:s.u+r.unrealMYR,d:s.d+r.divMYR}),{v:0,c:0,u:0,d:0});
  const maxW=Math.max(...open.map(r=>r.w),.0001);
  let h='';
  if(open.length)h=`<div class="tw"><table><thead><tr>${th('Asset','name',1)}<th>Qty</th><th>Avg buy price</th><th>Price</th>${th('Value','value')}${th('Unrealised P/L','pl')}<th>Dividends</th>${th('Weight','w')}</tr></thead><tbody>${open.map(r=>{const a=r.a;return`<tr class="clk" data-act="asset" data-id="${esc(a.id)}"><td><span class="sym">${esc(a.symbol)}</span>${a.kind?` <span class="tag">${esc(a.kind)}</span>`:''}${showClass?` <span class="tag">${esc(CLS[a.class].short)}</span>`:''}<div class="nm">${esc(a.name||'')}</div></td><td>${qf(r.qty)}</td><td>${nat(r.avg,a.currency,a.currency==='MYR'?3:2)}</td><td>${nat(r.price,a.currency,a.currency==='MYR'?3:2)}${ageBadge(a)}<button class="iconb" data-act="price" data-id="${esc(a.id)}" aria-label="Set price for ${esc(a.symbol)}" title="Set price">✎</button></td><td>${dual(r.valueMYR)}</td><td class="${cc(r.unrealMYR)}">${arr(r.unrealMYR)} ${sgn(r.unrealMYR)}<span class="s">${pct(r.pct)} · ${sgnO(r.unrealMYR)}</span></td><td>${r.divMYR?money(r.divMYR):'<span class="faint">–</span>'}</td><td>${nf(r.w*100,1)}%<span class="bar" style="width:${Math.max(3,r.w/maxW*46)}px"></span></td></tr>`}).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td></td><td></td><td>${dual(T.v)}</td><td class="${cc(T.u)}">${arr(T.u)} ${sgn(T.u)}<span class="s">${pct(T.c>0?T.u/T.c:0)} · ${sgnO(T.u)}</span></td><td>${money(T.d)}</td><td></td></tr></tfoot></table></div>`;
  if(closed.length)h+=`<p class="sub" style="margin:14px 0 6px">Closed positions</p><div class="tw"><table><tbody>${closed.map(r=>`<tr class="clk" data-act="asset" data-id="${esc(r.a.id)}"><td><span class="sym">${esc(r.a.symbol)}</span> <span class="nm">${esc(r.a.name||'')}</span></td><td>Realised <span class="${cc(r.realizedMYR)}">${sgn(r.realizedMYR)}</span></td><td>Dividends ${money(r.divMYR)}</td></tr>`).join('')}</tbody></table></div>`;
  return h}
function balanceTable(rows,showClass){
  rows=rows.filter(r=>r.a.mode==='balance').sort((x,y)=>y.valueMYR-x.valueMYR);if(!rows.length)return'';
  const T=rows.reduce((s,r)=>({v:s.v+r.valueMYR,c:s.c+(r.a.cash?r.valueMYR:r.costMYR),d:s.d+r.divMYR}),{v:0,c:0,d:0});
  return`<div class="tw"><table><thead><tr><th class="l">Account</th><th>Net invested</th><th>Balance</th><th>Profit / loss</th><th>Dividends</th><th>Updated</th></tr></thead><tbody>${rows.map(r=>{const a=r.a,pl=a.cash?0:r.unrealMYR+r.divPLMYR;return`<tr class="clk" data-act="asset" data-id="${esc(a.id)}"><td><span class="sym">${esc(a.symbol)}</span>${showClass?` <span class="tag">${esc(CLS[a.class].short)}</span>`:''}<div class="nm">${esc(a.name||'')}</div></td><td>${a.cash?'<span class="faint">–</span>':dual(r.costMYR)}</td><td>${dual(r.valueMYR)}<button class="iconb" data-act="price" data-id="${esc(a.id)}" aria-label="Update balance of ${esc(a.symbol)}" title="Update balance">✎</button></td><td class="${cc(pl)}">${a.cash?'<span class="faint">–</span>':`${arr(pl)} ${sgn(pl)}<span class="s">${r.costMYR>0?pct(pl/r.costMYR):''} ${r.costMYR>0?'· ':''}${sgnO(pl)}</span>`}</td><td>${r.divMYR>0?dual(r.divMYR):'<span class="faint">–</span>'}</td><td>${ageBadge(a)}</td></tr>`}).join('')}</tbody><tfoot><tr><td>Total</td><td></td><td>${dual(T.v)}</td><td></td><td>${T.d>0?dual(T.d):''}</td><td></td></tr></tfoot></table></div>`}
function flowsTable(cls,C,limit){
  const list=C.txs.filter(t=>(t.type==='deposit'||t.type==='withdraw')&&(S.assets[t.assetId]||{}).class===cls&&!(S.assets[t.assetId]||{}).cash).reverse();
  if(!list.length)return'';
  const lim=limit||60,fees=list.reduce((s,t)=>s+(t.fee||0),0);
  return`<div class="sep"></div><div class="row" style="margin-bottom:6px"><b style="font-size:14px">Money in and out</b><span class="sub" style="margin:0">${list.length} entries · fees paid ${nat(fees,'MYR')}</span></div><div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Type</th><th class="l">Account</th><th class="l">Platform</th><th>Amount</th><th>Fee</th><th class="l">Note</th><th></th></tr></thead><tbody>${list.slice(0,lim).map(t=>{const a=S.assets[t.assetId];return`<tr><td class="l">${dfmt(t.date)}</td><td class="l"><span class="tag ${t.type}">${t.type}</span></td><td class="l">${esc(assetLabel(a))}</td><td class="l">${esc(t.platform||'')}</td><td>${nat(t.amount||0,a.currency)}</td><td>${t.fee?nat(t.fee,a.currency):''}</td><td class="l note-c">${esc(t.note||'')}</td><td><button class="iconb" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit">✎</button><button class="iconb" data-act="deltx" data-id="${esc(t.id)}" aria-label="Delete">✕</button></td></tr>`}).join('')}</tbody></table></div>${list.length>lim?`<div class="row" style="margin-top:8px"><button class="btn alt" data-act="flowmore">Show more</button></div>`:''}`}
function priceTools(){return`<div class="row" style="margin-bottom:10px"><button class="btn alt" data-act="refresh">↻ Refresh prices</button><button class="btn alt" data-act="paste">Paste prices</button><span class="faint" style="font-size:12px">Refresh fetches US stocks and ETFs from Finnhub (needs your free key), crypto from CoinGecko and the USD/MYR rate. Everything else is updated by hand (✎) or with Paste prices.</span></div>`}
const CLS_HINT={us:'Stock prices come from Finnhub. Money you send to your brokers (WeBull, IBKR…) goes in Money in and out, in MYR, so profit is measured against what you really put in.',bursa:'Bursa prices are entered by hand (Finnhub free has no Bursa).',crypto:'Add each coin as a holding, or track one account with deposits, withdrawals and a balance.',asnb:'Track each fund as an account: record deposits and withdrawals, then update the balance when you check it.',unittrust:'Track as an account: deposits, withdrawals and your latest balance.',robo:'Track as an account: deposits, withdrawals and your latest balance.',gold:'Track as an account (e.g. HelloGold, Versa) with a balance, or as holdings in grams.',reit:'Add holdings in units, or track one account with a balance.',mmf:'Track as an account: deposits, withdrawals and your latest balance.',cash:'Cash is counted in your total but not as invested money. Update each balance by hand.'};
function vClass(cls,C){
  const c=C.cls[cls],rows=C.rows.filter(r=>r.a.class===cls&&r.a.mode!=='funding'),pos=rows.filter(r=>!r.a.mode),acc=rows.filter(r=>r.a.mode==='balance'),kind=CLS[cls].kind,cash=cls==='cash',o=other(S.settings.cur);
  const btn=(kind==='pos'?`<button class="btn alt" data-act="add" data-cls="${cls}">+ Add holding</button><button class="btn alt" data-act="add" data-cls="${cls}" data-type="deposit" data-fund="${cls}">+ Deposit / withdraw</button>`:`<button class="btn alt" data-act="add" data-cls="${cls}" data-new="account">+ Add ${cash?'balance':'account'}</button>${cash?'':`<button class="btn alt" data-act="add" data-cls="${cls}" data-type="deposit">+ Deposit</button><button class="btn alt" data-act="add" data-cls="${cls}" data-type="withdraw">− Withdraw</button><button class="btn alt" data-act="add" data-cls="${cls}" data-type="dividend">+ Dividend</button>`}`);
  const kp=[kpi('Value',money(c.valueMYR),money(c.valueMYR,o))];
  if(cash){const by={};rows.filter(r=>r.a.mode==='balance').forEach(r=>{by[r.a.currency]=(by[r.a.currency]||0)+r.value});Object.entries(by).forEach(([c,v])=>kp.push(kpi('Cash '+c,nat(v,c),c==='MYR'?money(v):money(v*rate(c)))))}
  if(!cash){kp.push(kpi('Net invested',money(c.costMYR),c.inMYR||c.outMYR?`in ${money(c.inMYR,S.settings.cur,0)} · out ${money(c.outMYR,S.settings.cur,0)}`:''));kp.push(kpi('Profit / loss',sgn(c.plMYR),(c.costMYR>0?pct(c.plMYR/c.costMYR)+' on invested · ':'')+sgnO(c.plMYR),cc(c.plMYR)));if(c.divMYR>0)kp.push(kpi('Dividends',money(c.divMYR),'all time'))}
  return`${kind==='pos'?priceTools():''}<section class="card" style="margin-bottom:14px"><div class="row" style="margin-bottom:8px"><div><h2><span class="dot" style="background:var(${CLS[cls].v})"></span>${esc(CLS[cls].label)}</h2><p class="sub" style="margin:0">${esc(CLS_HINT[cls])}</p></div><span class="sp"></span>${btn}</div>
  ${rows.length||c.inMYR?`<div class="kpis" style="margin:12px 0">${kp.join('')}</div>`:''}
  ${pos.length?holdingsTable(pos,cls):''}${acc.length?balanceTable(acc):''}${!rows.length?`<div class="empty small">Nothing here yet.</div>`:''}
  ${flowsTable(cls,C,UI.flowLim)}</section>`}
/* ---------- charts ---------- */
const CH={};
function simpleLine(id,pts,label,fmt){
  if(pts.length<2)return`<div class="empty small">History for this asset starts building once you have prices from two different days.</div>`;
  const W=560,H=260,L=48,R=16,T=14,B=28,xs=pts.map(p=>new Date(p.d+'T00:00:00').getTime()),x0=xs[0],x1=xs[xs.length-1];
  let lo=Math.min(...pts.map(p=>p.v)),hi=Math.max(...pts.map(p=>p.v));const pad=(hi-lo)*.12||hi*.1||1;lo=Math.max(0,lo-pad);hi+=pad;
  const X=t=>L+(x1===x0?0:(t-x0)/(x1-x0))*(W-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
  let g='';for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,y=Y(v);g+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${L-8}" y="${y+4}" text-anchor="end" font-size="13" fill="var(--ink3)">${compact(v)}</text>`}
  CH[id]={P:pts,xs,X,Y,W,H,L,R,T,B,single:true,label,fmt};
  return`<svg class="lc" data-chart="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} over time">${g}<text x="${L}" y="${H-8}" font-size="13" fill="var(--ink3)">${dfmt(pts[0].d)}</text><text x="${W-R}" y="${H-8}" text-anchor="end" font-size="13" fill="var(--ink3)">${dfmt(pts[pts.length-1].d)}</text><path d="${pts.map((p,i)=>(i?'L':'M')+X(xs[i]).toFixed(1)+' '+Y(p.v).toFixed(1)).join('')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><g class="xh" hidden><line y1="${T}" y2="${H-B}" stroke="var(--ink3)"/><circle r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/></g></svg>`}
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
  return`<svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label="Allocation chart">${arcs}<text x="90" y="86" text-anchor="middle" font-size="12" fill="var(--ink2)">${esc(centerTop)}</text><text x="90" y="106" text-anchor="middle" font-size="16" font-weight="600" fill="var(--ink)">${esc(centerBot)}</text></svg>`}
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
  if(!S.settings.fxSet&&C.rows.some(r=>r.a.currency==='USD'||true))out.push('Set today’s USD/MYR rate. USD holdings are valued with a placeholder rate until you do. <button class="btn alt" data-act="settings" style="padding:3px 10px;margin-left:6px">Set rate</button>');
  const miss=C.rows.filter(r=>!r.a.mode&&r.qty>0&&!(r.a.price>0));if(miss.length)out.push(`${miss.length} holding${miss.length>1?'s have':' has'} no price (${miss.slice(0,4).map(r=>esc(r.a.symbol)).join(', ')}). Totals leave ${miss.length>1?'them':'it'} out.`);
  const st=C.rows.filter(r=>!r.a.mode&&r.qty>0&&r.a.price>0&&(ageDays(r.a)==null||ageDays(r.a)>3));if(st.length)out.push(`${st.length} price${st.length>1?'s are':' is'} more than 3 days old. Refresh before trusting today’s numbers.`);
  C.rows.filter(r=>r.a.mode==='balance'&&!r.a.cash&&r.qty>0&&ageDays(r.a)!=null&&ageDays(r.a)>35).slice(0,3).forEach(r=>out.push(`${esc(r.a.symbol)} balance was last updated ${ageDays(r.a)} days ago.`));
  const big=C.rows.filter(r=>!r.a.mode&&r.w>.25);big.forEach(r=>out.push(`${esc(r.a.symbol)} is ${nf(r.w*100,0)}% of your portfolio. One holding above 25% is a concentration risk.`));
  const tg=S.settings.targets,ts=Object.values(tg).reduce((a,b)=>a+(+b||0),0);
  if(C.tot.valueMYR>0&&Math.abs(ts-100)<.01)Object.keys(CLS).forEach(k=>{const d=C.cls[k].valueMYR/C.tot.valueMYR*100-tg[k];if(Math.abs(d)>=10)out.push(`${CLS[k].label} is ${nf(Math.abs(d),0)} points ${d>0?'above':'below'} your target.`)});
  return out}
function classReport(C){
  const T=C.tot,ks=Object.keys(CLS).filter(k=>C.rows.some(r=>r.a.class===k));if(!ks.length)return'';
  return`<section class="card" style="margin-top:14px"><h2>Portfolio report</h2><p class="sub">Like your Dashboard: money in, value now and profit for each class. Click a row to open it.</p><div class="tw"><table><thead><tr><th class="l">Class</th><th>Net invested</th><th>Value</th><th>Profit / loss</th><th>% of total</th></tr></thead><tbody>${ks.map(k=>{const c=C.cls[k],cash=k==='cash';return`<tr class="clk" data-act="tab" data-t="${k}"><td class="l"><span class="dot" style="background:var(${CLS[k].v})"></span>${esc(CLS[k].label)}</td><td>${cash?'<span class="faint">–</span>':dual(c.costMYR)}</td><td>${dual(c.valueMYR)}</td><td class="${cash?'':cc(c.plMYR)}">${cash?'<span class="faint">–</span>':`${arr(c.plMYR)} ${sgn(c.plMYR)}<span class="s">${c.costMYR>0?pct(c.plMYR/c.costMYR)+' · ':''}${sgnO(c.plMYR)}</span>`}</td><td>${nf(T.valueMYR?c.valueMYR/T.valueMYR*100:0,1)}%</td></tr>`}).join('')}</tbody><tfoot><tr><td class="l">Total</td><td>${dual(T.costMYR)}</td><td>${dual(T.valueMYR)}</td><td class="${cc(T.ret)}">${arr(T.ret)} ${sgn(T.ret)}<span class="s">${T.costMYR>0?pct(T.ret/T.costMYR)+' · ':''}${sgnO(T.ret)}</span></td><td>100%</td></tr></tfoot></table></div></section>`}
function vOverview(C){
  if(!C.rows.length)return vEmpty();
  const T=C.tot,cur=S.settings.cur,o=other(cur),al=alerts(C);
  const pts=dailyRows(C).map(r=>({d:r.d,v:r.val,c:r.inv}));
  let segs=Object.keys(CLS).filter(k=>C.cls[k].valueMYR>0).map(k=>({label:CLS[k].label,val:C.cls[k].valueMYR,v:CLS[k].v,tip:money(C.cls[k].valueMYR)+' · '+nf(T.valueMYR?C.cls[k].valueMYR/T.valueMYR*100:0,1)+'%'})).sort((a,b)=>b.val-a.val);if(segs.length>8){const rest=segs.slice(7).reduce((s,x)=>s+x.val,0);segs=segs.slice(0,7);segs.push({label:'Other classes',val:rest,v:'--ink3',tip:money(rest)+' · '+nf(T.valueMYR?rest/T.valueMYR*100:0,1)+'%'})}
  const tg=S.settings.targets,ts=Object.values(tg).reduce((a,b)=>a+(+b||0),0);
  const hs=C.rows.filter(r=>r.valueMYR>0).sort((a,b)=>b.valueMYR-a.valueMYR);
  const hsegs=hs.slice(0,7).map((r,i)=>({label:r.a.symbol+(r.a.name?' · '+r.a.name:''),val:r.valueMYR,v:'--s'+(i+1),tip:money(r.valueMYR)+' · '+nf(T.valueMYR?r.valueMYR/T.valueMYR*100:0,1)+'%'}));
  const restV=hs.slice(7).reduce((a,r)=>a+r.valueMYR,0);if(restV>0)hsegs.push({label:'Everything else',val:restV,v:'--ink3',tip:money(restV)+' · '+nf(T.valueMYR?restV/T.valueMYR*100:0,1)+'%'});
  const useH=UI.alloc==='holding',AS=useH?hsegs:segs;
  const drift=Object.keys(CLS).map(k=>{const act=T.valueMYR?C.cls[k].valueMYR/T.valueMYR*100:0,t=+tg[k]||0,need=(t-act)/100*T.valueMYR;return`<div class="tgt"><span><span class="dot" style="background:var(${CLS[k].v})"></span>${CLS[k].short}</span><div class="track"><i style="width:${Math.min(100,act)}%;background:var(${CLS[k].v});opacity:.85"></i><u style="left:${Math.min(100,t)}%" title="Target ${t}%"></u></div><span class="${Math.abs(need)<T.valueMYR*.01?'faint':''}">${nf(act,0)}% / ${t}%<br><small class="faint">${Math.abs(need)<T.valueMYR*.01?'on target':(need>0?'add ':'trim ')+money(Math.abs(need),cur,0)}</small></span></div>`}).join('');
  const mv=C.rows.filter(r=>!r.a.mode&&r.qty>0&&r.costMYR>=1).sort((a,b)=>b.pct-a.pct),best=mv.slice(0,3),worst=mv.slice(-3).reverse().filter(r=>!best.includes(r)&&r.pct<0);
  const mrow=r=>`<tr class="clk" data-act="asset" data-id="${esc(r.a.id)}"><td><span class="sym">${esc(r.a.symbol)}</span></td><td class="${cc(r.unrealMYR)}">${arr(r.unrealMYR)} ${pct(r.pct)}</td><td class="${cc(r.unrealMYR)}">${sgn(r.unrealMYR,0)}</td></tr>`;
  // goal
  let goal='';const G=+S.settings.goal||0;
  if(G>0){const p=Math.min(1,T.valueMYR/G),cut=ymd(new Date(Date.now()-90*864e5));let net=0;dailyRows(C).forEach(x=>{if(x.d>=cut)net+=x.flow});const mo=net/3,r=(+S.settings.ret||0)/100/12;let v=T.valueMYR,m=0;if(v<G&&(mo>0||r>0)){while(v<G&&m<600){v=v*(1+r)+Math.max(mo,0);m++}}
    goal=`<section class="card"><h2>Goal</h2><p class="sub">${money(G,cur,0)} target</p><div class="prog"><i style="width:${p*100}%"></i></div><p style="margin:10px 0 0;font-size:14px"><b>${nf(p*100,1)}%</b> there. ${T.valueMYR>=G?'Goal reached.':m>=600||(mo<=0&&r<=0)?'Add regular purchases to see a projection.':`At your recent pace (${money(Math.max(mo,0),cur,0)}/month invested) and ${S.settings.ret}% a year, about <b>${m<12?m+' months':nf(m/12,1)+' years'}</b>.`}</p></section>`}
  return`${hasSample()?`<div class="banner"><b>Sample data.</b> Every number here is made up so you can explore. <button class="btn alt" data-act="unsample">Remove sample data</button></div>`:''}
  <section class="card"><div class="hero"><div><div class="lbl">Total portfolio value</div><div class="big">${money(T.valueMYR)}</div><div class="sec">${money(T.valueMYR,o)} · at USD/MYR ${nf(S.settings.fx,4)}</div></div><div style="text-align:right"><span class="pill ${cc(T.ret)}">${arr(T.ret)} ${sgn(T.ret)} profit / loss</span><div class="sec faint" style="font-size:13px;margin-top:6px">${T.dayMYR?`<span class="${cc(T.dayMYR)}">${sgn(T.dayMYR)}</span> since last price update`:'Price changes show after your next update'}</div></div></div>
  <div class="kpis">${kpi('Net invested',money(T.costMYR),money(T.costMYR,o)+' · money in minus out')}${kpi('Profit / loss',sgn(T.ret),pct(T.costMYR>0?T.ret/T.costMYR:0)+' · '+sgnO(T.ret),cc(T.ret))}${kpi('Realised on stock sales',sgn(T.realizedMYR),'already inside profit',cc(T.realizedMYR))}${kpi('Dividends received',money(T.divMYR),money(T.div12MYR)+' in last 12 months')}</div></section>
  ${al.length?`<section class="alerts" style="margin-top:14px">${al.map(a=>`<div class="al"><b>!</b><span>${a}</span></div>`).join('')}</section>`:''}
  ${classReport(C)}
  <div class="grid g2" style="margin-top:14px">
  <section class="card"><h2>Value vs invested</h2><p class="sub">In ${cur}, cash excluded. Invested is the net money you put in. The gap between the lines is your gain.</p>${lineChart('ov',pts)}</section>
  <section class="card"><h2>Allocation</h2><div class="row" style="margin-bottom:8px"><p class="sub" style="margin:0">${useH?'By holding':'By asset class, with your targets'}</p><span class="sp"></span><div class="seg"><button data-act="alloc" data-m="class" aria-pressed="${!useH}">Class</button><button data-act="alloc" data-m="holding" aria-pressed="${useH}">Holding</button></div></div><div class="donutw">${donut(AS,'Total',compact(toCur(T.valueMYR,cur)))}<div class="legend">${AS.map(s=>`<div><span class="dot" style="background:var(${s.v})"></span>${esc(s.label)}<span class="v">${nf(T.valueMYR?s.val/T.valueMYR*100:0,1)}%<br><small class="faint">${money(s.val,cur,0)}</small></span></div>`).join('')}</div></div><div class="sep"></div><div class="row"><b style="font-size:14px">Targets</b><span class="sp"></span><button class="iconb" data-act="settings">Edit</button></div>${Math.abs(ts-100)<.01?drift:`<p class="sub">Your targets add up to ${ts}%. Set them to 100% in Settings to see how far off you are.</p>`}</section>
  <section class="card"><h2>By category</h2><div class="row" style="margin-bottom:8px"><p class="sub" style="margin:0">What your money is meant to do</p><span class="sp"></span><button class="iconb" data-act="cats">Edit categories</button></div>${(()=>{const cs=catSegs(C);return cs.length?`<div class="donutw">${donut(cs,'Total',compact(toCur(T.valueMYR,cur)))}<div class="legend">${cs.map(x=>`<div><span class="dot" style="background:var(${x.v})"></span>${esc(x.label)}<span class="v">${nf(T.valueMYR?x.val/T.valueMYR*100:0,1)}%<br><small class="faint">${money(x.val,cur,0)}</small></span></div>`).join('')}</div></div>`:'<div class="empty small">Nothing to show yet.</div>'})()}</section>
  <section class="card"><h2>Best and worst</h2><p class="sub">Unrealised return on cost, including currency effects</p>${mv.length?`<div class="tw"><table><tbody>${best.map(mrow).join('')}${worst.length?`<tr><td colspan="3" class="faint" style="font-size:12px;padding-top:12px">Lagging</td></tr>${worst.map(mrow).join('')}`:''}</tbody></table></div>`:'<div class="empty small">Add holdings with prices to see your winners and laggards.</div>'}</section>
  ${goal||`<section class="card"><h2>Goal</h2><p class="sub">Set a target value and Ledger will estimate how long it takes.</p><button class="btn alt" data-act="settings">Set a goal</button></section>`}
  </div>`}

function dailyRows(C){
  const tx=C.txs,snaps=S.daily.snaps,notes=S.daily.notes,fc=C.fundCls;
  const dates=[...tx.map(t=>t.date),...Object.keys(snaps)].sort();
  if(!dates.length)return[];
  const flow={},div={},act={};
  tx.forEach(t=>{const a=S.assets[t.assetId];if(!a||a.cash)return;const f=a.currency==='MYR'?1:(t.fx>0?t.fx:rate(a.currency)),k=t.date;(act[k]=act[k]||[]).push(t);
    const inFunded=!a.mode&&fc.has(a.class);
    if(t.type==='buy'){if(!inFunded)flow[k]=(flow[k]||0)+(t.qty*t.price+(t.fee||0))*f}
    else if(t.type==='sell'){if(!inFunded)flow[k]=(flow[k]||0)-(t.qty*t.price-(t.fee||0))*f}
    else if(t.type==='deposit')flow[k]=(flow[k]||0)+(t.amount||0)*f;
    else if(t.type==='withdraw')flow[k]=(flow[k]||0)-(t.amount||0)*f;
    else if(t.type==='dividend'){div[k]=(div[k]||0)+(t.amount||0)*f;if(a.mode==='balance'&&t.reinv===false)flow[k]=(flow[k]||0)-(t.amount||0)*f}});
  const today=ymd(),d=new Date(dates[0]+'T12:00:00'),end=new Date(today+'T12:00:00'),live=C.tot.valueMYR-C.cls.cash.valueMYR,rows=[];
  let inv=0,val=null,guard=0;
  while(d<=end&&guard++<5000){const k=ymd(d),open=inv,fl=flow[k]||0,s=snaps[k],pv=val;let src;inv+=fl;
    if(k===today&&live>0&&!(s&&s.manual)){val=live;src='live'}
    else if(s){val=s.v-((s.k&&s.k.cash)||0);src=s.manual?'manual':'saved'}
    else{val=val==null?inv:val+fl;src='carried'}
    rows.push({d:k,open,flow:fl,inv,val,day:pv==null?0:val-pv-fl,total:val-inv,ret:inv>0?(val-inv)/inv:0,src,div:div[k]||0,acts:act[k]||[],note:notes[k]||''});
    d.setDate(d.getDate()+1)}
  return rows}
function classTable(C){
  const sn=S.daily.snaps,ks=Object.keys(CLS).filter(k=>Object.values(sn).some(s=>s.k&&s.k[k]>0));
  const ds=Object.keys(sn).filter(d=>sn[d].k).sort().reverse(),lim=UI.dlimit||300;
  if(!ds.length)return'<div class="empty small">No per-class history yet. It saves automatically each day you use the app.</div>';
  return`<div class="tw"><table><thead><tr><th class="l">Date</th>${ks.map(k=>`<th><span class="dot" style="background:var(${CLS[k].v})"></span>${esc(CLS[k].short)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${ds.slice(0,lim).map(d=>{const s=sn[d];return`<tr class="clk" data-act="dday" data-d="${d}" tabindex="0" title="See every asset on this day"><td class="l">${dfmt(d)}</td>${ks.map(k=>`<td>${s.k[k]?money(s.k[k]):'<span class="faint">–</span>'}</td>`).join('')}<td><b>${money(s.v)}</b></td></tr>`}).join('')}</tbody></table></div>${ds.length>lim?`<div class="row" style="margin-top:8px"><button class="btn alt" data-act="dmore">Show older (${ds.length-lim} more)</button></div>`:''}`}
function vDaily(C){
  if(!C.rows.length)return vEmpty();
  const R=dailyRows(C),today=ymd(),quiet=r=>r.src==='carried'&&!r.flow&&!r.div&&!r.note&&!r.acts.length;
  const hidden=R.filter(r=>quiet(r)&&r.d!==today).length;
  const allShown=R.filter(r=>UI.quiet||!quiet(r)||r.d===today).reverse(),shown=allShown.slice(0,UI.dlimit||300),cv=UI.dview==='class';
  const last=R[R.length-1]||{inv:0,val:0,total:0,ret:0,open:0,flow:0};
  const mo=today.slice(0,7),moIn=R.filter(r=>r.d.startsWith(mo)).reduce((a,r)=>a+r.flow,0);
  const c90=ymd(new Date(Date.now()-90*864e5)),avg=R.filter(r=>r.d>=c90).reduce((a,r)=>a+r.flow,0)/3;
  const pts=R.map(r=>({d:r.d,v:r.val,c:r.inv}));
  const srcTag=r=>r.src==='carried'?'<span class="age" title="No saved value for this day, so it carries the previous value forward plus that day’s money in or out">carried</span>':r.src==='live'?'<span class="age" title="Calculated from your latest prices">live</span>':r.src==='manual'?'<span class="age" title="You set this value yourself">manual</span>':'';
  const body=shown.map(r=>{const acts=r.acts.map(t=>{const a=S.assets[t.assetId];return`<span class="tag ${t.type}">${t.type}</span> ${esc(assetLabel(a))}`}).join(' &nbsp;');
    return`<tr class="clk" data-act="dday" data-d="${r.d}" tabindex="0" title="See every asset on this day"><td class="l">${dfmt(r.d)}${r.d===today?' <span class="age">today</span>':''} <button class="iconb" data-act="dday" data-d="${r.d}" aria-label="See assets on ${r.d}">▤ Assets</button></td><td>${money(r.open)}</td><td class="${r.flow>0?'':r.flow<0?'loss':''}">${r.flow?(r.flow>0?'+':'−')+money(Math.abs(r.flow)).replace('−',''):'<span class="faint">–</span>'}</td><td><b>${money(r.inv)}</b></td><td>${money(r.val)} ${srcTag(r)}</td><td class="${cc(r.day)}">${r.day?arr(r.day)+' '+sgn(r.day):'<span class="faint">–</span>'}</td><td class="${cc(r.total)}">${sgn(r.total)}<span class="s">${pct(r.ret)}</span></td><td>${r.div?money(r.div):'<span class="faint">–</span>'}</td><td class="l" style="white-space:normal;min-width:140px">${acts||'<span class="faint">–</span>'}</td><td class="l note-c" style="white-space:normal;min-width:150px">${esc(r.note)} <button class="iconb" data-act="note" data-d="${r.d}" aria-label="Edit ${r.d}">✎</button></td></tr>`}).join('');
  return`${hasSample()?`<div class="banner"><b>Example lines.</b> These rows come from made-up sample transactions so you can see how the log works. <button class="btn alt" data-act="unsample">Remove example data</button></div>`:''}
  <section class="card"><div class="row"><div><h2>Daily log</h2><p class="sub" style="margin:0">Each day starts from the day before. Add that day’s deposits, withdrawals or trades and the closing numbers update themselves. Cash is left out because it is not invested money.</p></div><span class="sp"></span><div class="seg"><button data-act="dview" data-m="total" aria-pressed="${!cv}">Total</button><button data-act="dview" data-m="class" aria-pressed="${cv}">By class</button></div><button class="btn" data-act="add">+ Add today’s entry</button></div>
  <div class="kpis" style="margin:14px 0">${kpi('Net invested',money(last.inv),'money in minus money out')}${kpi('Value now',money(last.val),money(last.val,other(S.settings.cur)))}${kpi('Total P/L',sgn(last.total),pct(last.ret)+' on invested',cc(last.total))}${kpi('Invested this month',(moIn<0?'−':'')+money(Math.abs(moIn)).replace('−',''),'sum of this month’s buys and sales')}${kpi('Average per month',(avg<0?'−':'')+money(Math.abs(avg)).replace('−',''),'over the last 3 months')}</div>
  ${lineChart('dl',pts)}</section>
  ${cv?`<section class="card" style="margin-top:14px"><h2>Value by class, day by day</h2><p class="sub">Same layout as your Tracker tab, including cash. Shown in ${S.settings.cur}.</p>${classTable(C)}</section>`:`<section class="card" style="margin-top:14px"><div class="row" style="margin-bottom:8px"><div><h2>Day by day</h2><p class="sub" style="margin:0">Opening + money in/out = closing invested. Value is your saved or live total; days without one carry the previous value forward.</p></div><span class="sp"></span>${hidden?`<button class="btn alt" data-act="quiet">${UI.quiet?'Hide':'Show'} quiet days (${hidden})</button>`:''}<button class="btn alt" data-act="snap">Save today’s value</button></div>
  <div class="tw"><table><thead><tr><th class="l">Date</th><th>Opening invested</th><th>In / out</th><th>Closing invested</th><th>Value</th><th>Day P/L</th><th>Total P/L</th><th>Dividends</th><th class="l">Activity</th><th class="l">Note</th></tr></thead><tbody>${body}</tbody></table></div>${allShown.length>shown.length?`<div class="row" style="margin-top:8px"><button class="btn alt" data-act="dmore">Show older (${allShown.length-shown.length} more)</button></div>`:''}</section>`}`}
function vHoldings(C){
  if(!C.rows.length)return vEmpty();
  const P=C.rows.filter(r=>!r.a.mode),A=C.rows.filter(r=>r.a.mode==='balance'),n=P.filter(r=>r.qty>0).length;
  return`${priceTools()}<section class="card"><div class="row" style="margin-bottom:8px"><div><h2>Stocks, ETFs and coins</h2><p class="sub" style="margin:0">${n} position${n===1?'':'s'} · average buy price against latest price, in ${S.settings.cur} with ${other(S.settings.cur)} beneath</p></div><span class="sp"></span><button class="btn alt" data-act="add">+ Add</button></div>${holdingsTable(P,null,true)||'<div class="empty small">No stock positions yet.</div>'}</section>
  ${A.length?`<section class="card" style="margin-top:14px"><h2>Accounts and funds</h2><p class="sub">ASB, gold, unit trusts, money market, cash and the like. Profit is balance plus withdrawals minus deposits.</p>${balanceTable(A,true)}</section>`:''}`}
function vHistory(C){
  const ids=Object.keys(S.hist).filter(id=>S.assets[id]&&!S.assets[id].mode&&Object.keys(S.hist[id]).length);
  if(!ids.length)return`<div class="card empty"><h2>Price history</h2><p>It fills in by itself: every day you open Ledger and refresh prices, each holding’s price is saved. Your imported history shows here too.</p></div>`;
  const as=ids.map(id=>S.assets[id]).sort((a,b)=>a.symbol.localeCompare(b.symbol)),held=id=>C.rows.find(r=>r.a.id===id&&r.qty>0);
  const sel=S.assets[UI.hsel]&&S.hist[UI.hsel]?UI.hsel:(as.find(a=>held(a.id))||as[0]).id,m=UI.hm||'price',a0=S.assets[sel];
  const qmap={};as.forEach(a=>{const ev=C.txs.filter(t=>t.assetId===a.id&&(t.type==='buy'||t.type==='sell'||t.type==='split')),f=[];let q=0;ev.forEach(t=>{if(t.type==='buy')q+=t.qty;else if(t.type==='sell')q=Math.max(0,q-t.qty);else q*=t.ratio||1;f.push([t.date,q])});qmap[a.id]=d=>{let r=0;for(const[x,y]of f){if(x<=d)r=y;else break}return r}});
  const dset=new Set();as.forEach(a=>Object.keys(S.hist[a.id]).forEach(d=>dset.add(d)));const ds=[...dset].sort().reverse(),lim=UI.hlim||120;
  const hs=S.hist[sel],pts=Object.keys(hs).sort().map(d=>({d,v:hs[d]}));
  const cell=(a,d)=>{const p=S.hist[a.id][d];if(p==null)return'<span class="faint">–</span>';const q=qmap[a.id](d);if(m==='price')return nat(p,a.currency);if(m==='qty')return q?qf(q):'<span class="faint">–</span>';return q?money(p*q*(a.currency==='MYR'?1:fx())):'<span class="faint">–</span>'};
  return`<section class="card"><div class="row" style="margin-bottom:8px"><div><h2>Price history</h2><p class="sub" style="margin:0">One saved price per holding per day, so you can look back at what it was.</p></div><span class="sp"></span><select id="hsel" aria-label="Asset for chart" style="border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:8px 11px">${as.map(a=>`<option value="${esc(a.id)}"${a.id===sel?' selected':''}>${esc(a.symbol)}${a.name?' · '+esc(a.name):''}</option>`).join('')}</select><button class="btn alt" data-act="histcsv">Download .csv</button></div>${simpleLine('hp',pts,a0.symbol+' price',v=>nat(v,a0.currency))}</section>
  <section class="card" style="margin-top:14px"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">Day by day</h2><span class="sp"></span><div class="seg"><button data-act="hm" data-m="price" aria-pressed="${m==='price'}">Price</button><button data-act="hm" data-m="value" aria-pressed="${m==='value'}">Value</button><button data-act="hm" data-m="qty" aria-pressed="${m==='qty'}">Quantity</button></div></div><div class="tw"><table><thead><tr><th class="l">Date</th>${as.map(a=>`<th>${esc(a.symbol)}</th>`).join('')}</tr></thead><tbody>${ds.slice(0,lim).map(d=>`<tr><td class="l">${dfmt(d)}</td>${as.map(a=>`<td>${cell(a,d)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${ds.length>lim?`<div class="row" style="margin-top:8px"><button class="btn alt" data-act="hmore">Show older (${ds.length-lim} more)</button></div>`:''}</section>`}
function histCsv(){const rows=[['Date','Symbol','Currency','Price']];Object.entries(S.hist).forEach(([id,h])=>{const a=S.assets[id];if(!a||a.mode)return;Object.keys(h).sort().forEach(d=>rows.push([d,a.symbol,a.currency,h[d]]))});return rows.map(r=>r.map(csvc).join(',')).join('\n')}
function divList(C){return C.txs.filter(t=>t.type==='dividend').map(t=>{const a=S.assets[t.assetId];if(!a)return null;const f=a.currency==='MYR'?1:(t.fx>0?t.fx:rate(a.currency));return{t,a,cls:a.class,myr:(t.amount||0)*f,how:a.mode==='balance'?(t.reinv===false?'Paid out':'Reinvested'):'Cash'}}).filter(Boolean).reverse()}
function vDividends(C){
  if(!C.rows.length)return vEmpty();
  const all=divList(C),cut=ymd(new Date(Date.now()-365*864e5)),cl=UI.dcls||'all',per=UI.dper||'all',lim=UI.dlim||40;
  const inCls=x=>cl==='all'||x.cls===cl,list0=all.filter(inCls);
  const years=[...new Set(all.map(x=>x.t.date.slice(0,4)))].sort().reverse();
  const inPer=x=>per==='all'||(per==='12m'?x.t.date>=cut:x.t.date.startsWith(per));
  const list=list0.filter(inPer),sum=a=>a.reduce((s,x)=>s+x.myr,0);
  const s12=sum(list0.filter(x=>x.t.date>=cut)),sAll=sum(list0),sPer=sum(list);
  const rowsC=C.rows.filter(r=>r.a.mode!=='funding'&&(cl==='all'||r.a.class===cl)&&!r.a.cash),cost=rowsC.reduce((s,r)=>s+r.costMYR,0);
  const byM={};list0.forEach(x=>{const k=x.t.date.slice(0,7);byM[k]=(byM[k]||0)+x.myr});
  const perLabel=per==='all'?'All time':per==='12m'?'Last 12 months':per;
  const classes=Object.keys(CLS).filter(k=>k!=='cash'&&(C.rows.some(r=>r.a.class===k&&r.a.mode!=='funding')||all.some(x=>x.cls===k)));
  const chips=`<div class="seg" style="flex-wrap:wrap">${[['all','All classes'],...classes.map(k=>[k,CLS[k].short])].map(([k,l])=>`<button data-act="dcls" data-k="${k}" aria-pressed="${cl===k}">${esc(l)}</button>`).join('')}</div>`;
  const byCls=classes.map(k=>{const x=all.filter(y=>y.cls===k);return{k,y12:sum(x.filter(y=>y.t.date>=cut)),all:sum(x),n:x.length}}).filter(r=>r.n);
  const hold={};list.forEach(x=>{(hold[x.a.id]=hold[x.a.id]||{a:x.a,sum:0,last:''}).sum+=x.myr;if(x.t.date>hold[x.a.id].last)hold[x.a.id].last=x.t.date});
  const allBy={};list0.forEach(x=>allBy[x.a.id]=(allBy[x.a.id]||0)+x.myr);
  const hrows=Object.values(hold).sort((p,q)=>q.sum-p.sum);
  const rr=C.rows.reduce((m,r)=>(m[r.a.id]=r,m),{});
  return`<section class="card"><div class="row" style="margin-bottom:10px"><div><h2>Dividend income</h2><p class="sub" style="margin:0">Dividends, distributions and payouts from every class, shown in ${S.settings.cur}. Positions pay cash. Accounts (ASNB, unit trust, robo…) can be reinvested or paid out.</p></div></div>
  ${chips}
  <div class="row" style="margin:12px 0 0"><label class="faint" style="font-size:12px" for="dper">Period</label><select id="dper" data-dper style="max-width:180px"><option value="all"${per==='all'?' selected':''}>All time</option><option value="12m"${per==='12m'?' selected':''}>Last 12 months</option>${years.map(y=>`<option value="${y}"${per===y?' selected':''}>${y}</option>`).join('')}</select></div>
  <div class="kpis" style="margin-top:12px">${kpi(perLabel,money(sPer),money(sPer,other(S.settings.cur)))}${kpi('Last 12 months',money(s12),money(s12,other(S.settings.cur)))}${kpi('Per month (avg, 12m)',money(s12/12))}${kpi('Yield on cost',cost>0?nf(s12/cost*100,2)+'%':'–','12-month payouts ÷ net cost')}${kpi('All time',money(sAll),all.filter(inCls).length+' payouts')}</div>
  <div style="margin-top:14px">${list0.length?monthBars(byM):''}</div></section>
  ${cl==='all'&&byCls.length?`<section class="card" style="margin-top:14px"><h2>By class</h2><div class="tw"><table><thead><tr><th class="l">Class</th><th>Last 12 months</th><th>All time</th><th>Payouts</th></tr></thead><tbody>${byCls.map(r=>`<tr class="clk" data-act="dcls" data-k="${r.k}"><td class="l"><span class="dot" style="background:var(${CLS[r.k].v})"></span> ${esc(CLS[r.k].label)}</td><td>${money(r.y12)}</td><td>${money(r.all)}</td><td>${r.n}</td></tr>`).join('')}</tbody></table></div></section>`:''}
  <section class="card" style="margin-top:14px"><h2>By holding</h2>${hrows.length?`<div class="tw"><table><thead><tr><th class="l">Asset</th><th>${esc(perLabel)}</th><th>${per==='all'?'Last 12 months':'All time'}</th><th>Yield on cost</th><th>Last payout</th></tr></thead><tbody>${hrows.map(h=>{const r=rr[h.a.id];return`<tr class="clk" data-act="asset" data-id="${esc(h.a.id)}"><td><span class="sym">${esc(h.a.symbol)}</span> <span class="tag">${esc(CLS[h.a.class].short)}</span><div class="nm">${esc(h.a.name||'')}</div></td><td>${money(h.sum)}</td><td>${per==='all'?money((rr[h.a.id]||{}).div12MYR||0):money(allBy[h.a.id]||0)}</td><td>${r&&r.qty>0?nf(r.yoc*100,2)+'%':'<span class="faint">closed</span>'}</td><td>${dfmt(h.last)}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty small">No dividends here yet. Choose <b>+ Record dividend</b> when one is paid.</div>'}</section>
  <section class="card" style="margin-top:14px"><div class="row" style="margin-bottom:8px"><h2 style="margin:0">Every payout</h2><span class="sp"></span><button class="btn alt" data-act="dcsv">Download CSV</button></div>${list.length?`<div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Asset</th><th class="l">Class</th><th>Amount</th><th>In ${S.settings.cur}</th><th class="l">What happened</th><th class="l">Note</th><th></th></tr></thead><tbody>${list.slice(0,lim).map(x=>`<tr><td class="l">${dfmt(x.t.date)}</td><td class="l">${esc(assetLabel(x.a))}</td><td class="l"><span class="tag">${esc(CLS[x.cls].short)}</span></td><td>${nat(x.t.amount||0,x.a.currency)}</td><td>${money(x.myr)}</td><td class="l">${x.how}</td><td class="l note-c">${esc(x.t.note||'')}</td><td><button class="iconb" data-act="edit" data-id="${esc(x.t.id)}" aria-label="Edit">✎</button><button class="iconb" data-act="deltx" data-id="${esc(x.t.id)}" aria-label="Delete">✕</button></td></tr>`).join('')}</tbody></table></div>${list.length>lim?`<div class="row" style="margin-top:8px"><button class="btn alt" data-act="pmore">Show older</button></div>`:''}`:'<div class="empty small">Nothing in this selection.</div>'}</section>
  <div class="row" style="margin-top:14px"><button class="btn" data-act="add" data-type="dividend"${cl!=='all'?` data-cls="${cl}"`:''}>+ Record dividend</button></div>`}
function vLedger(C){
  if(!C.rows.length)return vEmpty();
  const list=C.txs.slice().reverse();
  return`<section class="card"><div class="row" style="margin-bottom:10px"><div><h2>Ledger</h2><p class="sub" style="margin:0">Every buy, sell, dividend, split, deposit and withdrawal. The other tabs are calculated from this list.</p></div><span class="sp"></span><input id="lf" type="search" placeholder="Filter by symbol or note" aria-label="Filter ledger" style="border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:8px 11px;min-width:190px"></div><div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Type</th><th class="l">Asset</th><th>Qty</th><th>Price</th><th>Fee</th><th>Total</th><th class="l">Note</th><th></th></tr></thead><tbody id="lb">${list.map(t=>{const a=S.assets[t.assetId]||{symbol:'?',currency:'MYR'},cu=a.currency;const fl=t.type==='deposit'||t.type==='withdraw'||t.type==='dividend',total=fl?t.amount:t.type==='split'?0:t.qty*t.price;return`<tr data-q="${esc((a.symbol+' '+(a.name||'')+' '+(t.note||'')+' '+(t.platform||'')+' '+t.type).toLowerCase())}"><td class="l">${dfmt(t.date)}</td><td class="l"><span class="tag ${t.type}">${t.type}</span></td><td class="l"><span class="sym">${esc(assetLabel(a))}</span></td><td>${fl||t.type==='split'?(t.type==='split'?'×'+t.ratio:''):qf(t.qty)}</td><td>${fl||t.type==='split'?'':nat(t.price,cu,cu==='MYR'?3:2)}</td><td>${t.fee?nat(t.fee,cu):''}</td><td>${t.type==='split'?'':nat(total,cu)}</td><td class="l note-c">${esc((t.platform?t.platform+' · ':'')+(t.note||''))}</td><td><button class="iconb" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit transaction">✎</button><button class="iconb" data-act="deltx" data-id="${esc(t.id)}" aria-label="Delete transaction">✕</button></td></tr>`}).join('')}</tbody></table></div></section>`}

/* ---------- transaction form ---------- */
const field=(id,label,inner,cls)=>`<div class="fld ${cls||''}" id="${id}-w"><label for="${id}">${label}</label>${inner}</div>`;
function openTx(init){
  init=init||{};const t=init.id?S.tx[init.id]:null;
  const fid=init.fund?init.fund+'-funding':null,virt=fid&&!S.assets[fid]?{id:fid,symbol:'Funding',name:'Deposits & withdrawals',class:init.fund,currency:'MYR',mode:'funding'}:null;
  const all=Object.values(S.assets).concat(virt?[virt]:[]).sort((a,b)=>a.symbol.localeCompare(b.symbol));
  const find=id=>S.assets[id]||(virt&&virt.id===id?virt:null);
  let sel=t?t.assetId:(init.assetId||fid||null);
  if(!sel){const want=init.type==='deposit'||init.type==='withdraw'||(init.type==='dividend'&&init.cls&&CLS[init.cls].kind==='acct');const c=all.filter(a=>(!init.cls||a.class===init.cls)&&(want?a.mode:!a.mode)&&!(init.cls&&!want&&a.mode));sel=init.new||(init.cls&&!c.length)||!all.length?'__new':(c[0]||all.find(a=>!a.mode)||all[0]).id}
  const opts=Object.keys(CLS).map(k=>{const l=all.filter(a=>a.class===k);return l.length?`<optgroup label="${esc(CLS[k].label)}">${l.map(a=>`<option value="${esc(a.id)}"${a.id===sel?' selected':''}>${esc(assetLabel(a))}${a.mode==='funding'?'':' · '+esc(a.name||'')}</option>`).join('')}</optgroup>`:''}).join('');
  const cls0=init.cls||(find(sel)||{}).class||'us',kind0=init.new==='account'||(init.cls&&CLS[init.cls].kind==='acct'&&!(init.type==='buy'))?'account':'holding';
  let type=t?t.type:(init.type||null);
  openSheet(t?'Edit entry':'Add entry',`
  <div class="seg full" id="f-type"></div>
  ${field('f-asset','Asset or account',`<select id="f-asset">${opts}<option value="__new"${sel==='__new'?' selected':''}>＋ New…</option></select>`)}
  <div id="f-newbox" hidden>
    <div class="f2">${field('f-kind','Kind',`<select id="f-kind"><option value="holding"${kind0==='holding'?' selected':''}>Holding (quantity × price)</option><option value="account"${kind0==='account'?' selected':''}>Account (deposits, withdrawals, balance)</option></select>`)}${field('f-class','Class',`<select id="f-class">${Object.keys(CLS).map(k=>`<option value="${k}"${k===cls0?' selected':''}>${esc(CLS[k].label)}</option>`).join('')}</select>`)}</div>
    <div class="f2">${field('f-cur','Currency',`<select id="f-cur">${ccys().map(c=>`<option>${c}</option>`).join('')}</select>`)}${field('f-sym','Symbol or name',`<input id="f-sym" maxlength="20" placeholder="AAPL, ASB 2, Gold…" autocomplete="off">`)}</div>
    ${field('f-name','Full name',`<input id="f-name" maxlength="60" placeholder="Optional" autocomplete="off">`)}
    ${field('f-bal','Current balance (optional)',`<input id="f-bal" inputmode="decimal" placeholder="Leave empty to start from your first deposit">`,'acct-only')}
  </div>
  <div class="f2">${field('f-date','Date',`<input id="f-date" type="date" value="${esc(t?t.date:ymd())}" max="${ymd()}">`)}${field('f-fx','Rate to MYR on that day (1 unit of the currency = ? MYR)',`<input id="f-fx" inputmode="decimal" value="${t&&t.fx?t.fx:S.settings.fx}">`)}</div>
  <div id="f-trade" class="f3">${field('f-qty','Quantity',`<input id="f-qty" inputmode="decimal" value="${t&&t.qty!=null?t.qty:''}" placeholder="0">`)}${field('f-price','Price per unit',`<input id="f-price" inputmode="decimal" value="${t&&t.price!=null?t.price:''}" placeholder="0.00">`)}${field('f-fee','Fees',`<input id="f-fee" inputmode="decimal" value="${t&&t.fee&&t.type!=='deposit'&&t.type!=='withdraw'?t.fee:''}" placeholder="0.00">`)}</div>
  <div id="f-divbox" hidden>${field('f-amt','Dividend or payout received (total, in the asset’s currency)',`<input id="f-amt" inputmode="decimal" value="${t&&t.type==='dividend'?t.amount:''}" placeholder="0.00">`)}<div id="f-reinv-w">${field('f-reinv','What happened to it?',`<select id="f-reinv"><option value="inc"${t&&t.reinv!==false?' selected':''}>Added to the balance, and the balance already includes it</option><option value="add">Added to the balance, so add it to the balance now</option><option value="out"${t&&t.reinv===false?' selected':''}>Paid out to me (not in the balance)</option></select>`)}</div></div>
  <div id="f-splitbox" hidden>${field('f-ratio','Split ratio (new shares for each old one, e.g. 20 for 20-for-1)',`<input id="f-ratio" inputmode="decimal" value="${t&&t.ratio?t.ratio:''}" placeholder="2">`)}</div>
  <div id="f-flowbox" hidden><div class="f2">${field('f-famt','Amount (total paid in or received, fees included)',`<input id="f-famt" inputmode="decimal" value="${t&&(t.type==='deposit'||t.type==='withdraw')?t.amount:''}" placeholder="0.00">`)}${field('f-ffee','Of which fees',`<input id="f-ffee" inputmode="decimal" value="${t&&(t.type==='deposit'||t.type==='withdraw')&&t.fee?t.fee:''}" placeholder="0.00">`)}</div>${field('f-plat','Platform',`<input id="f-plat" list="plats" maxlength="40" value="${esc(t&&t.platform||'')}" placeholder="WeBull, Luno, Versa…" autocomplete="off"><datalist id="plats">${[...new Set(Object.values(S.tx).map(x=>x.platform).filter(Boolean))].map(p=>`<option value="${esc(p)}">`).join('')}</datalist>`)}<label class="chk" id="f-adj-w" style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0 10px"><input type="checkbox" id="f-adj" checked> Also change the account balance by this amount</label></div>
  ${field('f-note','Note',`<input id="f-note" maxlength="200" value="${esc(t?t.note||'':'')}" placeholder="Optional">`)}
  <div class="hint" id="f-prev"></div><div class="err" id="f-err" role="alert"></div>
  <div class="row"><button class="btn" id="f-save">${t?'Save changes':'Save'}</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  const g=id=>$('#'+id),isNew=()=>g('f-asset').value==='__new';
  const modeNow=()=>isNew()?(g('f-kind').value==='account'?'balance':''):((find(g('f-asset').value)||{}).mode||'');
  const curOf=()=>isNew()?g('f-cur').value:((find(g('f-asset').value)||{}).currency||'MYR');
  const typesFor=()=>modeNow()?['deposit','withdraw','dividend']:['buy','sell','dividend','split'];
  let lc=null;const upd=()=>{const nw=isNew(),c=curOf(),ts=typesFor();if(!ts.includes(type))type=ts.includes(init.type)?init.type:ts[0];
    g('f-newbox').hidden=!nw;$$('.acct-only').forEach(e=>e.hidden=g('f-kind').value!=='account');g('f-fx-w').hidden=c==='MYR';if(lc!==c){lc=c;if(!t&&c!=='MYR')g('f-fx').value=rate(c)}
    $('#f-type').innerHTML=ts.map(k=>`<button data-ty="${k}" aria-pressed="${k===type}">${k[0].toUpperCase()+k.slice(1)}</button>`).join('');
    $$('#f-type button').forEach(b=>b.onclick=()=>{type=b.dataset.ty;upd()});
    const fl=type==='deposit'||type==='withdraw';g('f-trade').hidden=!(type==='buy'||type==='sell');g('f-divbox').hidden=type!=='dividend';g('f-reinv-w').hidden=modeNow()!=='balance';g('f-splitbox').hidden=type!=='split';g('f-flowbox').hidden=!fl;g('f-adj-w').hidden=!(fl&&(isNew()||modeNow()==='balance')&&!t);
    let s='';if(type==='dividend'){const a=num(g('f-amt').value);if(a>0)s=`Total ${nat(a,c)}${c!=='MYR'?` ≈ ${money(a*(num(g('f-fx').value)||rate(c)),'MYR')}`:''}`}
    else if(fl){const a=num(g('f-famt').value);if(a>0)s=`${type==='deposit'?'Money in':'Money out'} ${nat(a,c)}${c!=='MYR'?` ≈ ${money(a*(num(g('f-fx').value)||rate(c)),'MYR')}`:''}`}
    else if(type==='buy'||type==='sell'){const q=num(g('f-qty').value),p=num(g('f-price').value),f=num(g('f-fee').value)||0;if(q>0&&p>=0){const tt=q*p+(type==='buy'?f:-f);s=`${type==='buy'?'Total cost':'Net proceeds'} ${nat(tt,c,2)}${c!=='MYR'?` ≈ ${money(tt*(num(g('f-fx').value)||rate(c)),'MYR')}`:''}`}}
    g('f-prev').textContent=s};
  g('f-class').onchange=()=>{g('f-cur').value=CLS[g('f-class').value].cur;upd()};
  g('f-kind').onchange=()=>{if(g('f-kind').value==='account')g('f-cur').value='MYR';else g('f-cur').value=CLS[g('f-class').value].cur;upd()};
  ['f-asset','f-cur','f-qty','f-price','f-fee','f-amt','f-fx','f-famt'].forEach(i=>g(i).addEventListener('input',upd));g('f-asset').onchange=upd;
  g('f-cur').value=kind0==='account'?'MYR':CLS[cls0].cur;upd();
  g('f-save').onclick=()=>{
    const err=m=>{g('f-err').textContent=m;return null};
    const date=g('f-date').value;if(!/^\d{4}-\d\d-\d\d$/.test(date))return err('Choose a date.');
    let a;const nw=isNew(),md=modeNow();
    if(nw){const s=g('f-sym').value.trim();if(!s)return err('Enter a symbol or name for the new asset.');const cl=g('f-class').value,sy=md?s:s.toUpperCase(),id=aid(cl,sy);a=S.assets[id]?{...S.assets[id]}:{id,symbol:sy,name:g('f-name').value.trim(),class:cl,currency:g('f-cur').value};if(md&&!S.assets[id]){a.mode='balance';const b=num(g('f-bal').value);if(b>=0&&g('f-bal').value.trim()!==''){a.price=b;a.priceAt=Date.now()}}}
    else{const x=find(g('f-asset').value);a=x?{...x}:null;delete (a||{}).virtual}
    if(!a||!a.id)return err('Choose an asset.');
    const o={id:t?t.id:uid(),assetId:a.id,type,date,note:g('f-note').value.trim(),ts:t?t.ts:Date.now()};
    if(a.currency!=='MYR'){const f=num(g('f-fx').value);if(!(f>0))return err('Enter the '+a.currency+'→MYR rate.');o.fx=f}
    if(type==='dividend'){const am=num(g('f-amt').value);if(!(am>0))return err('Enter the dividend amount.');o.amount=am;if(a.mode==='balance'||(nw&&md==='balance')){const m=g('f-reinv').value;o.reinv=m!=='out';if(m==='add'&&!t){a.price=(a.price||0)+am;a.priceAt=Date.now()}}}
    else if(type==='split'){const r=num(g('f-ratio').value);if(!(r>0))return err('Enter the split ratio.');o.ratio=r}
    else if(type==='deposit'||type==='withdraw'){const am=num(g('f-famt').value),fe=num(g('f-ffee').value)||0;if(!(am>0))return err('Enter the amount.');if(fe<0)return err('Fees cannot be negative.');o.amount=am;if(fe)o.fee=fe;const pl=g('f-plat').value.trim();if(pl)o.platform=pl;
      if(!t&&a.mode==='balance'&&g('f-adj').checked&&!(a.price>0&&nw&&g('f-bal').value.trim()!=='')){a.price=Math.max(0,(a.price||0)+(type==='deposit'?am:-am));a.priceAt=Date.now()}}
    else{const q=num(g('f-qty').value),p=num(g('f-price').value),f=num(g('f-fee').value)||0;if(!(q>0))return err('Quantity must be more than zero.');if(!(p>=0))return err('Enter the price per unit.');if(f<0)return err('Fees cannot be negative.');o.qty=q;o.price=p;if(f)o.fee=f;
      if(type==='sell'){const held=(compute().rows.find(r=>r.a.id===a.id)||{qty:0}).qty+((t&&t.assetId===a.id&&t.type==='sell')?t.qty:0);if(q>held+1e-9)return err(`You only hold ${qf(held)} of ${a.symbol}.`)}
      if(!(a.price>0)){a.price=p;a.priceAt=new Date(date+'T12:00:00').getTime()}}
    if(a.class==='cash'&&a.mode==='balance')a.cash=true;if(!S.assets[a.id]||JSON.stringify(S.assets[a.id])!==JSON.stringify(a))putAsset(a);
    putTx(o);closeSheet();toast(t?'Entry updated':'Entry saved')};
}

/* ---------- asset detail, price, paste, notes ---------- */
function openAsset(id){
  const C=compute(),r=C.rows.find(x=>x.a.id===id);if(!r)return;const a=r.a,cu=a.currency,bal=a.mode==='balance',fnd=a.mode==='funding';
  const list=r.txs.slice().reverse(),row=t=>{const fl=t.type==='deposit'||t.type==='withdraw'||t.type==='dividend',sp=t.type==='split';return`<tr><td class="l">${dfmt(t.date)}</td><td class="l"><span class="tag ${t.type}">${t.type}</span>${t.type==='dividend'&&bal?' <span class="nm">'+(t.reinv===false?'paid out':'reinvested')+'</span>':''}${t.platform?' <span class="nm">'+esc(t.platform)+'</span>':''}</td><td>${fl||sp?(sp?'×'+t.ratio:''):qf(t.qty)}</td><td>${fl||sp?'':nat(t.price,cu,cu==='MYR'?3:2)}</td><td>${sp?'':nat(fl?t.amount:t.qty*t.price,cu)}</td><td><button class="iconb" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit">✎</button></td></tr>`};
  const h=S.hist[a.id],pts=h&&!fnd?Object.keys(h).sort().map(d=>({d,v:h[d]})):[];
  const kp=bal||fnd?`${bal?kpi('Balance',money(r.valueMYR),money(r.valueMYR,other(S.settings.cur))):''}${kpi('Deposited',nat(r.dep,cu),'withdrawn '+nat(r.wd,cu))}${a.cash?'':kpi('Net invested',money(r.costMYR),money(r.costMYR,other(S.settings.cur)))}${bal&&!a.cash?kpi('Profit / loss',sgn(r.unrealMYR+r.divPLMYR),(r.costMYR>0?pct((r.unrealMYR+r.divPLMYR)/r.costMYR)+' · ':'')+sgnO(r.unrealMYR+r.divPLMYR),cc(r.unrealMYR+r.divPLMYR)):''}${bal&&r.divMYR>0?kpi('Dividends',money(r.divMYR),'all time'):''}`:
  `${kpi('Holding',qf(r.qty),CLS[a.class].short)}${kpi('Value',money(r.valueMYR),money(r.valueMYR,other(S.settings.cur)))}${kpi('Average buy price',nat(r.avg,cu,cu==='MYR'?3:2),'cost '+money(r.costMYR))}${kpi('Latest price',nat(r.price,cu,cu==='MYR'?3:2),a.priceAt?'updated '+(ageDays(a)<=0?'today':ageDays(a)+' days ago'):'not dated')}${kpi('Unrealised',sgn(r.unrealMYR),pct(r.pct)+(cu==='MYR'?'':' incl. FX'),cc(r.unrealMYR))}${cu==='MYR'?'':kpi('Price-only P/L',nat(r.unreal,cu),'before currency moves',cc(r.unreal))}${kpi('Realised',sgn(r.realizedMYR),'from sales',cc(r.realizedMYR))}${kpi('Dividends',money(r.divMYR),r.qty>0?nf(r.yoc*100,2)+'% yield on cost (12m)':'')}`;
  const btns=bal||fnd?`<button class="btn" data-act="add" data-asset="${esc(a.id)}" data-type="deposit">Deposit</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="withdraw">Withdraw</button>${bal?`<button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="dividend">Dividend</button><button class="btn alt" data-act="price" data-id="${esc(a.id)}">Update balance</button>`:''}`:
  `<button class="btn" data-act="add" data-asset="${esc(a.id)}" data-type="buy">Buy more</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="sell">Sell</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="dividend">Dividend</button><button class="btn alt" data-act="add" data-asset="${esc(a.id)}" data-type="split">Split</button><button class="btn alt" data-act="price" data-id="${esc(a.id)}">Set price</button>`;
  openSheet(assetLabel(a)+(a.name&&!fnd?' · '+a.name:''),`
  <div class="stat-grid">${kp}</div>
  <div class="row" style="margin-bottom:14px">${btns}</div>
  ${pts.length>1?`<p class="sub" style="margin:0 0 4px">${bal?'Balance':'Price'} history</p>${simpleLine('as',pts,bal?'Balance':'Price',v=>nat(v,cu))}<div class="sep"></div>`:''}
  <div class="tw"><table><thead><tr><th class="l">Date</th><th class="l">Type</th><th>Qty</th><th>Price</th><th>Total</th><th></th></tr></thead><tbody>${list.map(row).join('')||'<tr><td colspan="6" class="faint">No entries.</td></tr>'}</tbody></table></div>
  <div class="sep"></div><button class="btn danger" id="a-del">Delete this ${bal||fnd?'account':'asset'} and its history</button>`);
  let armed=false;$('#a-del').onclick=function(){if(!armed){armed=true;this.textContent='Click again to confirm. This cannot be undone.';setTimeout(()=>{armed=false;if(this.isConnected)this.textContent='Delete this asset and its history'},4000)}else{delAsset(a.id);delete S.hist[a.id];closeSheet();toast('Deleted')}}}
function openPrice(id){
  const a=S.assets[id];if(!a)return;
  const bl=a.mode==='balance';openSheet((bl?'Update balance · ':'Set price · ')+a.symbol,`<p class="sub">Currently ${a.price>0?nat(a.price,a.currency,4):'not set'}${a.priceAt?' · updated '+dfmt(ymd(new Date(a.priceAt))):''}.</p>${field('p-v',bl?'Current balance ('+a.currency+')':'Latest price per unit ('+a.currency+')',`<input id="p-v" inputmode="decimal" value="${a.price>0?a.price:''}" autofocus>`)}${bl||a.class==='crypto'?'':field('p-q','Lookup symbol for the price provider (optional)',`<input id="p-q" value="${esc(a.qsym||'')}" placeholder="${esc(a.symbol)}  ·  e.g. 1155.KL or XKLS:1155" autocomplete="off">`)}<div class="err" id="p-err"></div><div class="row"><button class="btn" id="p-save">Save price</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  const go=()=>{const v=num($('#p-v').value);if(!(v>=0)){$('#p-err').textContent='Enter a valid number.';return}setPrice(a.id,v);const qe=$('#p-q');if(qe){const q=qe.value.trim(),b=S.assets[a.id];if((b.qsym||'')!==q){const n={...b};if(q)n.qsym=q;else delete n.qsym;putAsset(n)}}closeSheet();toast(bl?'Balance saved':'Price saved')};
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


const CG={ALGO:'algorand',CRO:'crypto-com-chain',VET:'vechain',BAT:'basic-attention-token',XLM:'stellar',ATOM:'cosmos',XTZ:'tezos',FET:'fetch-ai',CAKE:'pancakeswap-token',MATIC:'matic-network',XEM:'nem','1INCH':'1inch',ONE:'harmony',HBAR:'hedera-hashgraph',COTI:'coti',ICX:'icon',BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',BNB:'binancecoin',DOGE:'dogecoin',ADA:'cardano',USDT:'tether',USDC:'usd-coin',DOT:'polkadot',LTC:'litecoin',AVAX:'avalanche-2',TRX:'tron',LINK:'chainlink'};
async function finnhubQuote(sym){
  const r=await fetch('https://finnhub.io/api/v1/quote?symbol='+encodeURIComponent(sym)+'&token='+encodeURIComponent(cfg.finnhubKey));
  if(r.status===401||r.status===403)throw new Error('key');
  if(r.status===429)throw new Error('limit');
  if(!r.ok)throw new Error('http');
  const j=await r.json();return j&&j.c>0?{p:j.c,prev:j.pc>0?j.pc:0}:null}

const PROVIDERS={finnhub:'Finnhub',alphavantage:'Alpha Vantage',twelvedata:'Twelve Data',fmp:'Financial Modeling Prep',sheet:'Google Sheet (GOOGLEFINANCE)',custom:'Custom URL'};
const dig=(o,p)=>String(p||'').split('.').filter(Boolean).reduce((x,k)=>x==null?x:x[/^\d+$/.test(k)?+k:k],o);
const qsym=a=>String(a.qsym||a.symbol).trim();
const provKey=p=>p==='finnhub'?cfg.finnhubKey:((cfg.keys||{})[p]||'');
const provNeeds=p=>p==='sheet'?!cfg.sheetUrl:p==='custom'?!cfg.customUrl:!provKey(p);
async function getJ(url){const r=await fetch(url);if(r.status===401||r.status===403)throw new Error('key');if(r.status===429)throw new Error('limit');if(!r.ok)throw new Error('http');return r.json()}
function parseCsv(t){const m={};t.split(/\r?\n/).forEach(l=>{const c=l.match(/("([^"]*)"|[^,]*)(,|$)/g);if(!c)return;const v=l.split(',').map(x=>x.replace(/^"|"$/g,'').trim());const p=num(v[1]);if(v[0]&&p>0)m[v[0].toUpperCase().replace(/^[A-Z]+:/,'')]={p,prev:num(v[2])>0?num(v[2]):0}});return m}
let sheetCache=null;
async function sheetTable(force){if(sheetCache&&!force)return sheetCache;const r=await fetch(cfg.sheetUrl);if(!r.ok)throw new Error('http');sheetCache=parseCsv(await r.text());return sheetCache}
async function providerQuote(a){
  const p=cfg.provider||'finnhub',raw=qsym(a).toUpperCase(),s=encodeURIComponent(raw),k=encodeURIComponent(provKey(p)),pos=x=>x>0?x:0;
  if(p==='finnhub')return finnhubQuote(raw);
  if(p==='sheet'){const t=await sheetTable();return t[raw.replace(/^[A-Z]+:/,'')]||null}
  if(p==='alphavantage'){const j=await getJ('https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol='+s+'&apikey='+k);if(j.Note||j.Information)throw new Error('limit');const q=j['Global Quote']||{},pr=+q['05. price'];return pr>0?{p:pr,prev:pos(+q['08. previous close'])}:null}
  if(p==='twelvedata'){const j=await getJ('https://api.twelvedata.com/quote?symbol='+s+'&apikey='+k);if(j.code===401||j.code===403)throw new Error('key');if(j.code===429)throw new Error('limit');const pr=+j.close;return pr>0?{p:pr,prev:pos(+j.previous_close)}:null}
  if(p==='fmp'){const j=await getJ('https://financialmodelingprep.com/stable/quote?symbol='+s+'&apikey='+k);const q=Array.isArray(j)?j[0]:null;return q&&q.price>0?{p:q.price,prev:pos(+q.previousClose)}:null}
  if(p==='custom'){const u=(cfg.customUrl||'').replace(/\{symbol\}/g,s).replace(/\{key\}/g,k),j=await getJ(u),pr=+dig(j,cfg.customPath);return pr>0?{p:pr,prev:pos(+dig(j,cfg.customPrev))}:null}
  return null}
const isQuoted=a=>a.class!=='crypto'&&!a.mode&&(a.class==='us'||!!a.qsym||(cfg.provider==='sheet'));

/* ---------- automatic prices (prices.json written daily by the GitHub Action) ---------- */
function watchlist(){const C=compute();return{ccys:S.settings.ccys||[],assets:C.rows.filter(r=>!r.a.mode&&r.qty>0).map(r=>{const a=r.a,o={id:a.id,symbol:a.symbol,class:a.class,currency:a.currency};if(a.qsym)o.qsym=a.qsym;if(a.class==='crypto'&&CG[a.symbol.toUpperCase()])o.cg=CG[a.symbol.toUpperCase()];return o})}}
/* ---------- what each asset was worth on a given day ---------- */
function assetsOn(d){
  const sn=S.daily.snaps[d],fxU=sn&&sn.fx>0?sn.fx:rate('USD'),rt=c=>c==='MYR'?1:c==='USD'?fxU:rate(c);
  const tx={};Object.values(S.tx).filter(t=>t.type==='buy'||t.type==='sell'||t.type==='split').sort((x,y)=>String(x.date).localeCompare(String(y.date))||(x.ts||0)-(y.ts||0)).forEach(t=>(tx[t.assetId]=tx[t.assetId]||[]).push(t));
  const qtyAt=id=>{let q=0;for(const t of tx[id]||[]){if(t.date>d)break;if(t.type==='buy')q+=t.qty;else if(t.type==='sell')q=Math.max(0,q-t.qty);else if(t.ratio>0&&q>0)q*=t.ratio}return q};
  const out=[];
  Object.values(S.assets).forEach(a=>{if(a.mode==='funding')return;const f=rt(a.currency),h=S.hist[a.id]||{},hk=Object.keys(h).sort(),pk=lastLE(hk,d),saved=sn&&sn.a&&sn.a[a.id]!=null;
    if(sn&&sn.a&&!saved)return;
    let qty=0,price=0,note='';
    if(a.mode==='balance'){if(pk){price=h[pk];note=pk===d?'saved that day':'last saved balance, '+dfmt(pk)}else{price=a.price||0;note='current balance (no earlier one saved)'}qty=price>0?1:0}
    else{qty=qtyAt(a.id);if(!(qty>0)&&!saved)return;const near=pk&&(new Date(d)-new Date(pk))<=10*864e5;if(near){price=h[pk];note=pk===d?'price saved that day':'price from '+dfmt(pk)}else{price=a.price||0;note='latest price (none saved near this day)'}}
    let val=qty*price*f,vn=qty*price;
    if(saved){val=sn.a[a.id];vn=f>0?val/f:0;if(a.mode!=='balance'&&qty>0)price=vn/qty;note='saved that day'}
    if(!(val>0))return;out.push({a,qty,price,vn,val,note})});
  if(sn&&sn.k&&!sn.a)Object.keys(CLS).forEach(k=>{const L=out.filter(r=>r.a.class===k);if(!L.length||L.some(r=>r.a.mode!=='balance'))return;
    const want=sn.k[k]||0,est=L.reduce((x,r)=>x+r.val,0);
    if(want<1){L.forEach(r=>out.splice(out.indexOf(r),1));return}
    if(est>0){const m=want/est;L.forEach(r=>{r.val*=m;r.vn*=m;r.note=L.length>1?'share of the saved class total':'saved class total'})}});
  const byC={};out.forEach(r=>{(byC[r.a.class]=byC[r.a.class]||[]).push(r)});
  const gaps=[];if(sn&&sn.k)Object.keys(CLS).forEach(k=>{const got=(byC[k]||[]).reduce((s,r)=>s+r.val,0),want=sn.k[k]||0;if(Math.abs(want-got)>=1)gaps.push({k,diff:want-got})});
  const total=out.reduce((s,r)=>s+r.val,0),snapTotal=sn?sn.v:null;
  Object.values(byC).forEach(l=>l.sort((x,y)=>y.val-x.val));
  return{d,byC,gaps,total,snapTotal,has:!!sn,exact:!!(sn&&sn.a)}}
function openDay(d){
  const R=dailyRows(compute()).map(r=>r.d),i=R.indexOf(d),X=assetsOn(d),T=X.snapTotal!=null?X.snapTotal:X.total;
  const ord=Object.keys(CLS).filter(k=>X.byC[k]||X.gaps.some(g=>g.k===k));
  const blocks=ord.map(k=>{const L=X.byC[k]||[],g=X.gaps.find(x=>x.k===k),sub=L.reduce((s,r)=>s+r.val,0)+(g?g.diff:0);
    return`<div class="sec-h" style="display:flex;gap:8px;align-items:center"><span class="dot" style="background:var(${CLS[k].v})"></span>${esc(CLS[k].label)}<span class="sp"></span><span>${money(sub)}</span></div>
    <div class="tw"><table><thead><tr><th class="l">Asset</th><th>Quantity</th><th>Price</th><th>Value</th><th>Share</th></tr></thead><tbody>${L.map(r=>`<tr><td class="l">${esc(assetLabel(r.a))}<span class="s">${esc(r.note)}</span></td><td>${r.a.mode==='balance'?'<span class="faint">–</span>':qf(r.qty)}</td><td>${r.a.mode==='balance'?'<span class="faint">–</span>':nat(r.price,r.a.currency,r.price<1?4:2)}</td><td><b>${money(r.val)}</b>${r.a.currency!==S.settings.cur?`<span class="s">${nat(r.vn,r.a.currency)}</span>`:`<span class="s">${money(r.val,other(S.settings.cur))}</span>`}</td><td>${T>0?nf(r.val/T*100,1)+'%':'–'}</td></tr>`).join('')}${g?`<tr><td class="l">Not itemised<span class="s">saved class total differs from the assets above</span></td><td></td><td></td><td><b>${money(g.diff)}</b></td><td></td></tr>`:''}</tbody></table></div>`}).join('');
  openSheet(dfmt(d),`<div class="row" style="margin-bottom:8px"><button class="btn alt" data-act="dday" data-d="${R[i-1]||''}"${i>0?'':' disabled'}>← Earlier</button><span class="sp"></span><button class="btn alt" data-act="dday" data-d="${R[i+1]||''}"${i>=0&&i<R.length-1?'':' disabled'}>Later →</button></div>
  <div class="kpis" style="margin:6px 0 10px">${kpi('Total value',money(T),money(T,other(S.settings.cur)))}${kpi('Assets',String(Object.values(X.byC).reduce((s,l)=>s+l.length,0)),ord.length+' class'+(ord.length===1?'':'es'))}</div>
  ${X.exact?'':`<p class="sub">This day was saved before per-asset amounts were kept, so each amount is rebuilt from your transactions and saved prices. It is close, and any gap to the saved class total is shown as “Not itemised”.</p>`}
  ${blocks||'<div class="empty small">Nothing was held on this day.</div>'}`);
  const sh=$('.sheet');if(sh)sh.scrollTop=0}
function lastLE(keys,d){let lo=0,hi=keys.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(keys[m]<=d){r=m;lo=m+1}else hi=m-1}return r<0?null:keys[r]}
function backfillSnaps(j,fixDates){
  const snaps=S.daily.snaps,sk=Object.keys(snaps).sort(),last=sk[sk.length-1],today=ymd();if(!last)return 0;
  const fxDays=Object.keys(j.days||{}).filter(d=>j.days[d].fx).sort(),hk={},tx={};
  Object.values(S.assets).forEach(a=>{if(a.mode!=='funding')hk[a.id]=Object.keys(S.hist[a.id]||{}).sort()});
  Object.values(S.tx).filter(t=>t.type==='buy'||t.type==='sell'||t.type==='split').sort((x,y)=>String(x.date).localeCompare(String(y.date))||(x.ts||0)-(y.ts||0)).forEach(t=>(tx[t.assetId]=tx[t.assetId]||[]).push(t));
  const qtyAt=(id,d)=>{let q=0;for(const t of tx[id]||[]){if(t.date>d)break;if(t.type==='buy')q+=t.qty;else if(t.type==='sell')q=Math.max(0,q-t.qty);else if(t.ratio>0&&q>0)q*=t.ratio}return q};
  const rateAt=(c,d)=>{if(c==='MYR')return 1;const k=lastLE(fxDays,d);const v=k&&j.days[k].fx[c];return v>0?v:rate(c)};
  const build=d=>{const k={},am={};let v=0;
    Object.values(S.assets).forEach(a=>{if(a.mode==='funding')return;let val=0;
      if(a.mode==='balance')val=(a.price||0)*rateAt(a.currency,d);
      else{const q=qtyAt(a.id,d);if(q>0){const pk=lastLE(hk[a.id]||[],d);const p=pk&&(new Date(d)-new Date(pk))<=10*864e5?S.hist[a.id][pk]:a.price;val=q*(p||0)*rateAt(a.currency,d)}}
      if(val>0){k[a.class]=(k[a.class]||0)+val;am[a.id]=Math.round(val*100)/100;v+=val}});
    if(!(v>0))return null;Object.keys(k).forEach(c=>k[c]=Math.round(k[c]*100)/100);return{v:Math.round(v*100)/100,k,a:am,fx:rateAt('USD',d)}};
  let n=0;
  // days whose recorded prices were wrong (carried forward) get their snapshot recomputed
  (fixDates||[]).forEach(d=>{const o=snaps[d];if(!o||o.manual||d>=today)return;const r=build(d);if(r){snaps[d]={...o,v:r.v,k:r.k,a:r.a,fx:r.fx,auto:true};n++}});
  const gap=last>=today?0:Math.round((new Date(today)-new Date(last))/864e5);
  if(gap>=2&&gap<=400){const base=snaps[last];
    for(let i=1;i<gap;i++){const d=ymd(new Date(new Date(last+'T12:00:00').getTime()+i*864e5));if(d>=today||snaps[d])continue;const r=build(d);if(r){snaps[d]={v:r.v,c:base.c,fx:r.fx,k:r.k,a:r.a,auto:true};n++}}}
  return n}
async function loadAutoPrices(manual){
  let j;try{const r=await fetch('prices.json?'+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('none');j=await r.json()}catch(e){if(manual)toast('No prices.json found next to the app yet. See the README, “Automatic prices”.',true);return}
  if(!j||!j.updated)return;UI.auto={updated:j.updated,n:Object.keys(j.latest||{}).length,failed:j.failed||[],errors:j.errors||{}};
  const upAt=Date.parse(j.updated)||0,fixD=new Set();let ch=false,n=0;
  if(j.fx&&j.fx.USD>0&&upAt>(S.settings.fxAt||0)){const rt={...(S.settings.rates||{})};(S.settings.ccys||[]).forEach(c=>{if(j.fx[c]>0)rt[c]=j.fx[c]});S.settings={...S.settings,fx:j.fx.USD,fxSet:true,fxAt:upAt,rates:rt};ch=true}
  Object.entries(j.days||{}).forEach(([d,day])=>Object.entries(day.p||{}).forEach(([id,p])=>{if(!S.assets[id]||!(p>0))return;const h=S.hist[id]=S.hist[id]||{};if(h[d]!==p){h[d]=p;fixD.add(d);ch=true}}));
  Object.entries(j.latest||{}).forEach(([id,q])=>{const a=S.assets[id];if(!a||a.mode||!(q.p>0)||(a.priceAt||0)>=upAt)return;S.assets[id]={...a,price:q.p,prevPrice:q.prev>0?q.prev:(a.price>0&&a.price!==q.p?a.price:a.prevPrice),priceAt:upAt};n++;ch=true});
  const bf=backfillSnaps(j,[...fixD]);if(bf)ch=true;
  if(ch){persistMeta();scheduleSnap();render()}
  if(manual)toast(ch?`Prices from ${dfmt(j.updated.slice(0,10))} applied${n?`: ${n} updated`:''}${bf?`, ${bf} missed day${bf===1?'':'s'} filled in`:''}`:'Already up to date')}

/* ---------- asset categories (equity growth, fixed income…) ---------- */
const DEFCATS=['Equity growth','Equity income','Mixed asset growth','Fixed income','Capital protection','Commodities','Crypto'];
const DEFCATMAP={us:'Equity growth',bursa:'Equity growth',crypto:'Crypto',asnb:'Fixed income',unittrust:'Equity growth',robo:'Mixed asset growth',gold:'Commodities',reit:'Equity income',mmf:'Capital protection',cash:'Other'};
const catList=()=>S.settings.cats&&S.settings.cats.length?S.settings.cats:DEFCATS;
const catClassDef=k=>(S.settings.catDefaults||{})[k]||DEFCATMAP[k]||'Other';
const catOf=a=>{const c=a.cat||catClassDef(a.class);return catList().includes(c)?c:'Other'};
const catColor=n=>{const i=catList().indexOf(n);return i>=0&&i<7?'--s'+(i+1):'--ink3'};
function catSegs(C){const T=C.tot,m={};C.rows.forEach(r=>{if(r.a.mode==='funding'||!(r.valueMYR>0))return;const c=catOf(r.a);m[c]=(m[c]||0)+r.valueMYR});
  return Object.entries(m).map(([n,v])=>({label:n,val:v,v:catColor(n),tip:money(v)+' · '+nf(T.valueMYR?v/T.valueMYR*100:0,1)+'%'})).sort((a,b)=>(a.label==='Other')-(b.label==='Other')||b.val-a.val)}
function openCats(){
  const C=compute(),cats=catList(),rows=C.rows.filter(r=>r.a.mode!=='funding'&&(r.valueMYR>0||r.qty>0)).sort((a,b)=>b.valueMYR-a.valueMYR);
  const dr=UI.catDraft||{};UI.catDraft=null;const sel=(id,cur,withDef)=>`<select id="${id}">${withDef?`<option value="">Same as class (${esc(withDef)})</option>`:''}${[...cats,'Other'].map(c=>`<option${c===(id in dr?dr[id]:cur)?' selected':''}>${esc(c)}</option>`).join('')}</select>`;
  openSheet('Asset categories',`<p class="sub">Group what you own by what it is meant to do, for the category chart on the Overview. The first 7 categories get their own colour; anything else shows as Other.</p>
  <div class="sec-h" style="margin:6px 0 8px">Categories</div>
  ${cats.map((c,i)=>`<div class="row" style="margin-bottom:6px"><span class="dot" style="background:var(${i<7?'--s'+(i+1):'--ink3'})"></span><input id="k-${i}" value="${esc(c)}" maxlength="30" style="flex:1" autocomplete="off"><button class="btn alt" data-krm="${i}" aria-label="Remove ${esc(c)}">Remove</button></div>`).join('')}
  <div class="row" style="margin-bottom:14px"><input id="k-new" maxlength="30" placeholder="New category, e.g. Sukuk" style="flex:1" autocomplete="off"><button class="btn alt" id="k-add">Add</button></div>
  <div class="sec-h" style="margin:6px 0 8px">Default for each class</div>
  <div class="f2">${Object.keys(CLS).map(k=>field('kd-'+k,CLS[k].label,sel('kd-'+k,catClassDef(k)))).join('')}</div>
  <div class="sec-h" style="margin:10px 0 8px">Each holding and account</div><p class="sub">Leave on “Same as class” unless one is different, for example a dividend stock in Equity income.</p>
  <div class="tw"><table><tbody>${rows.map(r=>`<tr><td><span class="sym">${esc(r.a.symbol)}</span> <span class="tag">${esc(CLS[r.a.class].short)}</span></td><td>${sel('ka-'+r.a.id,r.a.cat||'',catClassDef(r.a.class))}</td></tr>`).join('')}</tbody></table></div>
  <div class="err" id="k-err" role="alert"></div><div class="row" style="margin-top:12px"><button class="btn" id="k-save">Save</button><button class="btn alt" data-act="close">Cancel</button></div>`);
  let work=[...cats];
  const draft=()=>{const d={};$$('#shB select').forEach(e=>d[e.id]=e.value);UI.catDraft=d};
  const keep=()=>work.map((c,i)=>{const e=$('#k-'+i);return e?e.value.trim():c});
  $('#k-add').onclick=()=>{const v=$('#k-new').value.trim();if(!v)return;if([...keep(),'Other'].some(x=>x.toLowerCase()===v.toLowerCase()))return $('#k-err').textContent=v+' is already there.';draft();S.settings={...S.settings,cats:[...keep(),v]};saveCatsOnly();openCats()};
  $$('[data-krm]').forEach(b=>b.onclick=()=>{draft();const i=+b.dataset.krm,ks=keep();ks.splice(i,1);S.settings={...S.settings,cats:ks};saveCatsOnly();openCats()});
  function saveCatsOnly(){persist()}
  $('#k-save').onclick=()=>{const names=keep(),old=catList();
    if(names.some(n=>!n))return $('#k-err').textContent='A category name can’t be empty.';
    if(new Set(names.map(n=>n.toLowerCase())).size!==names.length||names.some(n=>n.toLowerCase()==='other'))return $('#k-err').textContent='Names must be different, and “Other” is built in.';
    const ren={};old.forEach((o,i)=>{if(names[i]&&names[i]!==o)ren[o]=names[i]});
    const dflt={};Object.keys(CLS).forEach(k=>{let v=$('#kd-'+k).value;dflt[k]=ren[v]||v});
    rows.forEach(r=>{const v=$('#ka-'+r.a.id).value;S.assets[r.a.id]={...S.assets[r.a.id]};if(v)S.assets[r.a.id].cat=ren[v]||v;else delete S.assets[r.a.id].cat});
    Object.values(S.assets).forEach(a=>{if(a.cat&&ren[a.cat])a.cat=ren[a.cat]});
    S.settings={...S.settings,cats:names,catDefaults:dflt};persist();closeSheet();render();toast('Categories saved')}}
let refreshing=false;
async function refreshPrices(){
  if(refreshing)return;
  const held=new Set(compute().rows.filter(r=>r.qty>0&&!r.a.mode).map(r=>r.a.id));
  const list=Object.values(S.assets).filter(a=>held.has(a.id));
  if(!list.length){toast('Add a holding first');return}
  refreshing=true;toast('Refreshing prices…');
  const out={prices:{},failed:[],manual:list.filter(a=>a.class!=='crypto'&&!isQuoted(a)).map(a=>a.symbol)};
  const us=list.filter(isQuoted),cr=list.filter(a=>a.class==='crypto');
  try{
    try{const j=await(await fetch('https://open.er-api.com/v6/latest/USD')).json();if(j&&j.rates&&j.rates.MYR>0){out.fx=j.rates.MYR;out.rates={};(S.settings.ccys||[]).forEach(c=>{if(j.rates[c]>0)out.rates[c]=j.rates.MYR/j.rates[c]})}}catch(e){}
    if(us.length){
      if(provNeeds(cfg.provider||'finnhub'))out.nokey=true;else if(cfg.provider==='sheet')await sheetTable(true).catch(()=>{out.sheetbad=true});
      else for(let i=0;i<us.length&&!out.stop;i+=5){const res=await Promise.all(us.slice(i,i+5).map(a=>providerQuote(a).then(q=>({a,q}),e=>({a,e}))));
        for(const x of res){if(x.e){if(x.e.message==='key'){out.badkey=true;out.stop=true}else if(x.e.message==='limit'){out.limit=true;out.stop=true}else out.failed.push(x.a.symbol)}else if(x.q)out.prices[x.a.id]=x.q;else out.failed.push(x.a.symbol)}}}
    const cg=cr.filter(a=>CG[a.symbol.toUpperCase()]);cr.filter(a=>!CG[a.symbol.toUpperCase()]).forEach(a=>out.manual.push(a.symbol));
    if(cg.length){try{const ids=[...new Set(cg.map(a=>CG[a.symbol.toUpperCase()]))].join(',');const j=await(await fetch('https://api.coingecko.com/api/v3/simple/price?ids='+ids+'&vs_currencies=usd')).json();cg.forEach(a=>{const q=j[CG[a.symbol.toUpperCase()]];if(q&&q.usd>0)out.prices[a.id]={p:q.usd,prev:0};else out.failed.push(a.symbol)})}catch(e){cg.forEach(a=>out.failed.push(a.symbol))}}
    const f=out.fx>0?out.fx:fx();let n=0;
    if(out.fx>0){S.settings.fx=out.fx;S.settings.fxSet=true;S.settings.fxAt=Date.now();if(out.rates)S.settings.rates={...(S.settings.rates||{}),...out.rates};persistMeta()}
    Object.entries(out.prices).forEach(([id,q])=>{const a=S.assets[id];if(!a||!(q.p>0))return;const k=a.class==='crypto'&&a.currency!=='USD'?f/rate(a.currency):1;setPrice(id,q.p*k,q.prev>0?q.prev*k:0);n++});
    scheduleSnap();render();
    const parts=[`Updated ${n} price${n===1?'':'s'}${out.fx>0?' and USD/MYR':''}`];
    if(out.nokey)parts.push('add your '+PROVIDERS[cfg.provider||'finnhub']+(cfg.provider==='sheet'||cfg.provider==='custom'?' URL':' key')+' in Connections for stock prices');if(out.sheetbad)parts.push('could not read your Google Sheet link');
    if(out.badkey)parts.push(PROVIDERS[cfg.provider||'finnhub']+' rejected your key');
    if(out.limit)parts.push(PROVIDERS[cfg.provider||'finnhub']+' rate limit reached, try again later');
    if(out.failed.length)parts.push('no price for '+out.failed.slice(0,4).join(', '));
    if(out.manual.length)parts.push('set by hand: '+out.manual.slice(0,4).join(', '));
    toast(parts.join(' · '),n===0&&!(out.fx>0))
  }catch(e){console.error(e);toast('Could not refresh prices. Check your connection, or set them by hand with ✎.',true)}
  refreshing=false}
/* ---------- settings, backup ---------- */
function backupObj(){return{app:'ledger',version:4,exportedAt:new Date().toISOString(),settings:S.settings,daily:S.daily,hist:S.hist,assets:Object.values(S.assets),tx:Object.values(S.tx)}}
function saveFile(name,data,fallbackTitle){
  try{const type=/\.csv$/.test(name)?'text/csv':'application/json',url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);toast('Downloading '+name);
    return}catch(e){}
  showCopy(name,data,fallbackTitle)}
function showCopy(name,data,title){
  openSheet(title,`<p class="sub">If the download did not start, copy this text into a file named <b>${esc(name)}</b>.</p><div class="fld"><textarea id="fb" rows="10" readonly></textarea></div><button class="btn" id="fb-c">Copy</button>`);$('#fb').value=data;$('#fb-c').onclick=async()=>{try{await navigator.clipboard.writeText(data);toast('Copied')}catch(e){$('#fb').select();toast('Press copy on your keyboard')}}}
const csvc=v=>{let s=String(v==null?'':v);if(/^[=+\-@]/.test(s))s="'"+s;return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
function ledgerCsv(){const h=['Date','Type','Symbol','Name','Class','Currency','Quantity','Price','Fee','Amount','USDMYR','Platform','Note'];const rows=compute().txs.map(t=>{const a=S.assets[t.assetId]||{};return[t.date,t.type,a.symbol,a.name,a.class,a.currency,t.qty,t.price,t.fee,t.amount,t.fx,t.platform,t.note].map(csvc).join(',')});return[h.join(','),...rows].join('\n')}
function openSettings(){
  const s=S.settings,tg=s.targets;
  openSheet('Settings & backup',`
  <div class="row" style="margin-bottom:12px"><button class="btn alt" data-act="conn">Connections: Google Drive and prices</button></div>
  ${field('s-fx','USD→MYR rate today',`<input id="s-fx" inputmode="decimal" value="${s.fx}">`)}<div class="hint">Used to value USD holdings and to show every total in both currencies. One rate is applied to all history, as in your Dashboard. Update it when you refresh prices.</div>
  <div class="sec-h" style="margin:6px 0 8px">Asset categories</div>
  <p class="sub">Label each class and holding as Equity growth, Fixed income, Capital protection and so on. Shown as a chart on the Overview.</p>
  <div class="row" style="margin-bottom:12px"><button class="btn alt" data-act="cats">Edit categories</button></div>
  <div class="sec-h" style="margin:6px 0 8px">Automatic prices</div>
  <p class="sub">A daily GitHub job fetches prices into <code>prices.json</code> so they are there even when you don't open the app. ${UI.auto?`Last update: <b>${esc(dfmt(UI.auto.updated.slice(0,10)))}</b>, ${UI.auto.n} prices${UI.auto.failed.length?`, no price for ${esc(UI.auto.failed.slice(0,6).join(', '))}`:''}.${UI.auto.failed.length&&UI.auto.errors[UI.auto.failed[0]]?` Why for ${esc(UI.auto.failed[0])}: ${esc(UI.auto.errors[UI.auto.failed[0]].join('; '))}.`:''}`:'No <code>prices.json</code> found yet.'} Re-download the watchlist whenever you add a new holding.</p>
  <div class="row" style="margin-bottom:12px"><button class="btn alt" id="w-dl">Download watchlist.json</button><button class="btn alt" id="w-chk">Check for new prices</button></div>
  <div class="sec-h" style="margin:6px 0 8px">Other currencies</div><p class="sub">USD and MYR are always there. Add more (SGD, EUR, GBP…) for cash accounts or holdings, with what one unit is worth in MYR. “Refresh prices” updates these rates too.</p>
  ${(s.ccys||[]).map(c=>`<div class="f2">${field('s-r-'+c,c+' → MYR',`<input id="s-r-${c}" inputmode="decimal" value="${(s.rates||{})[c]||''}">`)}<div class="fld"><label>&nbsp;</label><button class="btn alt" data-rmc="${c}">Remove ${c}</button></div></div>`).join('')}
  <div class="row" style="margin-bottom:12px"><input id="s-newc" maxlength="3" placeholder="SGD" style="max-width:90px;text-transform:uppercase" autocomplete="off"><button class="btn alt" id="s-addc">Add currency</button></div>
  <div class="sec-h" style="margin:6px 0 8px">Target allocation (%)</div><div class="f2">${Object.keys(CLS).map(k=>field('s-t-'+k,esc(CLS[k].label),`<input id="s-t-${k}" inputmode="decimal" value="${+tg[k]||0}">`)).join('')}</div>
  <div class="f2">${field('s-goal','Goal portfolio value ('+s.cur+')',`<input id="s-goal" inputmode="decimal" value="${s.goal?Math.round(toCur(s.goal,s.cur)*100)/100:''}" placeholder="e.g. 25000">`)}${field('s-ret','Assumed return a year (%)',`<input id="s-ret" inputmode="decimal" value="${s.ret}">`)}</div>
  <div class="err" id="s-err"></div><div class="row"><button class="btn" id="s-save">Save settings</button></div>
  <div class="sep"></div><div class="sec-h">Backup</div><p class="sub">Your data is saved on this device${cfg.driveOn?' and mirrored to Google Drive':''}. A downloaded backup is a cheap safety net. API keys are never included.</p>
  <div class="row"><button class="btn alt" id="b-json">Download full backup (.json)</button><button class="btn alt" id="b-csv">Download ledger (.csv)</button><button class="btn alt" id="b-hist">Download price history (.csv)</button><button class="btn alt" id="b-txt">Show backup as text</button><label class="btn alt" style="cursor:pointer">Restore from backup<input id="b-imp" type="file" accept=".json,application/json" hidden></label></div>
  <div class="sep"></div><div class="sec-h">Clean up</div>
  <div class="row" style="margin-top:8px">${hasSample()?'<button class="btn alt" id="c-sample">Remove sample data</button>':''}<button class="btn danger" id="c-erase">Erase everything…</button></div>`);
  $('#s-save').onclick=()=>{const f=num($('#s-fx').value);if(!(f>0))return $('#s-err').textContent='Enter a valid exchange rate.';const t={};for(const k of Object.keys(CLS)){const v=num($('#s-t-'+k).value);if(!(v>=0&&v<=100))return $('#s-err').textContent='Targets must be between 0 and 100.';t[k]=v}
    const sum=Object.values(t).reduce((a,b)=>a+b,0);const gl=num($('#s-goal').value),rt=num($('#s-ret').value);
    const rr={...(S.settings.rates||{})};(S.settings.ccys||[]).forEach(c=>{const e=$('#s-r-'+c),v=e?num(e.value):NaN;if(v>0)rr[c]=v});S.settings={...S.settings,fx:f,fxSet:true,fxAt:Date.now(),rates:rr,targets:t,goal:gl>0?(s.cur==='USD'?gl*f:gl):0,ret:rt>=0?rt:6};putSettings();scheduleSnap();closeSheet();toast(Math.abs(sum-100)<.01?'Settings saved':`Saved. Targets add up to ${sum}%, not 100%.`)};
  $('#s-addc').onclick=async()=>{const c=$('#s-newc').value.trim().toUpperCase();if(!/^[A-Z]{3}$/.test(c))return $('#s-err').textContent='Use a three-letter code such as SGD.';if(ccys().includes(c))return $('#s-err').textContent=c+' is already there.';let r=0;try{const j=await(await fetch('https://open.er-api.com/v6/latest/USD')).json();if(j.rates&&j.rates[c]>0&&j.rates.MYR>0)r=j.rates.MYR/j.rates[c]}catch(e){}
    S.settings={...S.settings,ccys:[...(S.settings.ccys||[]),c],rates:{...(S.settings.rates||{}),[c]:r||(S.settings.rates||{})[c]||0}};putSettings();openSettings();toast(r?c+' added at '+nf(r,4)+' MYR':c+' added. Enter its rate to MYR.')};
  $$('[data-rmc]').forEach(b=>b.onclick=()=>{const c=b.dataset.rmc;if(Object.values(S.assets).some(a=>a.currency===c))return $('#s-err').textContent='Some holdings or accounts still use '+c+'.';S.settings={...S.settings,ccys:(S.settings.ccys||[]).filter(x=>x!==c)};putSettings();openSettings()});
  $('#w-dl').onclick=()=>saveFile('watchlist.json',JSON.stringify(watchlist(),null,1),'Watchlist');
  $('#w-chk').onclick=()=>{closeSheet();loadAutoPrices(true)};
  $('#b-json').onclick=()=>saveFile('ledger-backup-'+ymd()+'.json',JSON.stringify(backupObj(),null,1),'Backup');
  $('#b-txt').onclick=()=>showCopy('ledger-backup-'+ymd()+'.json',JSON.stringify(backupObj(),null,1),'Backup as text');
  $('#b-csv').onclick=()=>saveFile('ledger-transactions-'+ymd()+'.csv',ledgerCsv(),'Ledger CSV');
  $('#b-hist').onclick=()=>saveFile('ledger-price-history-'+ymd()+'.csv',histCsv(),'Price history CSV');
  $('#b-imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await importBackup(JSON.parse(await f.text()))}catch(er){toast('That file could not be read as a Ledger backup.',true)}};
  const cs=$('#c-sample');if(cs)cs.onclick=()=>{unsample();closeSheet()};
  let armed=false;$('#c-erase').onclick=function(){if(!armed){armed=true;this.textContent='Click again to erase all holdings, transactions and notes';setTimeout(()=>{armed=false;if(this.isConnected)this.textContent='Erase everything…'},4000)}else{eraseAll();closeSheet()}}}
async function importBackup(o){
  if(!o||!Array.isArray(o.assets)||!Array.isArray(o.tx))throw new Error('bad');
  if(o.replace&&hasReal()){
    openSheet('Replace what is on this device?',`<p>This backup is a full portfolio (${o.assets.length} assets and accounts, ${o.tx.length} entries). You currently have ${Object.keys(S.assets).length} assets and ${Object.keys(S.tx).length} entries here.</p><p class="sub">Replacing is right if this is your complete history. Download a backup of the current data first if you are unsure.</p><div class="row"><button class="btn" id="im-r">Replace everything</button><button class="btn alt" id="im-m">Merge into what I have</button><button class="btn alt" data-act="close">Cancel</button></div>`);
    $('#im-r').onclick=()=>doImport(o,true);$('#im-m').onclick=()=>doImport(o,false);return}
  doImport(o,!!o.replace||(!hasReal()&&hasSample()))}
function doImport(o,wipe){
  if(wipe){S.assets={};S.tx={};S.hist={};S.daily={snaps:{},notes:{}}}
  let n=0,m=0;for(const a of o.assets){if(a&&typeof a.id==='string'&&a.symbol){S.assets[a.id]=normAsset({...a});n++}}
  for(const t of o.tx){if(t&&typeof t.id==='string'&&S.assets[t.assetId]&&['buy','sell','dividend','split','deposit','withdraw'].includes(t.type)&&/^\d{4}-\d\d-\d\d$/.test(t.date)){S.tx[t.id]={...t};m++}}
  if(o.settings&&o.settings.targets)S.settings={...DEF(),...o.settings,targets:normTargets(o.settings.targets)};
  if(o.daily&&o.daily.snaps)S.daily={snaps:{...S.daily.snaps,...o.daily.snaps},notes:{...S.daily.notes,...(o.daily.notes||{})}};
  if(o.hist&&typeof o.hist==='object')Object.entries(o.hist).forEach(([id,h])=>{S.hist[id]={...(S.hist[id]||{}),...h}});
  S.settings.seeded=true;persist();closeSheet();scheduleSnap();render();toast(`Loaded ${n} assets and ${m} entries`)}
function eraseAll(){Object.keys(S.tx).forEach(id=>{delete S.tx[id];persist('tx',id)});Object.keys(S.assets).forEach(id=>{delete S.assets[id];persist('assets',id)});S.hist={};S.daily={snaps:{},notes:{}};persistMeta('daily');render();toast('Everything erased')}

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

/* ---------- calculator (like the Cal tab in your sheet) ---------- */
UI.calc={mode:'sell',price:'',amount:'',qty:'',sell:'',pct:'10',fee:'',ccy:'USD',fund:'',rate:'11',years:'10',contrib:'0'};
function calcA(c){const n=num,price=n(c.price),fee=n(c.fee)||0;let amount=n(c.amount),qty=n(c.qty),sell=n(c.sell);
  if(c.mode==='qty'){if(price>0&&qty>0)amount=price*qty;else return null}else{if(price>0&&amount>0)qty=amount/price;else return null}
  if(c.mode==='pct'){const p=n(c.pct);if(!isFinite(p))return null;sell=price*(1+p/100)}
  if(!(sell>=0))return null;
  const proceeds=sell*qty,base=amount+fee,profit=proceeds-base;return{qty,amount,sell,proceeds,profit,pct:base>0?profit/base:0,be:qty>0?base/qty:0,price,fee}}
function calcOut(){
  const c=UI.calc,cu=c.ccy,r=calcA(c),dp=cu==='MYR'||cu==='USD'?2:2,pd=Math.abs(num(c.price))<10?4:2;
  const mY=v=>cu==='MYR'?'':money(v*rate(cu));
  let h='';
  if(!r)h='<div class="empty small">Fill in the price and an amount (or quantity) to see the result.</div>';
  else{
    h=`<div class="kpis">${kpi('Quantity',qf(+r.qty.toFixed(8)))}${kpi(c.mode==='qty'?'Amount':'Amount in',nat(r.amount,cu),mY(r.amount))}${kpi('Sell price',nat(r.sell,cu,pd),c.mode==='pct'?'at +'+nf(num(c.pct),2)+'%':'')}${kpi('Proceeds',nat(r.proceeds,cu),mY(r.proceeds))}${kpi('Profit / loss',(r.profit>0?'+':r.profit<0?'−':'')+nat(Math.abs(r.profit),cu),(cu==='MYR'?'':(r.profit<0?'−':'+')+money(Math.abs(r.profit)*rate(cu))+' · ')+pct(r.pct),cc(r.profit))}${kpi('Break-even price',nat(r.be,cu,pd),r.fee?'fees included':'')}</div>
    <p class="sub" style="margin:14px 0 6px">If it sells at…</p><div class="tw"><table><thead><tr><th class="l">Move</th><th>Sell price</th><th>Profit / loss</th></tr></thead><tbody>${[-20,-10,-5,5,10,20,50,100].map(p=>{const sp=r.price*(1+p/100),pf=sp*r.qty-r.amount-r.fee;return`<tr><td class="l">${p>0?'+':'−'}${Math.abs(p)}%</td><td>${nat(sp,cu,pd)}</td><td class="${cc(pf)}">${pf>=0?'▲ +':'▼ −'}${nat(Math.abs(pf),cu)}</td></tr>`}).join('')}</tbody></table></div>`}
  return h}
function growthOut(){
  const c=UI.calc,cu=S.settings.cur,f0=num(c.fund),rt=num(c.rate)/100,yrs=Math.min(60,Math.max(1,Math.round(num(c.years))||10)),ct=num(c.contrib)||0;
  if(!(f0>=0)||!isFinite(rt))return'<div class="empty small">Enter a starting fund and a yearly growth rate.</div>';
  let t=f0,put=f0;const rows=[];for(let y=1;y<=yrs;y++){t=t*(1+rt)+ct;put+=ct;rows.push({y,t,put})}
  const mx=rows[rows.length-1].t||1;
  return`<div class="tw"><table><thead><tr><th class="l">Year</th><th>Total</th><th>Growth so far</th><th class="l" style="width:35%"></th></tr></thead><tbody>${rows.map(r=>`<tr><td class="l">${r.y}</td><td>${nat(r.t,cu)}</td><td class="${cc(r.t-r.put)}">${r.t-r.put>=0?'▲ +':'▼ −'}${nat(Math.abs(r.t-r.put),cu)}</td><td class="l"><span class="bar" style="display:block;height:8px;border-radius:2px;background:var(--c-us);width:${Math.max(1,r.t/mx*100)}%"></span></td></tr>`).join('')}</tbody></table></div>`}
function vCalc(C){
  const c=UI.calc,pos=C.rows.filter(r=>!r.a.mode&&r.qty>0).sort((a,b)=>b.valueMYR-a.valueMYR);
  if(!c.fund)c.fund=String(Math.round(toCur(C.tot.valueMYR,S.settings.cur)))||'425';
  const inp=(id,l,ph,extra)=>field('c-'+id,l,`<input id="c-${id}" data-calc="${id}" inputmode="decimal" value="${esc(c[id])}" placeholder="${ph||''}">`,extra);
  const m=c.mode;
  return`<section class="card"><h2>Profit calculator</h2><p class="sub">Work out quantity, sell price and profit before you trade. Nothing here is saved to your portfolio.</p>
  <div class="seg full" id="c-mode" style="margin-bottom:12px">${[['sell','By sell price'],['pct','By target %'],['qty','By quantity']].map(([k,l])=>`<button data-act="cmode" data-m="${k}" aria-pressed="${m===k}">${l}</button>`).join('')}</div>
  <div class="f2">${field('c-pre','Start from a holding',`<select id="c-pre" data-calcpre><option value="">Type my own</option>${pos.map(r=>`<option value="${esc(r.a.id)}">${esc(r.a.symbol)} · ${qf(r.qty)} @ ${nat(r.price,r.a.currency,r.price<10?4:2)}</option>`).join('')}</select>`)}${field('c-ccy','Currency',`<select id="c-ccy" data-calc="ccy">${ccys().map(x=>`<option${x===c.ccy?' selected':''}>${x}</option>`).join('')}</select>`)}</div>
  <div class="f3">${inp('price','Buy price',m==='qty'?'0.00':'0.00')}${m==='qty'?inp('qty','Quantity','0'):inp('amount','Amount to invest','0.00')}${m==='pct'?inp('pct','Target gain (%)','10'):inp('sell','Sell price','0.00')}</div>
  ${inp('fee','Fees, buying and selling together (optional)','0.00')}
  <div id="calc-out" style="margin-top:12px">${calcOut()}</div></section>
  <section class="card" style="margin-top:14px"><h2>Growth projection</h2><p class="sub">Compound a starting fund for a number of years. Defaults to your portfolio value; 11% is the S&amp;P 500 ten-year average you noted in your sheet, not a promise.</p>
  <div class="f2">${inp('fund','Starting fund ('+S.settings.cur+')')}${inp('rate','Growth rate a year (%)')}</div><div class="f2">${inp('years','Years','10')}${inp('contrib','Added each year (optional)','0')}</div>
  <div id="growth-out" style="margin-top:12px">${growthOut()}</div></section>`}
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.calc||!$('#calc-out'))return;UI.calc[t.dataset.calc]=t.value;$('#calc-out').innerHTML=calcOut();$('#growth-out').innerHTML=growthOut()});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.dper!==undefined){UI.dper=t.value;UI.dlim=40;render();return}if(t.dataset&&t.dataset.calc==='ccy'){UI.calc.ccy=t.value;if($('#calc-out')){$('#calc-out').innerHTML=calcOut()}}
  if(t.dataset&&t.dataset.calcpre!==undefined){const r=compute().rows.find(x=>x.a.id===t.value);if(r){Object.assign(UI.calc,{sell:'',ccy:r.a.currency,price:String(+r.price.toPrecision(8)),qty:String(+r.qty.toPrecision(10)),amount:String(+(r.price*r.qty).toFixed(2)),mode:'qty'});render()}}});
document.addEventListener('click',e=>{
  if(e.target.id==='ov'){closeSheet();return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,D=b.dataset;
  switch(a){
    case'dday':if(D.d)openDay(D.d);break;
    case'cmode':UI.calc.mode=D.m;render();break;
    case'dcls':UI.dcls=D.k;UI.dlim=40;render();break;
    case'pmore':UI.dlim=(UI.dlim||40)+40;render();break;
    case'dcsv':{const L=divList(compute()).filter(x=>(UI.dcls||'all')==='all'||x.cls===UI.dcls);const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';saveFile('dividends.csv',['Date,Asset,Class,Currency,Amount,Amount MYR,What happened,Note'].concat(L.map(x=>[x.t.date,x.a.symbol,CLS[x.cls].label,x.a.currency,x.t.amount,x.myr.toFixed(2),x.how,x.t.note].map(q).join(','))).join('\n'),'Dividends');break}
    case'tab':UI.tab=D.t;draw();window.scrollTo(0,0);break;
    case'cur':S.settings.cur=D.c;putSettings();break;
    case'sort':UI.sort=UI.sort.key===D.k?{key:D.k,dir:-UI.sort.dir}:{key:D.k,dir:D.k==='name'?1:-1};render();break;
    case'add':openTx({type:D.type,cls:D.cls,assetId:D.asset,fund:D.fund,new:D.new});break;
    case'dview':UI.dview=D.m;UI.dlimit=300;render();break;
    case'dmore':UI.dlimit=(UI.dlimit||300)+300;render();break;
    case'hm':UI.hm=D.m;render();break;
    case'hmore':UI.hlim=(UI.hlim||120)+240;render();break;
    case'flowmore':UI.flowLim=(UI.flowLim||60)+100;render();break;
    case'histcsv':saveFile('ledger-price-history-'+ymd()+'.csv',histCsv(),'Price history CSV');break;
    case'edit':openTx({id:D.id});break;
    case'deltx':{if(b.dataset.armed){delTx(D.id);toast('Transaction deleted')}else{b.dataset.armed='1';b.textContent='Sure?';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='✕'}},3000)}break}
    case'asset':openAsset(D.id);break;
    case'price':openPrice(D.id);break;
    case'paste':openPaste();break;
    case'refresh':refreshPrices();break;
    case'conn':openConnections();break;
    case'alloc':UI.alloc=D.m;render();break;
    case'cats':closeSheet();openCats();break;
    case'quiet':UI.quiet=!UI.quiet;render();break;
    case'note':openNote(D.d);break;
    case'snap':{const CC=compute(),T=CC.tot;if(T.valueMYR>0){S.daily.snaps[ymd()]=snapObj(CC);recordHist(CC);persistMeta('daily');render();toast('Snapshot saved for today')}else toast('Add holdings with prices first',true);break}
    case'settings':openSettings();break;
    case'sample':loadSample();break;
    case'unsample':unsample();break;
    case'close':closeSheet();break}});
document.addEventListener('change',e=>{if(e.target.id==='hsel'){UI.hsel=e.target.value;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheetOpen())closeSheet()});
document.addEventListener('input',e=>{if(e.target.id==='lf'){const q=e.target.value.trim().toLowerCase();$$('#lb tr').forEach(r=>r.hidden=q&&!r.dataset.q.includes(q))}});
const tip=$('#tip');
function hideHover(){tip.hidden=true;$$('.xh').forEach(x=>x.setAttribute('hidden',''))}
document.addEventListener('pointermove',e=>{
  const dt=e.target.closest&&e.target.closest('[data-tip]'),svg=e.target.closest&&e.target.closest('svg.lc[data-chart]');let txt=null;
  if(dt)txt=dt.getAttribute('data-tip');
  else if(svg){const c=CH[svg.dataset.chart];if(c){const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*c.W;let bi=0,bd=1e9;c.xs.forEach((t,i)=>{const dd=Math.abs(c.X(t)-x);if(dd<bd){bd=dd;bi=i}});const p=c.P[bi],g=$('.xh',svg),px=c.X(c.xs[bi]);g.removeAttribute('hidden');$('line',g).setAttribute('x1',px);$('line',g).setAttribute('x2',px);const ci=$('circle',g);ci.setAttribute('cx',px);ci.setAttribute('cy',c.Y(p.v));const s=sym(c.cur);txt=c.single?`${dfmt(p.d)}\n${c.label} ${c.fmt(p.v)}`:`${dfmt(p.d)}\nValue ${s}${nf(p.v,0)}\nInvested ${s}${nf(p.c,0)}\nGain ${p.v>=p.c?'+':'−'}${s}${nf(Math.abs(p.v-p.c),0)}`}}
  if(txt==null){hideHover();return}
  tip.textContent=txt;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;tip.style.left=Math.max(6,x)+'px';tip.style.top=Math.max(6,y)+'px'});
document.addEventListener('pointerleave',hideHover);

document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('tr.clk[data-act="dday"]')){e.preventDefault();openDay(e.target.dataset.d)}});
/* ---------- start ---------- */
draw();initStore();
})();
