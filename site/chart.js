// The chart: every scored model against families the reader knows. Families are in data/families.toml.
// Emits class names only; colours are in theme.css, placement in layout.css.
import{combo,dress}from'./pick.js';
import{D,by,value,text,link as scoreLink,judge,onChange,options,address}from'./score.js';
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
const START={vs:'anthropic,openai,google',model:'',across:'date',up:'score',since:YEARS.at(-2)||YEARS[0],show:'open'};
const ALLOWED={across:['date','price','memory'],up:['score','behind'],since:YEARS,show:['open','closed','all']};
const S={...START};let hover=null;
{let from={};const q=new URLSearchParams(location.search);
 if(location.search)from=Object.fromEntries(q);else try{from=JSON.parse(localStorage.okclanker_chart||'{}')}catch{}
 for(const k in START){const v=from[k];if(typeof v!='string')continue;
  if(k=='vs'?v.split(',').every(f=>!f||FAM.has(f)):k=='model'?bySlug.has(v):ALLOWED[k].includes(v))S[k]=v}}
let slots=[...new Set(S.vs.split(','))].slice(0,3);while(slots.length<3)slots.push('');
let pin=bySlug.get(S.model)||auto();
// the choice goes into the address, so it can be shared, and into the browser for next time
function keep(){S.vs=slots.join(',').replace(/,+$/,'');
 const q=new URLSearchParams(location.search);for(const k in START)S[k]==START[k]?q.delete(k):q.set(k,S[k]);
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

let P=[]; // what can be pointed at: {m,x,y}
function draw(){
 const s=$('plot'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const F=act(),time=S.across=='date',level=S.up=='score',narrow=W<560,R=time?14:narrow?108:124,L=44,T=16,B=time?46:34;
 $('since-f').hidden=!time;
 const t0=Date.parse(S.since+'-01-01'),t1=M.at(-1).t+25*DAY,val=m=>m.value==null?null:level?m.value:behind(m),at=m=>time?m.t:S.across=='price'?m.price?.out:m.gb?.[1].gpu_gb;
 const ok=m=>at(m)!=null&&val(m)!=null&&(!time||m.t>=t0),inF=m=>F.some(f=>f.v.includes(m));
 const pool=M.filter(m=>(shown(m)||m==pin)&&ok(m)&&!((time||!level)&&inF(m))),marks=time&&level?F.flatMap(f=>f.v.filter(ok)):[],all=[...pool,...marks];
 if(!all.length){P=[];s.innerHTML=`<text x="${L}" y="40">0 models</text>`;$('key').innerHTML='';read(hover||pin,F);return}
 const V=all.map(val);if(!level)V.push(0);
 let y0=Math.min(...V),y1=Math.max(...V);const pad=(y1-y0)*.05+1;y0-=pad;y1+=pad;
 const xs=all.flatMap(m=>S.across=='memory'?m.gb.map(b=>b.gpu_gb):[at(m)]),x0=time?t0:Math.min(...xs)/1.35,x1=time?t1:Math.max(...xs)*1.35;
 const X=time?v=>L+(v-x0)/(x1-x0)*(W-L-R):v=>L+Math.log(v/x0)/Math.log(x1/x0)*(W-L-R),Y=v=>T+(y1-v)/(y1-y0)*(H-T-B);
 const line=(a,b,c,d,k)=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" class="${k}"/>`;
 let grid='';const step=[1,2,5,10,20].find(k=>(y1-y0)/k<9)||50;
 for(let v=Math.ceil(y0/step)*step;v<=y1;v+=step)grid+=line(L,Y(v),W-R,Y(v),'grid')+`<text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v}${level&&!by().eci?'%':''}</text>`;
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
 else for(const v of S.across=='price'?[.05,.1,.2,.5,1,2,5,10,20,50,100]:[4,8,16,24,32,48,64,96,128,192,256])if(v>x0&&v<x1)grid+=tick(X(v),S.across=='price'?'$'+v:v,'middle');
 const cur=hover||pin,show=cur&&ok(cur),tie=show?F.map(f=>near(f,cur)):[],boxes=[];
 const hits=b=>boxes.some(q=>q.l<b.r&&q.r>b.l&&q.t<b.b&&q.b>b.t),taken=(x,y,r)=>boxes.push({l:x-r,r:x+r,t:y-r,b:y+r});
 // a label finds its own free spot or stays out; those that must show may move away, with a line back
 const NEXT=[['start',9,4],['end',-9,4],['middle',0,-10],['middle',0,20],['start',7,-8],['start',7,17],['end',-7,-8],['end',-7,17]],STEP=[['end',-9,-3],['middle',-4,-11]],FAR=[24,40,56,72].flatMap(d=>[['middle',0,-d],['middle',0,d+8],['end',-6,-d],['start',6,-d],['end',-6,d+8],['start',6,d+8]]);
 const put=(x,y,t,k,must,step)=>{const w=t.length*(k.includes('now')?7.5:7.2)+4;
  for(const[a,dx,dy]of[...(step?STEP:[]),...NEXT,...(must?FAR:[])]){
   const l=x+dx-(a=='end'?w:a=='middle'?w/2:0),b={l,r:l+w,t:y+dy-12,b:y+dy+3};
   if(b.l<L||b.r>W-2||b.t<2||b.b>H-B||hits(b))continue;
   boxes.push(b);return(Math.abs(dy)>22?line(x,y,Math.min(Math.max(x,b.l+6),b.r-6),dy<0?b.b:b.t,'lead'):'')+`<text class="name ${k}" x="${x+dx}" y="${y+dy}" text-anchor="${a}">${esc(t)}</text>`}
  return must?`<text class="name ${k}" x="${Math.min(x+9,W-w)}" y="${y-10}">${esc(t)}</text>`:''};
 P=pool.map(m=>({m,x:X(at(m)),y:Y(val(m))}));P.forEach(p=>taken(p.x,p.y,4));
 let lines='',dots='',names='';const want=[]; // labels by importance
 if(show)want.push({p:0,x:X(at(cur)),y:Y(val(cur)),t:cur.name,k:'fam now',must:true});
 if(level)for(const f of F){
  if(time){let d='';f.v.forEach((m,i)=>{const n=f.v[i+1];if(n&&n.t<t0)return;const x=X(Math.max(m.t,t0));d+=(d?'V':`M${x} `)+Y(m.value)+'H'+X(n?n.t:t1)});
   lines+=`<path d="${d}" class="fam-line s${f.n}"/>`;
   for(const m of f.v)if(m.t>=t0){const x=X(m.t),y=Y(m.value),on=tie.includes(m),r=on?6:4;P.push({m,x,y});taken(x,y,5);
    lines+=mark(f.n,x,y,r);want.push({p:on?1:2,x,y,t:short(m.name),k:on?'fam now':'fam',must:on,step:true})}}
  else for(const m of[...f.v].reverse()){if(m.value<y0||m.value>y1)continue;const y=Y(m.value),on=tie.includes(m);
   lines+=line(L,y,W-R,y,`fam-rule s${f.n}${on?' now':''}`);want.push({p:on?1:2,y,t:short(m.name),k:on?'fam now':'fam',must:on,side:true})}}
 if(show&&level&&time)lines+=line(L,Y(cur.value),W-R,Y(cur.value),'level');
 let high=0;for(const m of pool){const rec=m.value>high;if(rec)high=m.value;want.push({p:rec?3:m.price||m.gb?4:5,x:X(at(m)),y:Y(val(m)),t:m.name,k:'',t0:m.t})}
 for(const m of pool){const x=X(at(m)),y=Y(val(m)),on=m==cur;
  if(S.across=='memory'){const a=X(m.gb[0].gpu_gb);dots+=line(a,y,x,y,'range')+line(a,y-4,a,y+4,'range')}
  dots+=`<circle cx="${x}" cy="${y}" r="${m.open?on?8:4.5:on?6:3.5}" class="${m.open?'open':'shut'}"/>`+(on?`<circle cx="${x}" cy="${y}" r="11" class="ring"/>`:'')}
 want.sort((a,b)=>a.p-b.p||(b.t0||0)-(a.t0||0));const seen=new Set,crowded=time&&t1-t0>400*DAY;
 for(const w of want){const id=w.t+w.x;if(seen.has(id)||w.p>3&&(narrow||crowded))continue;seen.add(id);
  if(!w.side){names+=put(w.x,w.y,w.t,w.k,w.must,w.step);continue}
  const box=d=>({l:W-R+2,r:W,t:w.y+d-7,b:w.y+d+7}),d=(w.must?[0,-8,8,-15,15]:[0]).find(d=>!hits(box(d)))??(w.must?0:null);if(d==null)continue;
  boxes.push(box(d));names+=`<text class="name ${w.k}" x="${W-R+6}" y="${w.y+d+4}">${esc(w.t)}</text>`}
 s.innerHTML=grid+lines+dots+names;
 $('key').innerHTML=(pool.some(m=>m.open)?`<span>● open weights${S.across=='memory'?', smallest to largest build':''}</span>`:'')+(pool.some(m=>!m.open)?'<span>○ closed</span>':'')+(level?chosen().map(f=>`<span>${key(f.n)}${esc(f.name)}${f.v.length?'':': no results'}</span>`).join(''):'<span>Months. 0 = released the same day as the first chosen model with that score</span>')+(time?'':'<span>Log scale</span>');
 read(cur,F)}

function read(m,F){
 $('read').innerHTML=`<h3>${link(page(m),esc(m.name))}</h3><p class="small">${esc(m.org)}, ${day(m.t)}, ${m.value==null?'no result on '+link(by().url,esc(by().name)):score(m)}${by().eci&&m.low!=null?` (${m.low.toFixed(0)} to ${m.high.toFixed(0)})`:''}</p><dl>`+
 (m.value==null?[]:F).map(f=>{const q=near(f,m);if(!q)return'';const d=(m.t-q.t)/MONTH,e=m.value-q.value;
  return`<div><dt>${key(f.n)}Closest ${esc(f.near)}</dt><dd>${link(page(q),esc(q.name))}<small>${day(q.t)}, ${esc(by().name)} ${text(q.value)}, ${Math.abs(d)<.5?'same month':`${months(d)} ${d>0?'earlier':'later'}`}${Math.abs(e)>3?`. Scores ${Math.abs(e).toFixed(0)} points ${e>0?'lower':'higher'}`:''}</small></dd></div>`}).join('')+
 (m.gb?`<div><dt>Graphics memory, 256k tokens</dt><dd>${m.gb.map(b=>link(b.source,b.gpu_gb.toFixed(0))).join(' to ')} GB</dd></div>`:'')+(m.price?`<div><dt>API, output</dt><dd>${link(m.price.url,money(m.price.out))}<small>per million tokens, ${esc(m.price.host)}</small></dd></div>`:'')+'</dl>'}

function tables(){const F=act(),label=t=>document.querySelectorAll(t+' td').forEach(c=>c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex].textContent),num=v=>`<span class="num">${v}</span>`;
 const row=([q,f])=>{const up=OPEN.filter(m=>m.value>=q.value),a=up[0],g=up.filter(m=>m.gb).sort((a,b)=>a.gb[1].gpu_gb-b.gb[1].gpu_gb)[0],p=up.filter(m=>m.price).sort((a,b)=>a.price.out-b.price.out)[0],d=a&&(a.t-q.t)/MONTH;
  return[`<b>${link(page(q),esc(q.name))}</b><small>${key(f.n)}${esc(f.name)}</small>`,day(q.t),num(link(scoreLink(q.slug),text(q.value))),
   a?`${link(page(a),esc(a.name))}<small>${day(a.t)}, ${a==q?'this model is open':Math.abs(d)<.5?'same month':`${months(d)} ${d<0?'before':'later'}`}</small>`:'not yet',
   g?`${link(g.gb[1].source,g.gb[1].gpu_gb.toFixed(0)+' GB')}<small>${esc(g.name)}, ${esc(g.gb[1].name)}</small>`:'–',p?`${link(p.price.url,money(p.price.out))}<small>${esc(p.name)}, ${esc(p.price.host)}</small>`:'–']};
 const tr=c=>`<tr>${c.map(c=>`<td>${c}</td>`).join('')}</tr>`;
 document.querySelectorAll('.by').forEach(x=>x.textContent=by().name);
 $('about').innerHTML=by().eci?`${link('https://epoch.ai/eci','ECI')} is Epoch's summary of many benchmarks in one number. Models with a similar score can have different strengths, and 2 to 3 points are within the error.`:`${link(by().url,esc(by().name))}: ${esc(by().about)} ${M.length} models tested, ${OPEN.length} with open weights. Best result at any reasoning setting.`;
 $('reach').innerHTML=F.flatMap(f=>f.v.map(q=>[q,f])).sort((a,b)=>b[0].t-a[0].t||b[0].value-a[0].value).slice(0,24).map(x=>tr(row(x))).join('');
 $('every').innerHTML=[...M].reverse().filter(m=>shown(m)||F.some(f=>f.v.includes(m))).map(m=>tr([link(page(m),esc(m.name)),esc(m.org),day(m.t),num(text(m.value)),{open:'Open',closed:'Closed'}[m.weights]||'Not stated'])).join('');
 label('#reach');label('#every')}

const hit=e=>{const r=$('plot').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let b=null,d=34;for(const p of P){const q=Math.hypot(p.x-x,p.y-y);if(q<d){d=q;b=p.m}}return b};
$('plot').addEventListener('pointermove',e=>{if(e.pointerType=='touch')return;const h=hit(e);if(h!=hover){hover=h;draw()}});
$('plot').addEventListener('pointerleave',()=>{if(hover){hover=null;draw()}});
$('plot').addEventListener('click',e=>{const h=hit(e);if(h){pin=h;S.model=h.slug;hover=null;$('find-m').value=h.name;keep();draw()}});
$('fam').addEventListener('change',e=>{const i=e.target.dataset.i;slots[i]=e.target.value;keep();picks();document.querySelector(`#fam [data-i="${i}"]`).box.focus();draw();tables()});
for(const k of['across','up','since','show']){const el=$(k);if(k=='since')el.innerHTML=YEARS.map(y=>`<option>${y}</option>`).join('');el.value=S[k];el.addEventListener('change',()=>{S[k]=el.value;keep();draw();if(k=='show')tables()})}
combo($('find-m'),{typed:true,current:()=>S.model,shown:()=>bySlug.get(S.model)?.name||'',
 groups:()=>[['',[...ALL].sort((a,b)=>b.t-a.t).map(m=>({value:m.slug,name:m.name,extra:m.org}))]],
 pick:k=>{pin=bySlug.get(k);S.model=k;hover=null;if(pin.date.slice(0,4)<S.since){$('since').value=S.since=pin.date.slice(0,4);dress()}keep();draw()}});
$('by').addEventListener('change',e=>judge(e.target.value));
onChange(()=>{load();if(!S.model)pin=auto();hover=null;$('by').value=by().id;dress();draw();tables()});
$('by').innerHTML=options();picks();tables();new ResizeObserver(draw).observe($('plot'));addEventListener('look',()=>draw());
