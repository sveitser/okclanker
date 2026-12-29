// The chart: every scored model against families the reader knows. Families are in data/families.toml.
// Emits class names only; colours are in theme.css, placement in layout.css.
import{combo,dress}from'./pick.js';
import{D,by,of,value,text,link as scoreLink,judge,onChange,options,address}from'./score.js';
import{DEV,CTX,RAM,TPS,S as MY,HOW,LINKED,rigName,rigText,rigBox,fitting,onRig,changed,sig,over}from'./own.js';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const DAY=864e5,MONTH=30.44*DAY,link=(u,t)=>`<a href="${esc(u)}">${t}</a>`,money=n=>'$'+(n>=.1?n.toFixed(2):n.toFixed(3)),page=m=>'https://epoch.ai/models/'+m.slug,score=m=>`${link(scoreLink(m.slug),esc(by().name))} ${text(m.value)}`;
// ALL is every model; M and OPEN are those with a result on what they are judged by
const ALL=D.eci.map(m=>({...m,eci:m.value,t:Date.parse(m.date),open:m.weights=='open'})),bySlug=new Map(ALL.map(m=>[m.slug,m]));let M,OPEN;
// prices and memory, for the models that have a file of their own
for(const d of D.models){const m=d.eci&&bySlug.get(d.eci.source.split('/').pop());if(!m)continue;
 if(d.api?.offer.length)m.price=[...d.api.offer].sort((a,b)=>a.out-b.out).map(o=>({out:o.out,host:o.host,url:o.source||d.api.source}))[0];
 const b=(d.build||[]).filter(b=>b.gpu_gb).sort((a,b)=>a.gpu_gb-b.gpu_gb);if(b.length)m.gb=[b[0],b.at(-1)]}
// a best-so-far line keeps only the models that beat everything the maker had before
const best=v=>{let top=-1;return v.filter(m=>m.value>top&&(top=m.value))};
const FAM=new Map;
function load(){for(const m of ALL)m.value=value(m.slug);
 M=ALL.filter(m=>m.value!=null).sort((a,b)=>a.t-b.t||a.value-b.value);OPEN=M.filter(m=>m.open);
 for(const k of D.makers){const v=M.filter(m=>m.org==k.org);
  FAM.set(k.id,{maker:k,name:k.name+', best so far',near:k.name+' model',v:best(v)});
  for(const f of k.family||[])FAM.set(f.id,{maker:k,name:f.name,near:f.name.split(',')[0],v:v.filter(m=>new RegExp(f.match).test(m.name))})}}
load();

const YEARS=[...new Set(ALL.map(m=>m.date.slice(0,4)))].sort();
// until the reader picks a model: the best open one that fits a 24 GB card
const auto=()=>{const s=OPEN.filter(m=>m.gb?.[0].gpu_gb<=24),v=s.length?s:OPEN.length?OPEN:M;return v.reduce((a,b)=>b.value>a.value?b:a)};
const START={vs:'anthropic,openai,google',model:'',across:'date',up:'score',since:YEARS.at(-2)||YEARS[0],show:'open',on:'',score:'build',x:'speed'};
const ALLOWED={across:['date','price','memory'],up:['score','behind'],since:YEARS,show:['open','closed','all'],score:['build','model'],x:['speed','memory']};
const S={...START};let hover=null;
{let from={};const q=new URLSearchParams(location.search);
 if(location.search)from=Object.fromEntries(q);else try{from=JSON.parse(localStorage.okclanker_chart||'{}')}catch{}
 for(const k in START){const v=from[k];if(typeof v!='string')continue;
  if(k=='vs'?v.split(',').every(f=>!f||FAM.has(f)):k=='model'?bySlug.has(v):k=='on'?!v||v==rigText()||!location.search:ALLOWED[k].includes(v))S[k]=v}}
let slots=[...new Set(S.vs.split(','))].slice(0,3);while(slots.length<3)slots.push('');
let pin=bySlug.get(S.model)||auto();
// the choice goes into the address, so it can be shared, and into the browser for next time
function keep(){S.vs=slots.join(',').replace(/,+$/,'');if(S.on)S.on=rigText();
 const q=new URLSearchParams(location.search);for(const k in START)S[k]==START[k]?q.delete(k):q.set(k,S[k]);
 for(const k in LINKED)!S.on||MY[k]==LINKED[k]?q.delete(k):q.set(k,MY[k]);
 try{history.replaceState(null,'',address(q));localStorage.okclanker_chart=JSON.stringify(S)}catch{}}

const short=n=>n.replace(/ \(.*\)$/,'').replace(/^Claude (?=.*[a-z])/,'');
const fmt=o=>t=>new Date(t).toLocaleDateString('en-GB',{...o,year:'numeric',timeZone:'UTC'}),day=fmt({day:'numeric',month:'short'}),mon=t=>new Date(t).toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'}).slice(0,3);
const months=n=>{n=Math.round(Math.abs(n));return n+(n==1?' month':' months')};
const chosen=()=>slots.map((k,i)=>k&&{...FAM.get(k),n:i+1}).filter(Boolean),act=()=>chosen().filter(f=>f.v.length);
const near=(f,m)=>f.v.filter(q=>q!=m).reduce((a,b)=>!a||Math.abs(b.value-m.value)<Math.abs(a.value-m.value)?b:a,null);
// months between the first chosen model at this score and this one; null if none got there yet
const behind=m=>{const r=act().map(f=>f.v.find(q=>q.value>=m.value)).filter(Boolean).sort((a,b)=>a.t-b.t)[0];return r?(m.t-r.t)/MONTH:null};
const shown=m=>S.show=='all'||(S.show=='open')==m.open;

// families differ by colour, line (solid, dashed, dotted) and mark (square, diamond, triangle), so nobody needs the colour
const mark=(n,x,y,r)=>`<path d="${n==1?`M${x-r} ${y-r}h${2*r}v${2*r}h${-2*r}z`:n==2?`M${x} ${y-r*1.4}l${r*1.4} ${r*1.4}l${-r*1.4} ${r*1.4}l${-r*1.4} ${-r*1.4}z`:`M${x} ${y-r*1.3}l${r*1.35} ${r*2.3}h${-r*2.7}z`}" class="fam-mark s${n}"/>`;
const key=n=>`<svg class="key s${n}" viewBox="0 0 34 14" aria-hidden="true"><path d="M1 7H33" class="fam-line s${n}"/>${mark(n,17,7,4)}</svg>`;
function picks(){$('fam').innerHTML=slots.map((k,i)=>`<label class="f"><span>${key(i+1)}${i?'And':'Compare with'}</span><select data-i="${i}"><option value="">–</option>${D.makers.map(d=>`<optgroup label="${esc(d.name)}">${[...FAM].filter(([,f])=>f.maker==d).map(([q,f])=>`<option value="${q}"${q==k?' selected':slots.includes(q)?' disabled':''}>${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`).join('');dress()}

// --- the visitor's own hardware: one dot per build with a score of its own, or per model if the score is the model's ---
const LOCAL='https://huggingface.co/spaces/OpenEvals/local-llm-leaderboard',slugOf=m=>m.eci?.source.split('/').pop();
let I=[],REST=[],FIT=[],sel=null; // dots, models without a result, models that fit, or that someone ran on it
function mine(){sel=hover=null;I=[];REST=[];FIT=[];
 for(const m of D.models){
  const R=fitting(m).map(x=>{const run=x.runs.reduce((a,b)=>!a||b.speed.decode_tok_s>a.speed.decode_tok_s?b:a,null),e=x.est?.out,v=run?.speed.decode_tok_s;
   return{model:m,name:m.name+' '+(x.b?.name||run.build),url:x.b?.url||run.url,open:!!run,x,n:x.fit[0]?.n,over:over(x.fit[0]),gb:x.fit[0]?.t.gb,ram:x.fit[0]?.ram,size:x.b?.file_gb||run?.file_gb||0,sp:run?{v,lo:run.speed.low||v,hi:run.speed.high||v,url:run.source.url}:e&&{v:e[2],lo:e[0],hi:e[1],url:HOW}}});
  if(!R.length)continue;FIT.push(m);
  if(S.score=='build'){const T=R.filter(i=>i.x.b?.score);for(const i of T){i.value=i.x.b.score;i.low=i.x.b.low;i.high=i.x.b.high}T.length?I.push(...T):REST.push(m);continue}
  // the score is for the full model: show the build that did best as an agent, else the largest that fits
  const s=slugOf(m),v=s&&value(s),e=by().eci&&bySlug.get(s);
  if(v==null){REST.push(m);continue}
  I.push({...R.sort((a,b)=>!!a.over-!!b.over||(b.x.b?.score||0)-(a.x.b?.score||0)||b.size-a.size)[0],value:v,low:e?.low,high:e?.high})}
 if(+MY.tps)I=I.filter(i=>i.sp?.v>=+MY.tps)}
// the best score, then builds that give up some of it, at most half, to be clearly faster
const front=()=>{const r=[],easy=I.filter(i=>!i.over);for(const i of[...(easy.length?easy:I)].sort((a,b)=>b.value-a.value||(b.sp?.v||0)-(a.sp?.v||0)))if(!r.length||i.sp&&i.sp.v>1.25*(r.at(-1).sp?.v||0)&&i.value>=r[0].value/2)r.push(i);return r.slice(0,4)};
const speed=i=>i.sp?`${link(i.sp.url,(i.open?'':'≈ ')+sig(i.sp.v)+' tok/s')}${i.sp.hi>i.sp.lo?` (${sig(i.sp.lo)} to ${sig(i.sp.hi)})`:''}${i.open?', measured':', estimate'}`:'speed not known';
const result=i=>S.score=='build'?`${link(LOCAL,i.value.toFixed(1))} (${i.low.toFixed(0)} to ${i.high.toFixed(0)})`:link(scoreLink(slugOf(i.model)),text(i.value));
const room=i=>i.n?`${link(i.x.b.source||i.x.b.url,i.n.toFixed(1))} of ${i.gb} GB${i.ram?` and ${i.ram.toFixed(1)} GB RAM`:''}${i.over?', '+i.over:''}`:i.x.b?.gpu_gb?'does not fit in graphics memory alone':'';
function readOwn(cur,top){const a=top[0],row=(t,i)=>`<div><dt>${t}</dt><dd>${link(i.url,esc(i.name))}<small>Score ${result(i)}${i!=a&&a&&i.low!=null&&i.high>=a.value?', within the error of the best':''}<br>${speed(i)}${room(i)?'<br>'+room(i):''}</small></dd></div>`;
 $('read').innerHTML=`<h3>${esc(rigName())}</h3><p class="small">${FIT.length} model${FIT.length==1?' runs':'s run'} on it, ${FIT.length-REST.length} tested on this</p><dl>`+(cur&&!top.includes(cur)?row('Selected',cur):'')+top.map((i,n)=>row(!n?'Best score':top[n-1].sp?'Faster':'With a known speed',i)).join('')+
 (REST.length?`<div><dt>Run on it too, but not tested on this</dt><dd class="rest">${REST.map(m=>link(m.url,esc(m.name))).join(', ')}</dd></div>`:'')+`</dl><p class="small">${link('#measure','Measure the speed on yours')}</p>`}

let P=[]; // what can be pointed at: {m,x,y}
function draw(){
 const s=$('plot'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const own=!!S.on,F=own&&S.score=='build'?[]:act(),time=!own&&S.across=='date',level=own||S.up=='score',fast=own&&S.x=='speed',top=own?front():[],narrow=W<560,R=time||own&&!F.length?14:own&&narrow?136:124,L=44,T=16,B=time?46:34;
 $('since-f').hidden=!time;
 const t0=Date.parse(S.since+'-01-01'),t1=M.at(-1).t+25*DAY,val=m=>m.value==null?null:level?m.value:behind(m),at=m=>own?fast?m.sp?.v:m.n:time?m.t:S.across=='price'?m.price?.out:m.gb?.[1].gpu_gb;
 const ok=m=>at(m)!=null&&val(m)!=null&&(!time||m.t>=t0),inF=m=>F.some(f=>f.v.includes(m));
 const pool=own?I.filter(m=>fast||m.n):M.filter(m=>(shown(m)||m==pin)&&ok(m)&&!((time||!level)&&inF(m))),marks=time&&level?F.flatMap(f=>f.v.filter(ok)):[],all=[...pool,...marks];
 if(!all.length){P=[];s.innerHTML=`<text x="${L}" y="40">0 models</text>`;$('key').innerHTML='';own?readOwn(null,top):read(hover||pin,F);return}
 const V=all.map(val);if(!level)V.push(0);
 let y0=Math.min(...V),y1=Math.max(...V);const pad=(y1-y0)*.05+(own?3:1);y0-=pad;y1+=pad;
 const xs=all.flatMap(m=>own?fast?m.sp?[m.sp.lo,m.sp.hi]:[]:[m.n]:S.across=='memory'?m.gb.map(b=>b.gpu_gb):[at(m)]),x0=time?t0:(xs.length?Math.min(...xs):1)/1.35,x1=time?t1:(xs.length?Math.max(...xs):100)*1.35,
  odd=fast&&pool.some(m=>!m.sp)?58:0,E=L+odd; // a strip at the left for dots without a known speed
 const X=time?v=>L+(v-x0)/(x1-x0)*(W-L-R):v=>v==null?L+odd/2:E+Math.log(v/x0)/Math.log(x1/x0)*(W-E-R),Y=v=>T+(y1-v)/(y1-y0)*(H-T-B);
 const line=(a,b,c,d,k)=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${k}"/>`;
 let grid='';const step=[1,2,5,10,20].find(k=>(y1-y0)/k<9)||50;
 for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step)grid+=line(L,Y(v),W-R,Y(v),'grid')+`<text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v}${level&&!(own&&S.score=='build')&&!by().eci?'%':''}</text>`;
 const tick=(x,t,a)=>`<text x="${x}" y="${H-10}" text-anchor="${a}">${t}</text>`+line(x,H-B,x,H-B+5,'tick');
 if(time){
  // every other half year is shaded, every other quarter when only a year or so is shown
  const k=t1-t0>560*DAY?6:3,part=(a,n)=>[a,Math.min(+new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+n,1)),t1)];
  let shade='',words='';
  const each=(n,f)=>{for(let d=new Date(t0),i=0;+d<t1;d=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)),i++){const[a,b]=part(d,n);f(a,X(+a),X(b),i)}};
  each(k,(d,a,b,i)=>{if(i%2)shade+=`<rect x="${a}" y="${T}" width="${b-a}" height="${H-B-T}" class="shade"/>`;
   if(b-a>54)words+=`<text x="${(a+b)/2}" y="${H-B+18}" text-anchor="middle">${mon(d)}–${mon(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+k-1,1))}</text>`});
  each(12,(d,a,b)=>{words+=line(a,H-B,a,H-4,'tick');if(b-a>36)words+=`<text x="${(a+b)/2}" y="${H-6}" text-anchor="middle" class="year">${d.getUTCFullYear()}</text>`});
  grid=shade+grid+words}
 else for(const v of fast?[1,2,5,10,20,50,100,200,500,1000,2000]:!own&&S.across=='price'?[.05,.1,.2,.5,1,2,5,10,20,50,100]:[4,8,16,24,32,48,64,96,128,192,256])if(v>x0&&v<x1)grid+=tick(X(v),!own&&S.across=='price'?'$'+v:v,'middle');
 if(odd)grid=`<rect x="${L}" y="${T}" width="${odd}" height="${H-B-T}" class="shade"/>`+grid+tick(L+odd/2,'?','middle');
 const cur=own?hover||sel||top[0]:hover||pin,show=cur&&(own||ok(cur)),tie=show?F.map(f=>near(f,cur)):[],boxes=[];
 const hits=b=>boxes.some(q=>q.l<b.r&&q.r>b.l&&q.t<b.b&&q.b>b.t),taken=(x,y,r)=>boxes.push({l:x-r,r:x+r,t:y-r,b:y+r});
 // a label finds its own free spot or stays out; those that must show may move away, with a line back
 const NEXT=[['start',9,4],['end',-9,4],['middle',0,-10],['middle',0,20],['start',7,-8],['start',7,17],['end',-7,-8],['end',-7,17]],STEP=[['end',-9,-3],['middle',-4,-11]],FAR=[24,40,56,72].flatMap(d=>[['middle',0,-d],['middle',0,d+8],['end',-6,-d],['start',6,-d],['end',-6,d+8],['start',6,d+8]]);
 const put=(x,y,t,k,must,step)=>{const w=t.length*(k.includes('now')?7.5:7.2)+4;
  for(const[a,dx,dy]of[...(step?STEP:[]),...NEXT,...(must?FAR:[])]){
   const l=x+dx-(a=='end'?w:a=='middle'?w/2:0),b={l,r:l+w,t:y+dy-12,b:y+dy+3};
   if(b.l<L||b.r>(own&&F.length?W-R:W-2)||b.t<2||b.b>H-B||hits(b))continue;
   boxes.push(b);return(Math.abs(dy)>22?line(x,y,Math.min(Math.max(x,b.l+6),b.r-6),dy<0?b.b:b.t,'lead'):'')+`<text class="name ${k}" x="${x+dx}" y="${y+dy}" text-anchor="${a}">${esc(t)}</text>`}
  return must?`<text class="name ${k}" x="${Math.min(x+9,(own&&F.length?W-R:W)-w)}" y="${y-10}">${esc(t)}</text>`:''};
 P=pool.map(m=>({m,x:X(at(m)),y:Y(val(m))}));P.forEach(p=>taken(p.x,p.y,4));
 if(fast)for(const m of new Set([cur,...top]))if(m?.sp)boxes.push({l:X(m.sp.lo),r:X(m.sp.hi),t:Y(m.value)-5,b:Y(m.value)+5});
 let lines='',dots='',names='';const want=[]; // labels by importance
 if(show)want.push({p:0,x:X(at(cur)),y:Y(val(cur)),t:own&&narrow?cur.model.name:cur.name,k:'fam now',must:true});
 for(const m of top)if(m!=cur)want.push({p:1,x:X(at(m)),y:Y(val(m)),t:narrow?m.model.name:m.name,k:'fam',must:!narrow});
 if(level)for(const f of F){
  if(time){let d='';f.v.forEach((m,i)=>{const n=f.v[i+1];if(n&&n.t<t0)return;const x=X(Math.max(m.t,t0));d+=(d?'V':`M${x} `)+Y(m.value)+'H'+X(n?n.t:t1)});
   lines+=`<path d="${d}" class="fam-line s${f.n}"/>`;
   for(const m of f.v)if(m.t>=t0){const x=X(m.t),y=Y(m.value),on=tie.includes(m),r=on?6:4;P.push({m,x,y});taken(x,y,5);
    lines+=mark(f.n,x,y,r);want.push({p:on?1:2,x,y,t:short(m.name),k:on?'fam now':'fam',must:on,step:true})}}
  else for(const m of[...f.v].reverse()){if(m.value<y0||m.value>y1)continue;const y=Y(m.value),on=tie.includes(m);
   lines+=line(L,y,W-R,y,`fam-rule s${f.n}${on?' now':''}`);want.push({p:on?1:2,y,t:short(m.name),k:on?'fam now':'fam',must:on,side:true})}}
 if(show&&level&&time)lines+=line(L,Y(cur.value),W-R,Y(cur.value),'level');
 let high=0;for(const m of pool){const rec=m.value>high;if(rec)high=m.value;if(!own||m!=cur&&!top.includes(m)&&S.score=='model')want.push({p:own?3:rec?3:m.price||m.gb?4:5,x:X(at(m)),y:Y(val(m)),t:m.name,k:'',t0:m.t})}
 for(const m of pool){const x=X(at(m)),y=Y(val(m)),on=m==cur;
  if(fast){if(m.sp&&(on||top.includes(m))&&m.sp.hi>m.sp.lo){const a=X(m.sp.lo),b=X(m.sp.hi);dots+=line(a,y,b,y,'range')+line(a,y-4,a,y+4,'range')+line(b,y-4,b,y+4,'range')}}
  else if(!own&&S.across=='memory'){const a=X(m.gb[0].gpu_gb);dots+=line(a,y,x,y,'range')+line(a,y-4,a,y+4,'range')}
  dots+=`<circle cx="${x}" cy="${y}" r="${own?on?8:top.includes(m)?6.5:4:m.open?on?8:4.5:on?6:3.5}" class="${m.open?'open':'shut'}"/>`+(on?`<circle cx="${x}" cy="${y}" r="11" class="ring"/>`:'')}
 want.sort((a,b)=>a.p-b.p||(b.t0||0)-(a.t0||0));const seen=new Set,crowded=time&&t1-t0>400*DAY;
 for(const w of want){const id=w.t+w.x;if(seen.has(id)||w.p>3&&(narrow||crowded))continue;seen.add(id);
  if(!w.side){names+=put(w.x,w.y,w.t,w.k,w.must,w.step);continue}
  const box=d=>({l:W-R+2,r:W,t:w.y+d-7,b:w.y+d+7}),d=(w.must?[0,-8,8,-15,15,-22,22,-30,30,-38,38]:[0]).find(d=>!hits(box(d)))??(w.must?0:null);if(d==null)continue;
  boxes.push(box(d));names+=`<text class="name ${w.k}" x="${W-R+6}" y="${w.y+d+4}">${esc(w.t)}</text>`}
 s.innerHTML=grid+lines+dots+names;
 $('key').innerHTML=own?`<span>${fast?'Output tok/s':'Graphics memory, GB'}. Log scale</span>${fast?`<span>● measured</span><span>○ ${link(HOW,'estimate')}, bar meant to hold 80% of measurements</span>`:''}${odd?'<span>? speed not known</span>':''}${F.map(f=>`<span>${key(f.n)}${esc(f.name)}</span>`).join('')}`:(pool.some(m=>m.open)?`<span>● open weights${S.across=='memory'?', smallest to largest build':''}</span>`:'')+(pool.some(m=>!m.open)?'<span>○ closed</span>':'')+(level?chosen().map(f=>`<span>${key(f.n)}${esc(f.name)}${f.v.length?'':': no results'}</span>`).join(''):'<span>Months. 0 = released the same day as the first chosen model with that score</span>')+(time?'':'<span>Log scale</span>');
 own?readOwn(cur,top):read(cur,F)}

function read(m,F){
 $('read').innerHTML=`<h3>${link(page(m),esc(m.name))}</h3><p class="small">${esc(m.org)}, ${day(m.t)}, ${m.value==null?'no result on '+link(by().url,esc(by().name)):score(m)}${by().eci&&m.low!=null?` (${m.low.toFixed(0)} to ${m.high.toFixed(0)})`:''}</p><dl>`+
 (m.value==null?[]:F).map(f=>{const q=near(f,m);if(!q)return'';const d=(m.t-q.t)/MONTH,e=m.value-q.value;
  return`<div><dt>${key(f.n)}Closest ${esc(f.near)}</dt><dd>${link(page(q),esc(q.name))}<small>${day(q.t)}, ${esc(by().name)} ${text(q.value)}, ${Math.abs(d)<.5?'same month':`${months(d)} ${d>0?'earlier':'later'}`}${Math.abs(e)>3?`. Scores ${Math.abs(e).toFixed(0)} points ${e>0?'lower':'higher'}`:''}</small></dd></div>`}).join('')+
 (m.gb?`<div><dt>Graphics memory, 256k tokens</dt><dd>${m.gb.map(b=>link(b.source,b.gpu_gb.toFixed(0))).join(' to ')} GB</dd></div>`:'')+(m.price?`<div><dt>API, output</dt><dd>${link(m.price.url,money(m.price.out))}<small>per million tokens, ${esc(m.price.host)}</small></dd></div>`:'')+'</dl>'}

function tables(){const own=!!S.on,F=act(),label=t=>document.querySelectorAll(t+' td').forEach(c=>c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex].textContent),num=v=>`<span class="num">${v}</span>`;
 const row=([q,f])=>{const up=OPEN.filter(m=>m.value>=q.value),a=up[0],g=up.filter(m=>m.gb).sort((a,b)=>a.gb[1].gpu_gb-b.gb[1].gpu_gb)[0],p=up.filter(m=>m.price).sort((a,b)=>a.price.out-b.price.out)[0],d=a&&(a.t-q.t)/MONTH;
  return[`<b>${link(page(q),esc(q.name))}</b><small>${key(f.n)}${esc(f.name)}</small>`,day(q.t),num(link(scoreLink(q.slug),text(q.value))),
   a?`${link(page(a),esc(a.name))}<small>${day(a.t)}, ${a==q?'this model is open':Math.abs(d)<.5?'same month':`${months(d)} ${d<0?'before':'later'}`}</small>`:'not yet',
   g?`${link(g.gb[1].source,g.gb[1].gpu_gb.toFixed(0)+' GB')}<small>${esc(g.name)}, ${esc(g.gb[1].name)}</small>`:'–',p?`${link(p.price.url,money(p.price.out))}<small>${esc(p.name)}, ${esc(p.price.host)}</small>`:'–']};
 const tr=c=>`<tr>${c.map(c=>`<td>${c}</td>`).join('')}</tr>`;
 document.querySelectorAll('.by').forEach(x=>x.textContent=by().name);
 $('reach').closest('details').hidden=own;$('every-h').innerHTML=(own?['Model and build',S.score=='build'?'Agent score':esc(by().name),'Output tok/s','Memory']:['Model','Maker','Released',esc(by().name),'Weights']).map(t=>`<th>${t}</th>`).join('');
 $('every-t').textContent=own?'All dots in the chart':'All models in the chart';
 $('about').innerHTML=own&&S.score=='build'?`Coding agent: ${link(LOCAL,'Local LLM Leaderboard')}, the mean of DeepSWE and Terminal-Bench 2.1, tested with this exact build. In brackets the 95% interval.`:own?`${link(by().eci?'https://epoch.ai/eci':by().url,esc(by().name))} is for the full model. A smaller build of it loses some of the score.`:by().eci?`${link('https://epoch.ai/eci','ECI')} is Epoch's summary of many benchmarks in one number. Models with a similar score can have different strengths, and 2 to 3 points are within the error.`:`${link(by().url,esc(by().name))}: ${esc(by().about)} ${M.length} models tested, ${OPEN.length} with open weights. Best result at any reasoning setting.`;
 $('reach').innerHTML=F.flatMap(f=>f.v.map(q=>[q,f])).sort((a,b)=>b[0].t-a[0].t||b[0].value-a[0].value).slice(0,24).map(x=>tr(row(x))).join('');
 if(own){$('every').innerHTML=[...I].sort((a,b)=>b.value-a.value).map(i=>tr([link(i.url,esc(i.name)),num(result(i)),speed(i),room(i)||'–'])).join('');label('#every');return}
 $('every').innerHTML=[...M].reverse().filter(m=>shown(m)||F.some(f=>f.v.includes(m))).map(m=>tr([link(page(m),esc(m.name)),esc(m.org),day(m.t),num(text(m.value)),{open:'Open',closed:'Closed'}[m.weights]||'Not stated'])).join('');
 label('#reach');label('#every')}

const hit=e=>{const r=$('plot').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let b=null,d=34;for(const p of P){const q=Math.hypot(p.x-x,p.y-y);if(q<d){d=q;b=p.m}}return b};
$('plot').addEventListener('pointermove',e=>{if(e.pointerType=='touch')return;const h=hit(e);if(h!=hover){hover=h;draw()}});
$('plot').addEventListener('pointerleave',()=>{if(hover){hover=null;draw()}});
$('plot').addEventListener('click',e=>{const h=hit(e);if(h&&S.on){sel=h;hover=null;draw()}else if(h){pin=h;S.model=h.slug;hover=null;$('find-m').value=h.name;keep();draw()}});
$('fam').addEventListener('change',e=>{const i=e.target.dataset.i;slots[i]=e.target.value;keep();picks();document.querySelector(`#fam [data-i="${i}"]`).box.focus();draw();tables()});
for(const k of['across','up','since','show']){const el=$(k);if(k=='since')el.innerHTML=YEARS.map(y=>`<option>${y}</option>`).join('');el.value=S[k];el.addEventListener('change',()=>{S[k]=el.value;keep();draw();if(k=='show')tables()})}
combo($('find-m'),{typed:true,current:()=>S.model,shown:()=>bySlug.get(S.model)?.name||'',
 groups:()=>[['',[...ALL].sort((a,b)=>b.t-a.t).map(m=>({value:m.slug,name:m.name,extra:m.org}))]],
 pick:k=>{pin=bySlug.get(k);S.model=k;hover=null;if(pin.date.slice(0,4)<S.since){$('since').value=S.since=pin.date.slice(0,4);dress()}keep();draw()}});
// --- controls ---
const drawRig=rigBox($('mine')),fill=(id,o,v)=>{$(id).innerHTML=Object.entries(o).map(([k,t])=>`<option value="${k}"${k==v?' selected':''}>${t}</option>`).join('')};
function controls(){const own=!!S.on;for(const r of document.getElementsByName('on'))r.checked=!!r.value==own;
 $('mine').hidden=$('ctl-own').hidden=!own;$('ctl-all').hidden=own;$('fam').hidden=own&&S.score=='build';
 const n=b=>` (${FIT.filter(m=>of(b,slugOf(m))!=null).length} of ${FIT.length})`;
 $('by').innerHTML=own?`<option value="build"${S.score=='build'?' selected':''}>Coding agent, on the build itself</option>`+(S.score=='build'?options(n).replaceAll(' selected',''):options(n)):options();
 if(own){drawRig();$('ram-f').hidden=!MY.rig.some(u=>DEV[u[0]].kind=='gpu');fill('m-ctx',CTX,MY.ctx);fill('m-ram',RAM,MY.ram);fill('m-tps',TPS,MY.tps);$('m-x').value=S.x}
 dress()}
function again(){if(S.on)mine();controls();keep();draw();tables()}
for(const r of document.getElementsByName('on'))r.addEventListener('change',()=>{S.on=r.value&&rigText();again()});
for(const k in LINKED)$('m-'+k).addEventListener('change',e=>{MY[k]=e.target.value;again();changed('chart')});
$('m-x').addEventListener('change',e=>{S.x=e.target.value;keep();draw()});
onRig('chart',()=>{if(S.on)again()});
$('by').addEventListener('change',e=>{const v=e.target.value;S.score=v=='build'?'build':S.on?'model':S.score;v=='build'?again():judge(v)});
onChange(()=>{load();if(!S.model)pin=auto();hover=null;again()});
if(S.on)mine();controls();picks();tables();new ResizeObserver(draw).observe($('plot'));addEventListener('look',()=>draw());
