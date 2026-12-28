// Filters and tables. Emits class names only; looks live in theme.css, placement in layout.css.
import{search}from'./fuzzy.js';
import{D,by as judgedBy,value,text,link as scoreLink,range,judge,onChange,options}from'./score.js';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const link=(u,t)=>`<a href="${esc(u)}">${t}</a>`;
const by=Object.fromEntries(D.models.map(m=>[m.id,m])),P=Object.fromEntries(D.hosts.map(p=>[p.id,p]));
const DEV=Object.fromEntries(D.devices.map(d=>[d.id,d]));
for(const n of[4,6,8,10,11,12,16,20,24])DEV[`gpu-${n}gb`]={id:`gpu-${n}gb`,name:`Any ${n} GB card`,memory_gb:n,kind:'gpu',any:true};
const byMem=(a,b)=>a.memory_gb-b.memory_gb||a.name.localeCompare(b.name,'en',{numeric:true}),byName=(a,b)=>chip(a).localeCompare(chip(b),'en',{numeric:true})||a.memory_gb-b.memory_gb;
// "MacBook Pro M5 Max 64 GB" sorts as M5, then M5 Max, then memory
const chip=d=>d.name.replace(/ \d+ GB$/,'').replace(/ Pro$/,' 1').replace(/ Max$/,' 2');
const GRP=[['Graphics cards','gpu','',byMem],['MacBook Air and Neo','mac',/^MacBook (Air|Neo)/,byName],['MacBook Pro','mac',/^MacBook Pro/,byName],['Desktop Macs','mac',/^Mac (mini|Studio)/,byMem],['Small AI computers','unified','',byMem]].map(([n,k,m,by])=>[n,Object.values(DEV).filter(d=>d.kind==k&&!d.any&&d.name.match(m)).sort(by).map(d=>d.id)]);
GRP.splice(1,0,['Other graphics cards',Object.values(DEV).filter(d=>d.any).map(d=>d.id)]);
// other words people type for a device
const ALSO=d=>[d.name,d.kind=='mac'?'apple silicon mac'+(d.name.startsWith('MacBook')?' laptop':' desktop'):d.id.startsWith('rtx')?'nvidia geforce gpu':d.id.startsWith('rx-')?'amd radeon gpu':d.any?'gpu graphics nvidia geforce amd radeon intel arc':d.id.startsWith('ryzen')?'amd strix halo unified':'nvidia unified'];
const RAM={0:'Not used',8:'8 GB',16:'16 GB',32:'32 GB',64:'64 GB',128:'128 GB'};
const ECI='https://epoch.ai/eci';
const CTX={32768:'32k tokens',131072:'128k tokens',262144:'256k tokens'};
const FW={any:'Any'};for(const e of['llama.cpp',...D.models.flatMap(m=>(m.build||[]).map(b=>b.engine)),...D.runs.map(r=>r.engine)])FW[e]=e;
let S={route:'own',lic:'any',rig:[['rtx-4090',1]],pool:true,ctx:'32768',ram:'0',tps:'0',est:false,fw:'any',max:'0',ver:true,sort:'score'},all=false,find='',open=new Set;
try{Object.assign(S,JSON.parse(localStorage.slopindex2||'{}'))}catch{}
S.rig=(Array.isArray(S.rig)?S.rig:[]).filter(u=>DEV[u[0]]&&u[1]>0);if(!S.rig.length)S.rig=[['rtx-4090',1]];if(!FW[S.fw])S.fw='any';

const units=()=>S.rig.reduce((n,u)=>n+u[1],0),pooled=()=>S.pool&&units()>1;
const rigName=()=>S.rig.map(u=>(u[1]>1||S.rig.length>1?u[1]+'× ':'')+DEV[u[0]].name).join(' + ');
// what a build has to fit in: the whole rig, or each device on its own
const targets=()=>pooled()?[{name:'pooled',gb:S.rig.reduce((n,u)=>n+u[1]*DEV[u[0]].memory_gb,0),uni:S.rig.some(u=>DEV[u[0]].kind!='gpu'),nv:S.rig.every(u=>u[0].startsWith('rtx'))}]:[...new Set(S.rig.map(u=>u[0]))].map(i=>({id:i,name:DEV[i].name,gb:DEV[i].memory_gb,uni:DEV[i].kind!='gpu',nv:i.startsWith('rtx')}));
// leaderboard figure is for 262,144 tokens; only the part that grows with context is scaled
// a mixture-of-experts build can keep its experts in system RAM; a build with no memory figure is judged by file size
const fits=(m,b,t)=>{
 if(b.engine=='TabbyAPI'&&!t.nv)return null;
 if(!b.gpu_gb)return b.file_gb<=t.gb?{t,n:b.file_gb,file:true}:null;
 const n=(t.uni?b.unified_gb:b.gpu_gb)-m.context_gb*(1-S.ctx/262144);
 if(n<=t.gb)return{t,n};
 return!t.uni&&b.engine=='llama.cpp'&&b.experts_gb&&b.experts_gb<=+S.ram&&n-b.experts_gb<=t.gb?{t,n:n-b.experts_gb,ram:b.experts_gb}:null};
// Nobody measured it: a range from memory bandwidth, or from GPU cores for the prompt. docs/speed.md has the formula and its error.
const T=D.speed.test;
// newest date any value was read
const ASOF=JSON.stringify(D).match(/"checked":"\d{4}-\d\d-\d\d/g).sort().at(-1).slice(-10);
// offers added by hand come after the daily ones in the file
for(const m of D.models)m.api?.offer.sort((a,b)=>a.out+3*a.in-b.out-3*b.in);
const HOW='https://github.com/sveitser/slopindex/blob/main/docs/speed.md';
const guess=(m,b,f)=>{
 const z=m.size,d=DEV[f.t.id];if(!z||!d?.bandwidth_gb_s||f.ram||b.engine!='llama.cpp'||units()>1)return null;
 const o=D.speed.output.find(o=>o.backend==d.backend&&(o.moe||z.active_b>=z.params_b)),p=z.prompt_estimate&&D.speed.prompt.find(p=>p.generation==d.generation);
 if(!o)return null;
 const t=1000/(b.file_gb*z.active_b/z.params_b/(d.bandwidth_gb_s*o.efficiency)*1000+z.layers*o.layer_ms+o.token_ms);
 // [low end of the error bar, high end, estimate]; some Macs come with more than one GPU size
 const c=d.gpu_cores,C=d.gpu_cores_max||c,s=p&&p.k/z.active_b;
 return{out:[t*o.low,t*o.high,t],prompt:p&&[c*s*p.low,C*s*p.high,Math.sqrt(c*C)*s]}};
const licOk=m=>S.lic=='any'||(S.lic=='open'?m.tier!='closed':m.tier=='free');
const money=n=>'$'+(n>=.1?n.toFixed(2):n.toFixed(3)),slug=m=>m.eci?.source.split('/').pop(),result=m=>m.eci&&value(slug(m)),rate=m=>result(m)??-1;
// measured, or the low end of the error bar if those are switched on
const top=(x,k='decode_tok_s')=>Math.max(0,...x.runs.map(r=>r.speed[k]||0))||(S.est&&x.est?.[k=='decode_tok_s'?'out':'prompt']?.[0])||0;
const first=()=>S.route=='own'&&!judgedBy().eci?'eci':'score';
function rows(){
 const r=[];
 for(const m of D.models){if(!licOk(m))continue;
  if(S.route=='any'){const h=(m.api?.offer||[]).filter(h=>!+S.max||h.out<=+S.max);if(h.length)r.push({m,h,out:h[0].out})}
  else if(S.route=='tee'){const o=(m.confidential||[]).filter(o=>!S.ver||P[o.host].attestation=='verified').filter(o=>!+S.max||o.out<=+S.max).sort((a,b)=>a.out-b.out);if(o.length)r.push({m,o,out:o[0].out})}
  else{const T=targets(),mine=D.runs.filter(x=>x.model==m.id&&x.device.every(d=>S.rig.some(u=>u[0]==d.id&&u[1]>=d.count))),used=new Set;
   for(const b of m.build||[]){
    const fit=T.map(t=>fits(m,b,t)).filter(Boolean);
    const runs=mine.filter(x=>x.build==b.name&&x.engine==b.engine&&b.url.startsWith(x.url));runs.forEach(x=>used.add(x));
    if((fit.length||runs.length)&&(S.fw=='any'||S.fw==b.engine))r.push({m,b,fit,runs,est:!runs.length&&fit.length?guess(m,b,fit[0]):null})}
   // measured on this device, but no agent score for that exact build
   const rest={};for(const x of mine)if(!used.has(x)&&(S.fw=='any'||S.fw==x.engine))(rest[x.build+x.url+x.engine]??=[]).push(x);
   for(const runs of Object.values(rest))r.push({m,fit:[],runs})}}
 const own=S.route=='own',key={score:x=>own?-(x.b?.score||0):-rate(x.m),price:x=>x.out,speed:x=>-top(x),prompt:x=>-top(x,'prefill_tok_s'),eci:x=>-rate(x.m)}[S.sort]||(x=>-rate(x.m));
 return r.filter(x=>!own||!+S.tps||top(x)>=+S.tps).sort((a,b)=>key(a)-key(b)||rate(b.m)-rate(a.m))}

const LO=148,HI=184,pos=v=>(v-LO)/(HI-LO)*100;
const REF=[['Nov ’25',152.7],['Apr ’26',163.01],['Sep ’26',169.43],['Dec ’26',177.25]];
const RUNG=[
 ['Limited access','gpt-ada',null,'eci'],
 ['Any API','claude-opus-5.6',{route:'any',lic:'any'},'eci'],
 ['Open weights, confidential','kimi-k3.1-pro',{route:'tee',lic:'any',ver:true},'eci'],
 ['MIT / Apache','deepseek-v4.1-flash-1017',{route:'any',lic:'free'},'eci'],
 ['24 GB GPU','muse-glimmer-1.5',{route:'own',lic:'any',rig:[['rtx-4090',1]],ctx:'32768',ram:'0',tps:'0',fw:'any'},'eci_4bit','4-bit']];
const same=p=>p&&Object.entries(p).every(([k,v])=>JSON.stringify(S[k])==JSON.stringify(v));
function scale(){
 $('scale').innerHTML=`<div class="row axis"><div class="who">${link(ECI,'Epoch ECI')}, best by date</div><div>${REF.map(r=>`<span style="--x:${pos(r[1])}%">${r[0]}</span>`).join('')}</div><div></div></div>`+
 RUNG.map((r,i)=>{const m=by[r[1]],v=m[r[3]],on=!!same(r[2]);return `<div class="row rung${on?' on':''}"><div class="who">${r[2]?`<button type="button" data-i="${i}" aria-pressed="${on}">${r[0]}</button>`:`<b>${r[0]}</b>`}<small>${link(m.url,esc(m.name))}${r[4]?', '+r[4]:''}</small></div><div class="tr">${REF.map(x=>`<i style="--x:${pos(x[1])}%"></i>`).join('')}<span class="ci" style="--x:${pos(v.low)}%;--w:${pos(v.high)-pos(v.low)}%"></span><span class="pt" style="--x:${pos(v.value)}%"></span></div><div class="val" title="${v.low} to ${v.high}">${link(v.source,v.value.toFixed(1))}</div></div>`}).join('')}

const sel=(k,lab,o)=>`<label class="f"><span>${lab}</span><select id="s-${k}" name="${k}">${o}</select></label>`,opt=(o,k)=>Object.entries(o).map(([v,t])=>`<option value="${v}"${S[k]==v?' selected':''}>${t}</option>`).join('');
function controls(){
 for(const n of['route','lic'])for(const e of document.getElementsByName(n))e.checked=e.value==S[n];
 const own=S.route=='own',cards=S.rig.every(u=>DEV[u[0]].kind=='gpu');$('rig').hidden=!own;
 if(own)$('rig').innerHTML=`<legend>Devices</legend><div class="rig">`+S.rig.map((u,i)=>`<div class="unit"><select data-n="${i}" aria-label="Count">${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}"${n==u[1]?' selected':''}>${n}×</option>`).join('')}</select><div class="combo"><input data-d="${i}" type="text" role="combobox" aria-label="Device" aria-expanded="false" aria-autocomplete="list" aria-controls="dl-${i}" autocomplete="off" spellcheck="false" value="${esc(DEV[u[0]].name)}"><div class="list" id="dl-${i}" role="listbox" aria-label="Devices" hidden></div></div>${DEV[u[0]].url?link(DEV[u[0]].url,'Spec'):'<span></span>'}${S.rig.length>1?`<button type="button" class="cp q" data-x="${i}">Remove</button>`:''}</div>`).join('')+
  `<div class="row2"><button type="button" class="cp q" id="add">Add device</button>${units()>1?`<label><input type="radio" name="pool" value="1"${S.pool?' checked':''}><span>Pool memory</span></label><label><input type="radio" name="pool" value=""${S.pool?'':' checked'}><span>Each on its own</span></label>${S.pool?`<small class="small">${link(cards?'https://github.com/ggml-org/llama.cpp/blob/master/docs/multi-gpu.md':'https://github.com/ggml-org/llama.cpp/blob/master/tools/rpc/README.md',cards?'llama.cpp multi-GPU':'llama.cpp RPC')}</small>`:''}`:''}</div></div>`;
 $('opts').innerHTML=`<label class="f"><span>Judge by</span><select id="s-by" name="by">${options()}</select></label>`+(own?sel('ctx','Context',opt(CTX,'ctx'))+(S.rig.some(u=>DEV[u[0]].kind=='gpu')?sel('ram','System RAM',opt(RAM,'ram')):'')+sel('tps','Min output tok/s',opt({0:'Any',15:'15',30:'30',60:'60',100:'100'},'tps'))+`<label class="chk"><input type="checkbox" id="s-est" name="est"${S.est?' checked':''}>Filter and sort estimates too</label>`+sel('fw','Framework',opt(FW,'fw'))+sel('sort','Sort by',opt({score:'Agent score',speed:'Output tok/s',prompt:'Prompt tok/s',eci:judgedBy().name},'sort'))
  :sel('max','Max $/M out',opt({0:'Any',0.5:'$0.50','2':'$2','10':'$10'},'max'))+sel('sort','Sort by',opt({score:judgedBy().name,price:'Price, output'},'sort'))+(S.route=='tee'?`<label class="chk"><input type="checkbox" id="s-ver" name="ver"${S.ver?' checked':''}>Attestation passed</label>`:''))}

const bar=(v,lo,hi,s)=>`<span class="meter ${s||''}"><i style="--w:${Math.max(3,Math.min(100,(v-lo)/(hi-lo)*100))}%"></i></span>`;
const name=m=>`<b>${link(m.url,esc(m.name))}</b><small>${esc(m.org)}, ${link(m.licence_url,esc(m.licence))}</small>${m.framework?`<small>${m.framework.map(f=>link(f.url,esc(f.name))).join(', ')}</small>`:''}`;
const num=(m,b)=>result(m)!=null?`<span class="num">${link(scoreLink(slug(m)),text(result(m)))}</span>${b?bar(result(m),...range(),'s'):''}`:judgedBy().eci?'–':'not tested';
const ST={verified:['✓','Passed'],incomplete:['–','Incomplete'],failed:['✕','Failed'],unreachable:['?','Unreachable']},st=p=>`<span class="st" data-i="${ST[p.attestation][0]}">${link(p.attestation_url,ST[p.attestation][1])}</span>`;
const prec=o=>o.precision?esc(o.precision.toUpperCase()):'precision not stated';
const cents=n=>n<.01?'$'+n:money(n);
const price=(a,o)=>`<span class="num">${link(o.source||a.source,money(o.in)+' / '+money(o.out))}</span><small>${o.cached_in?`cached in ${cents(o.cached_in)}<br>`:''}${esc(o.host)}${o.precision?', '+prec(o):''}</small>`;
const label=t=>document.querySelectorAll(t+' td').forEach(c=>c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex].textContent);
const by1=u=>{const p=new URL(u);return p.host=='huggingface.co'?p.pathname.split('/')[1]:p.host};
const build=x=>{const r=x.runs[0];return x.b?`${link(x.b.url,esc(x.b.name))}<small>${esc(x.b.by)}, ${esc(x.b.engine)}, ${x.b.file_gb.toFixed(0)} GB file</small>`:`${link(r.url,esc(r.build))}<small>${esc(by1(r.url))}, ${esc(r.engine)}${r.file_gb?`, ${r.file_gb} GB file`:''}</small>`};
const mem=x=>x.fit.length?x.fit.map(f=>`<span class="num">${link(x.b.source||x.b.url,f.n.toFixed(1))} of ${f.t.gb} GB</span>${f.file?'<small>file only, context extra</small>':''}${f.ram?`<small>and ${link(x.b.source,f.ram.toFixed(1))} GB RAM</small>`:''}${S.rig.length>1||pooled()?`<small>${esc(f.t.name)}</small>`:''}${bar(f.n,0,f.t.gb)}`).join(''):'–';
const on=r=>r.device.map(d=>`${d.count}× ${DEV[d.id].name}`).join(' + ');
const sig=n=>{const k=10**Math.max(0,Math.floor(Math.log10(n))-1);return (Math.round(n/k)*k).toLocaleString('en')};
// error bars share one log scale per column, so rows compare
const SPAN={out:[2,1000],prompt:[15,25000]},spot=(n,k)=>{const[a,b]=SPAN[k];return(100*Math.min(1,Math.max(0,Math.log(n/a)/Math.log(b/a)))).toFixed(1)+'%'};
const rough=(r,k)=>r?`<span class="num est">${link(HOW,'≈ '+sig(r[2]))}</span><small>${sig(r[0])} to ${sig(r[1])}</small><span class="eb" aria-hidden="true" style="--a:${spot(r[0],k)};--z:${spot(r[1],k)};--p:${spot(r[2],k)}"></span>`:'–';
const dot=(n,k)=>`<span class="eb m" aria-hidden="true" style="--p:${spot(n,k)}"></span>`;
const tps=x=>x.runs.length?x.runs.map(r=>{const t=r.speed.decode_tok_s;return `<span class="num">${link(r.source.url,t>=100?t.toFixed(0):+t.toFixed(1))}</span>${units()>1?`<small>${esc(on(r))}</small>`:''}${dot(t,'out')}`}).join(''):rough(x.est?.out,'out');
// time to read a prompt that fills the chosen context, at the measured speed; most runs used a 4k prompt and longer ones are slower
const wait=n=>n<9.5?n.toFixed(1)+' s':n<90?n.toFixed(0)+' s':(n/60).toFixed(0)+' min';
const pre=x=>{const R=x.runs.filter(r=>r.speed.prefill_tok_s);return R.length?R.map(r=>{const p=r.speed.prefill_tok_s;return `<span class="num">${link(r.source.url,p.toLocaleString('en'))}</span><small>${CTX[S.ctx].split(' ')[0]}: ${wait(S.ctx/p)} or more</small>${dot(p,'prompt')}`}).join(''):rough(x.est?.prompt,'prompt')};
function draw(){
 const R=rows(),keep=find.trim()&&new Set(search(find,[...new Set(R.map(x=>x.m))],m=>[m.name,[m.org,m.id,m.licence,...(m.framework||[]).map(f=>f.name)].join(' ')])),V=keep?R.filter(x=>keep.has(x.m)):R;let h,b;
 if(S.route=='own'){
  h=['Model','Build','Memory','Output tok/s','Prompt tok/s','Agent score',judgedBy().name,'API $/M in / out'];
  b=x=>[name(x.m),build(x)+'<!--more-->',mem(x),tps(x),pre(x),x.b?.score?`<span class="num">${link(x.b.source,x.b.score.toFixed(0))}</span> <small class="same">${x.b.low.toFixed(0)} to ${x.b.high.toFixed(0)}${x.b.provisional?', provisional':''}</small>${bar(x.b.score,0,100,'s')}`:'–',num(x.m),x.m.api?price(x.m.api,x.m.api.offer[0]):'–'];}
 else if(S.route=='tee'){
  h=['Model',judgedBy().name,'$/M in / out','Hosts'];
  b=x=>[name(x.m),num(x.m,1),`<span class="num">${link(x.o[0].source,money(x.o[0].in)+' / '+money(x.o[0].out))}</span><small>${esc(P[x.o[0].host].name)}</small>`,x.o.map(o=>`${st(P[o.host])} <small class="same">${link(P[o.host].url,esc(P[o.host].name))}, ${link(o.source,money(o.out)+' out')}</small>`).join('<br>')];}
 else{
  h=['Model',judgedBy().name,'$/M in / out','Hosts'];
  b=x=>{const a=x.m.api,o=x.h[0],n=a.hosts+a.offer.filter(o=>o.source).length;return[name(x.m),num(x.m,1),price(a,o),n>1?`<details><summary>${n} hosts</summary><ul>${a.offer.map(o=>`<li>${o.source?link(o.source,esc(o.host)):esc(o.host)}, ${prec(o)}, ${money(o.in)} / ${money(o.out)}${o.cached_in?`, cached in ${cents(o.cached_in)}`:''}</li>`).join('')}${n>a.offer.length?`<li>${link(a.source,`${n-a.offer.length} more`)}</li>`:''}</ul></details>`:esc(o.host)]};}
 // own hardware: one row per model, its other builds on request
 const group=L=>{const G=[];for(const x of L){const g=S.route=='own'&&G.find(g=>g[0].m==x.m);g?g.push(x):G.push([x])}return G},G=group(V);
 const N=all?G.length:12,tr=(x,c)=>`<tr${c?' class="sub2"':''}>${b(x).map((v,i)=>`<td>${c&&!i?`<b>${esc(x.m.name)}</b>`:v}</td>`).join('')}</tr>`;
 $('out').innerHTML=V.length?`<table class="stack"><thead><tr>${h.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${G.slice(0,N).map(g=>{const id=g[0].m.id,on=open.has(id),n=g.length-1,h=tr(g[0]);return (n?h.replace('<!--more-->',`<button type="button" class="ln" data-o="${id}" aria-expanded="${on}">${on?'Hide':n+' more'} build${n>1||on?'s':''}</button>`):h)+(on?g.slice(1).map(x=>tr(x,1)).join(''):'')}).join('')}</tbody></table>${S.route=='own'&&V.some(x=>x.est)?`<p class="small add">● measured &nbsp; ○ <a href="#tests">estimate</a>, error bar meant to hold 80% of measurements; on unseen models it held ${Math.min(...T.map(t=>t.inside_pct))} to ${Math.max(...T.map(t=>t.inside_pct))}%. Log scale.</p>`:''}${G.length>N?`<button type="button" class="cp more" id="more">Show all ${G.length}</button>`:''}`:`<p class="none">0 results</p>`;
 if(V.length)label('#out');
 const one=S.rig.length==1&&S.rig[0][1]==1,u=S.route=='own'?`/for/${one?S.rig[0][0]:S.rig.map(r=>r[1]+'x-'+r[0]).join('+')}.md`:S.route=='tee'?'/for/confidential.md':S.lic=='any'?'/for/any-api.md':`/for/any-api-${S.lic}.md`;
 $('mdurl').textContent=u;
 $('md').textContent=`# ${S.route=='own'?rigName():S.route=='tee'?'Confidential hosts':'Any API'}\n\nfilters: ${judgedBy().eci?'':`judged_by=${judgedBy().id} `}licence=${S.lic}${S.route=='own'?` context=${S.ctx} system_ram_gb=${S.ram} min_tok_s=${S.tps} engine=${S.fw}${units()>1?` memory=${S.pool?'pooled':'separate'}`:''}`:''}\nchecked: ${ASOF}\n\n`+group(R).map(g=>g[0]).slice(0,5).map((x,i)=>`${i+1}. ${x.m.id}\n   about: ${x.m.url}\n`+(S.route=='own'?`   build: ${x.b?x.b.url:x.runs[0].url}\n`+(x.fit[0]?`   ${x.fit[0].file?'file_gb':'memory_gb'}: ${x.fit[0].n.toFixed(1)}\n${x.fit[0].ram?`   system_ram_gb: ${x.fit[0].ram}\n`:''}`:'')+x.runs.map(r=>`   output_tok_s: ${r.speed.decode_tok_s}${r.speed.prefill_tok_s?`, prompt_tok_s: ${r.speed.prefill_tok_s}`:''} on ${r.device.map(d=>d.count+'x '+d.id).join(' + ')}, ${r.engine} (${r.source.url})\n`).join('')+(x.est?`   output_tok_s_estimate: ${sig(x.est.out[2])} [${sig(x.est.out[0])}, ${sig(x.est.out[1])}] (${HOW})\n`:'')+(x.b?.score?`   agent_score: ${x.b.score} [${x.b.low}, ${x.b.high}] (${x.b.source})\n`:''):(x.m.eci?`   eci: ${x.m.eci.value} [${x.m.eci.low}, ${x.m.eci.high}] (${x.m.eci.source})\n`:'')+(!judgedBy().eci&&result(x.m)!=null?`   ${judgedBy().id}_pct: ${result(x.m)} (${judgedBy().url})\n`:'')+(o=>`   usd_per_mtok: ${o.in} in, ${o.cached_in?o.cached_in+' cached in, ':''}${o.out} out\n   host: ${o.host} (${o.source||x.m.api.source})\n`)((x.o||x.h)[0]))+`   licence: ${x.m.licence} (${x.m.licence_url})`).join('\n');
 scale();try{localStorage.slopindex2=JSON.stringify(S)}catch{}}
const HW={amd_sev_snp:'AMD SEV-SNP',intel_tdx:'Intel TDX',nvidia_cc:'NVIDIA CC',aws_nitro_enclave:'AWS Nitro'},O=['verified','incomplete','unreachable','failed'];
$('prov').innerHTML=[...D.hosts].sort((a,b)=>O.indexOf(a.attestation)-O.indexOf(b.attestation)||b.models-a.models).map(p=>`<tr><td><b>${link(p.url,esc(p.name))}</b>${p.place?`<small>${esc(p.place)}</small>`:''}</td><td>${st(p)}</td><td>${esc(p.trust_tier)}</td><td>${p.hardware.map(t=>HW[t]||esc(t)).join(', ')}</td><td class="num">${link(p.source,p.models)}</td></tr>`).join('');label('#enclaves');
$('asof').textContent=ASOF;
const V={cuda:'NVIDIA',metal:'Apple',rocm:'AMD'};
$('loo').innerHTML=T.map(t=>{const o=D.speed[t.speed].find(o=>t.speed=='output'?o.backend==t.backend:o.generation.startsWith('M')==(t.backend=='metal')),n=v=>`<span class="num">${v}</span>`;
 return`<tr><td><b>${t.speed=='output'?'Output':'Prompt'}, ${V[t.backend]}</b></td>${[t.measurements,...['measurement','device','model'].map(k=>'±'+t[`error_${k}_pct`]+'%'),`×${o.low} to ×${o.high}`,t.inside_pct+'%'].map(v=>`<td>${n(v)}</td>`).join('')}</tr>`}).join('');label('#tests');
// device picker: a text box with a list under it
const box=i=>document.querySelector(`[data-d="${i}"]`);
function list(input,q){
 const i=input.dataset.d,cur=S.rig[i][0],el=$('dl-'+i),hits=q&&search(q,GRP.flatMap(g=>g[1]),k=>ALSO(DEV[k]));
 // best match first, still under its group heading
 const groups=q?GRP.map(([n,k])=>[n,hits.filter(h=>k.includes(h))]).filter(g=>g[1].length).sort((a,b)=>hits.indexOf(a[1][0])-hits.indexOf(b[1][0])):GRP;
 let n=0;el.innerHTML=groups.map(([t,k])=>`<div role="group" aria-label="${t}"><b aria-hidden="true">${t}</b>${k.map(k=>`<div role="option" id="do-${i}-${n++}" data-k="${k}" aria-selected="${k==cur}">${esc(DEV[k].name)}</div>`).join('')}</div>`).join('')||'<div role="option" aria-disabled="true" aria-selected="false">0 results</div>';
 el.hidden=false;input.setAttribute('aria-expanded','true');
 const r=input.getBoundingClientRect();el.classList.toggle('up',innerHeight-r.bottom<el.offsetHeight+8&&r.top>innerHeight-r.bottom);
 mark(input,(!q&&el.querySelector('[aria-selected=true]'))||el.querySelector('[data-k]'))}
function mark(input,o){const el=$('dl-'+input.dataset.d);el.querySelector('.at')?.classList.remove('at');
 if(!o)return input.removeAttribute('aria-activedescendant');
 o.classList.add('at');input.setAttribute('aria-activedescendant',o.id);
 const top=o.offsetTop-(o.previousElementSibling?.matches('b')?o.previousElementSibling.offsetHeight:0);
 if(top<el.scrollTop)el.scrollTop=top;else if(o.offsetTop+o.offsetHeight>el.scrollTop+el.clientHeight)el.scrollTop=o.offsetTop+o.offsetHeight-el.clientHeight}
function shut(input){const i=input.dataset.d;$('dl-'+i).hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');input.value=DEV[S.rig[i][0]].name}
function pick(input,k){const i=input.dataset.d;S.rig[i][0]=k;all=false;controls();draw();quiet=true;box(i).focus();quiet=false}
let quiet=false;
$('rig').addEventListener('focusin',e=>{if(e.target.dataset.d&&!quiet){e.target.select();list(e.target,'')}});
$('rig').addEventListener('focusout',e=>{if(e.target.dataset.d&&e.target.isConnected)shut(e.target)});
$('rig').addEventListener('input',e=>{if(e.target.dataset.d)list(e.target,e.target.value.trim())});
$('rig').addEventListener('mousedown',e=>{if(e.target.closest('.list'))e.preventDefault()}); // keep focus in the box
$('rig').addEventListener('click',e=>{const o=e.target.closest('[data-k]'),t=e.target;
 if(o)pick(o.closest('.combo').firstElementChild,o.dataset.k);else if(t.dataset.d&&$('dl-'+t.dataset.d).hidden){t.select();list(t,'')}});
$('rig').addEventListener('keydown',e=>{const t=e.target;if(!t.dataset.d||e.isComposing)return;
 const el=$('dl-'+t.dataset.d),o=[...el.querySelectorAll('[data-k]')],at=o.findIndex(x=>x.classList.contains('at')),step={ArrowDown:1,ArrowUp:-1,PageDown:8,PageUp:-8}[e.key];
 if(step){e.preventDefault();if(el.hidden)list(t,'');else if(o.length)mark(t,o[Math.abs(step)==1?(at+step+o.length)%o.length:Math.max(0,Math.min(o.length-1,at+step))])}
 else if(e.key=='Enter'){e.preventDefault();if(!el.hidden&&o[at])pick(t,o[at].dataset.k)}
 else if(e.key=='Escape'&&!el.hidden){e.preventDefault();shut(t);t.select()}});
$('q').addEventListener('input',e=>{find=e.target.value;all=false;draw()});
$('f').addEventListener('change',e=>{const t=e.target,d=t.dataset;if(d.d)return;all=false;if(t.name=='by'){judge(t.value);$('s-by').focus();return}
 if(d.n)S.rig[d.n][1]=+t.value;else if(t.name=='pool')S.pool=!!t.value;else S[t.name]=t.type=='checkbox'?t.checked:t.value;
 if(t.name=='route')S.sort=first();
 if(d.n||t.name=='route'||t.name=='pool'){const k=d.n?`[data-n="${d.n}"]`:t.name=='pool'?`[name=pool][value="${t.value}"]`:'';controls();if(k)document.querySelector(k)?.focus()}draw()});
$('f').addEventListener('submit',e=>e.preventDefault());
$('rig').addEventListener('click',e=>{const x=e.target.closest('[data-x]');if(x)S.rig.splice(x.dataset.x,1);else if(e.target.id=='add')S.rig.push([S.rig.at(-1)[0],1]);else return;all=false;controls();draw();(x?$('add'):box(S.rig.length-1)).focus()});
$('out').addEventListener('click',e=>{const o=e.target.dataset.o;if(e.target.id=='more'){all=true;draw()}else if(o){open.has(o)?open.delete(o):open.add(o);draw();document.querySelector(`[data-o="${o}"]`).focus()}});
$('scale').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;Object.assign(S,{max:'0'},structuredClone(RUNG[b.dataset.i][2]));S.sort=first();all=false;find=$('q').value='';controls();draw();$('find').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
$('copy').addEventListener('click',async e=>{try{await navigator.clipboard.writeText($('md').textContent);e.target.textContent='Copied'}catch{e.target.textContent='Select the text to copy'}setTimeout(()=>e.target.textContent='Copy',1600)});
// on own hardware the agent score comes first, until a benchmark is picked
onChange(()=>{S.sort=first();all=false;controls();draw()});if(!judgedBy().eci)S.sort=first();
controls();draw();
