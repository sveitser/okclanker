// Filters and tables. Emits class names only; looks live in theme.css, placement in layout.css.
import{search}from'./fuzzy.js';
import{dress}from'./pick.js';
import{DEV,RAM,CTX,TPS,S,HOW,units,pooled,rigName,rigBox,fitting,best,onRig,changed,sig,over}from'./own.js';
import{D,by as judgedBy,value,text,link as scoreLink,range,judge,onChange,options}from'./score.js';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const link=(u,t)=>`<a href="${esc(u)}">${t}</a>`;
const by=Object.fromEntries(D.models.map(m=>[m.id,m])),P=Object.fromEntries(D.hosts.map(p=>[p.id,p]));
const ECI='https://epoch.ai/eci';
const FW={any:'Any'};for(const e of['llama.cpp',...D.models.flatMap(m=>(m.build||[]).map(b=>b.engine)),...D.runs.map(r=>r.engine)])FW[e]=e;
if(!FW[S.fw])S.fw='any';
let all=false,find='',open=new Set;
const T=D.speed.test;
// newest date any value was read
const ASOF=JSON.stringify(D).match(/"checked":"\d{4}-\d\d-\d\d/g).sort().at(-1).slice(-10);
// offers added by hand come after the daily ones in the file
for(const m of D.models)m.api?.offer.sort((a,b)=>a.out+3*a.in-b.out-3*b.in);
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
  else r.push(...fitting(m,S.fw))}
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
 const own=S.route=='own';$('rig').hidden=!own;if(own)drawRig();

 $('opts').innerHTML=`<label class="f"><span>Judge by</span><select id="s-by" name="by">${options()}</select></label>`+(own?sel('ctx','Context',opt(CTX,'ctx'))+(S.rig.some(u=>DEV[u[0]].kind=='gpu')?sel('ram','System RAM',opt(RAM,'ram')):'')+sel('tps','Min output tok/s',opt(TPS,'tps'))+`<label class="chk"><input type="checkbox" id="s-est" name="est"${S.est?' checked':''}>Filter and sort estimates too</label>`+sel('fw','Framework',opt(FW,'fw'))+sel('sort','Sort by',opt({score:'Agent score',speed:'Output tok/s',prompt:'Prompt tok/s',eci:judgedBy().name},'sort'))
  :sel('max','Max $/M out',opt({0:'Any',0.5:'$0.50','2':'$2','10':'$10'},'max'))+sel('sort','Sort by',opt({score:judgedBy().name,price:'Price, output'},'sort'))+(S.route=='tee'?`<label class="chk"><input type="checkbox" id="s-ver" name="ver"${S.ver?' checked':''}>Attestation passed</label>`:''));
 dress()}
const drawRig=rigBox($('rig'));

const bar=(v,lo,hi,s)=>`<span class="meter ${s||''}"><i style="--w:${Math.max(3,Math.min(100,(v-lo)/(hi-lo)*100))}%"></i></span>`;
const name=m=>`<b>${link(m.url,esc(m.name))}</b><small>${esc(m.org)}, ${link(m.licence_url,esc(m.licence))}</small>${m.framework?`<small>${m.framework.map(f=>link(f.url,esc(f.name))).join(', ')}</small>`:''}`;
const num=(m,b)=>result(m)!=null?`<span class="num">${link(scoreLink(slug(m)),text(result(m)))}</span>${b?bar(result(m),...range(),'s'):''}`:judgedBy().eci?'–':'not tested';
const ST={verified:['✓','Passed'],incomplete:['–','Incomplete'],failed:['✕','Failed'],unreachable:['?','Unreachable']},st=p=>`<span class="st" data-i="${ST[p.attestation][0]}">${link(p.attestation_url,ST[p.attestation][1])}</span>`;
const prec=o=>o.precision?esc(o.precision.toUpperCase()):'precision not stated';
const cents=n=>n<.01?'$'+n:money(n);
const price=(a,o)=>`<span class="num">${link(o.source||a.source,money(o.in)+' / '+money(o.out))}</span><small>${o.cached_in?`cached in ${cents(o.cached_in)}<br>`:''}${esc(o.host)}${o.precision?', '+prec(o):''}</small>`;
const label=t=>document.querySelectorAll(t+' td').forEach(c=>c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex].textContent);
const by1=u=>{const p=new URL(u);return p.host=='huggingface.co'?p.pathname.split('/')[1]:p.host};
const aside=d=>d?`<small>${d.url?`${link(d.url,'draft model')}, ${d.file_gb} GB`:link(d.source,'draft model included')}</small>`:'';
const build=x=>{const r=x.runs[0];return x.b?`${link(x.b.url,esc(x.b.name))}<small>${esc(x.b.by)}, ${esc(x.b.engine)}, ${x.b.file_gb.toFixed(0)} GB file</small>${aside(x.b.engine=='llama.cpp'?x.m.draft:x.b.draft)}`:`${link(r.url,esc(r.build))}<small>${esc(by1(r.url))}, ${esc(r.engine)}${r.file_gb?`, ${r.file_gb} GB file`:''}</small>`};
const mem=x=>x.fit.length?x.fit.map(f=>`<span class="num">${link(x.b.source||x.b.url,f.n.toFixed(1))} of ${f.t.gb} GB</span>${f.file?'<small>file only, context extra</small>':''}${over(f)?`<small>${over(f)}</small>`:''}${f.ram?`<small>and ${link(x.b.source,f.ram.toFixed(1))} GB RAM</small>`:''}${S.rig.length>1||pooled()?`<small>${esc(f.t.name)}</small>`:''}${bar(f.n,0,f.t.gb)}`).join(''):'–';
const on=r=>r.device.map(d=>`${d.count}× ${DEV[d.id].name}`).join(' + ');
// error bars share one log scale per column, so rows compare
const SPAN={out:[2,1000],prompt:[15,25000]},spot=(n,k)=>{const[a,b]=SPAN[k];return(100*Math.min(1,Math.max(0,Math.log(n/a)/Math.log(b/a)))).toFixed(1)+'%'};
const rough=(r,k)=>r?`<span class="num est">${link(HOW,'≈ '+sig(r[2]))}</span><small>${sig(r[0])} to ${sig(r[1])}</small><span class="eb" aria-hidden="true" style="--a:${spot(r[0],k)};--z:${spot(r[1],k)};--p:${spot(r[2],k)}"></span>`:'–';
const dot=(n,k)=>`<span class="eb m" aria-hidden="true" style="--p:${spot(n,k)}"></span>`;
// how a run was measured: the engine, with a draft model or without, the spread of repeated runs, who collected them, and the command
const how=r=>{const{low,high}=r.speed,n=t=>t>=100?t.toFixed(0):+t.toFixed(1),w=[esc(r.engine),r.speculative&&(r.draft_url?link(r.draft_url,'draft model'):'draft model'),r.runs>1&&(n(low)==n(high)?`${r.runs} runs`:`${n(low)} to ${n(high)} in ${r.runs} runs`),r.source.name&&esc(r.source.name)].filter(Boolean);return`<small>${w.join(', ')}</small>`};
const one=r=>{const t=r.speed.decode_tok_s;return `<span class="num">${link(r.source.url,t>=100?t.toFixed(0):+t.toFixed(1))}</span>${units()>1?`<small>${esc(on(r))}</small>`:''}${how(r)}${dot(t,'out')}${r.settings?`<details class="set"><summary>Settings</summary><code>${esc(r.settings)}</code></details>`:''}`};
const tps=x=>{const R=x.runs,B=best(R),more=R.filter(r=>!B.includes(r));return R.length?B.map(one).join('')+(more.length?`<details><summary>${more.length} more measured</summary>${more.map(one).join('')}</details>`:''):rough(x.est?.out,'out')};
// time to read a prompt that fills the chosen context, at the measured speed; most runs used a 4k prompt and longer ones are slower
const wait=n=>n<9.5?n.toFixed(1)+' s':n<90?n.toFixed(0)+' s':(n/60).toFixed(0)+' min';
const pre=x=>{const R=x.runs.filter(r=>r.speed.prefill_tok_s).slice(0,1);return R.length?R.map(r=>{const p=r.speed.prefill_tok_s;return `<span class="num">${link(r.speed.prefill_source||r.source.url,p.toLocaleString('en'))}</span><small>${CTX[S.ctx].split(' ')[0]}: ${wait(S.ctx/p)} or more</small>${dot(p,'prompt')}`}).join(''):rough(x.est?.prompt,'prompt')};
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
 $('md').textContent=`# ${S.route=='own'?rigName():S.route=='tee'?'Confidential hosts':'Any API'}\n\nfilters: ${judgedBy().eci?'':`judged_by=${judgedBy().id} `}licence=${S.lic}${S.route=='own'?` context=${S.ctx} system_ram_gb=${S.ram} min_tok_s=${S.tps} engine=${S.fw}${units()>1?` memory=${S.pool?'pooled':'separate'}`:''}`:''}\nchecked: ${ASOF}\n\n`+group(R).map(g=>g[0]).slice(0,5).map((x,i)=>`${i+1}. ${x.m.id}\n   about: ${x.m.url}\n`+(S.route=='own'?`   build: ${x.b?x.b.url:x.runs[0].url}\n`+(x.fit[0]?`   ${x.fit[0].file?'file_gb':'memory_gb'}: ${x.fit[0].n.toFixed(1)}\n${x.fit[0].ram?`   system_ram_gb: ${x.fit[0].ram}\n`:''}`:'')+x.runs.map(r=>`   output_tok_s: ${r.speed.decode_tok_s}${r.speed.prefill_tok_s?`, prompt_tok_s: ${r.speed.prefill_tok_s}`:''} on ${r.device.map(d=>d.count+'x '+d.id).join(' + ')}, ${r.engine}${r.speculative?' with draft model':''}${r.settings?`, ${r.settings}`:''} (${r.source.url})\n`).join('')+(x.est?`   output_tok_s_estimate: ${sig(x.est.out[2])} [${sig(x.est.out[0])}, ${sig(x.est.out[1])}] (${HOW})\n`:'')+(x.b?.score?`   agent_score: ${x.b.score} [${x.b.low}, ${x.b.high}] (${x.b.source})\n`:''):(x.m.eci?`   eci: ${x.m.eci.value} [${x.m.eci.low}, ${x.m.eci.high}] (${x.m.eci.source})\n`:'')+(!judgedBy().eci&&result(x.m)!=null?`   ${judgedBy().id}_pct: ${result(x.m)} (${judgedBy().url})\n`:'')+(o=>`   usd_per_mtok: ${o.in} in, ${o.cached_in?o.cached_in+' cached in, ':''}${o.out} out\n   host: ${o.host} (${o.source||x.m.api.source})\n`)((x.o||x.h)[0]))+`   licence: ${x.m.licence} (${x.m.licence_url})`).join('\n');
 scale();try{localStorage.okclanker2=JSON.stringify(S)}catch{}}
const HW={amd_sev_snp:'AMD SEV-SNP',intel_tdx:'Intel TDX',nvidia_cc:'NVIDIA CC',aws_nitro_enclave:'AWS Nitro'},O=['verified','incomplete','unreachable','failed'];
$('prov').innerHTML=[...D.hosts].sort((a,b)=>O.indexOf(a.attestation)-O.indexOf(b.attestation)||b.models-a.models).map(p=>`<tr><td><b>${link(p.url,esc(p.name))}</b>${p.place?`<small>${esc(p.place)}</small>`:''}</td><td>${st(p)}</td><td>${esc(p.trust_tier)}</td><td>${p.hardware.map(t=>HW[t]||esc(t)).join(', ')}</td><td class="num">${link(p.source,p.models)}</td></tr>`).join('');label('#enclaves');
$('asof').textContent=ASOF;
const V={cuda:'NVIDIA',metal:'Apple',rocm:'AMD',intel:'Intel'};
$('loo').innerHTML=T.map(t=>{const o=D.speed[t.speed].find(o=>t.speed=='output'?o.backend==t.backend&&o.moe==t.moe:({M:'metal',RT:'cuda',Ry:'rocm'})[o.generation.match(/^(M|RT|Ry)/)?.[0]]==t.backend),n=v=>`<span class="num">${v}</span>`;
 return`<tr><td><b>${t.speed=='output'?'Output':'Prompt'}, ${V[t.backend]}${t.moe?', mixture of experts':''}</b></td>${[t.measurements,...['measurement','device','model'].map(k=>t[`error_${k}_pct`]?`±${t[`error_${k}_pct`]}%`:'–'),`×${o.low} to ×${o.high}`,t.inside_pct+'%'].map(v=>`<td>${n(v)}</td>`).join('')}</tr>`}).join('');label('#tests');
$('q').addEventListener('input',e=>{find=e.target.value;all=false;draw()});
$('f').addEventListener('change',e=>{const t=e.target;all=false;if(t.name=='by'){judge(t.value);$('s-by').box.focus();return}
 S[t.name]=t.type=='checkbox'?t.checked:t.value;
 if(t.name=='route'){S.sort=first();controls()}draw();changed('table')});
onRig('table',()=>{all=false;controls();draw()});
$('f').addEventListener('submit',e=>e.preventDefault());
$('out').addEventListener('click',e=>{const o=e.target.dataset.o;if(e.target.id=='more'){all=true;draw()}else if(o){open.has(o)?open.delete(o):open.add(o);draw();document.querySelector(`[data-o="${o}"]`).focus()}});
$('scale').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;Object.assign(S,{max:'0'},structuredClone(RUNG[b.dataset.i][2]));S.sort=first();all=false;find=$('q').value='';controls();draw();changed('table');$('find').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
for(const b of document.querySelectorAll('[data-copy]'))b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText($(b.dataset.copy).textContent);b.textContent='Copied'}catch{b.textContent='Select the text to copy'}setTimeout(()=>b.textContent='Copy',1600)});
// on own hardware the agent score comes first, until a benchmark is picked
onChange(()=>{S.sort=first();all=false;controls();draw()});if(!judgedBy().eci)S.sort=first();
controls();draw();
