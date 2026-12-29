// The visitor's hardware, shared by the chart and the table: which builds fit and how fast they run.
import{combo,dress}from'./pick.js';
import{D}from'./score.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
export const DEV=Object.fromEntries(D.devices.map(d=>[d.id,d]));
for(const n of[4,6,8,10,11,12,16,20,24])DEV[`gpu-${n}gb`]={id:`gpu-${n}gb`,name:`Any ${n} GB card`,memory_gb:n,kind:'gpu',any:true};
const byMem=(a,b)=>a.memory_gb-b.memory_gb||a.name.localeCompare(b.name,'en',{numeric:true}),byName=(a,b)=>chip(a).localeCompare(chip(b),'en',{numeric:true})||a.memory_gb-b.memory_gb;
// "MacBook Pro M5 Max 64 GB" sorts as M5, then M5 Max, then memory
const chip=d=>d.name.replace(/ \d+ GB$/,'').replace(/ Pro$/,' 1').replace(/ Max$/,' 2');
const PRO=/^(RTX (A\d|PRO)|.* Ada$|Tesla|CMP|Radeon|Arc Pro)/,base=d=>d.name.replace(/ \d+ GB$/,'');
const GRP=[['Graphics cards','gpu',d=>!PRO.test(base(d))&&!/Laptop/.test(d.name),byMem],['Laptop graphics','gpu',d=>/Laptop/.test(d.name),byMem],['Workstation and server cards','gpu',d=>PRO.test(base(d)),byMem],['MacBook Air and Neo','mac',d=>/^MacBook (Air|Neo)/.test(d.name),byName],['MacBook Pro','mac',d=>/^MacBook Pro/.test(d.name),byName],['Desktop Macs','mac',d=>/^(iMac|Mac (mini|Studio|Pro)) /.test(d.name),byName],['Small AI computers','unified',()=>true,byMem]].map(([n,k,m,by])=>[n,Object.values(DEV).filter(d=>d.kind==k&&!d.any&&m(d)).sort(by).map(d=>d.id)]);
GRP.splice(3,0,['Other graphics cards',Object.values(DEV).filter(d=>d.any).map(d=>d.id)]);
// other words people type for a device
const ALSO=d=>[d.name,d.kind=='mac'?'apple silicon mac'+(d.name.startsWith('MacBook')?' laptop':' desktop'):/^(rtx|gtx|tesla|cmp)/.test(d.id)?'nvidia geforce gpu':/^r(x|adeon)-/.test(d.id)?'amd radeon gpu':d.id.startsWith('arc-')?'intel gpu':d.any?'gpu graphics nvidia geforce amd radeon intel arc':d.id.startsWith('ryzen')?'amd strix halo unified':'nvidia unified'];
export const RAM={0:'Not used',8:'8 GB',16:'16 GB',32:'32 GB',64:'64 GB',128:'128 GB'};
export const TPS={0:'Any',15:'15',30:'30',60:'60',100:'100'};
export const CTX={32768:'32k tokens',131072:'128k tokens',262144:'256k tokens'};
export const S={route:'own',lic:'any',rig:[['rtx-4090',1]],pool:true,ctx:'32768',ram:'0',tps:'0',est:false,fw:'any',max:'0',ver:true,sort:'score'};
try{Object.assign(S,JSON.parse(localStorage.okclanker2||'{}'))}catch{}
S.rig=(Array.isArray(S.rig)?S.rig:[]).filter(u=>DEV[u[0]]&&u[1]>0);if(!S.rig.length)S.rig=[['rtx-4090',1]];

export const units=()=>S.rig.reduce((n,u)=>n+u[1],0),pooled=()=>S.pool&&units()>1;
export const rigName=()=>S.rig.map(u=>(u[1]>1||S.rig.length>1?u[1]+'× ':'')+DEV[u[0]].name).join(' + ');
// macOS gives the GPU two thirds of the memory up to 32 GB and three quarters above, unless told otherwise
export const MACOS='https://github.com/ggml-org/llama.cpp/discussions/2182';
const lim=d=>d.memory_gb*(d.kind!='mac'?1:d.memory_gb>32?3/4:2/3);
// what a build has to fit in: the whole rig, or each device on its own
const targets=()=>pooled()?[{name:'pooled',gb:S.rig.reduce((n,u)=>n+u[1]*DEV[u[0]].memory_gb,0),lim:S.rig.reduce((n,u)=>n+u[1]*lim(DEV[u[0]]),0),uni:S.rig.some(u=>DEV[u[0]].kind!='gpu'),nv:S.rig.every(u=>u[0].startsWith('rtx')),mac:S.rig.every(u=>DEV[u[0]].kind=='mac'),nomac:S.rig.every(u=>DEV[u[0]].kind!='mac')}]:[...new Set(S.rig.map(u=>u[0]))].map(i=>({id:i,name:DEV[i].name,gb:DEV[i].memory_gb,lim:lim(DEV[i]),uni:DEV[i].kind!='gpu',nv:i.startsWith('rtx'),mac:DEV[i].kind=='mac',nomac:DEV[i].kind!='mac'}));
// leaderboard figure is for 262,144 tokens; only the part that grows with context is scaled
// a mixture-of-experts build can keep its experts in system RAM; a build with no memory figure is judged by file size
const fits=(m,b,t)=>{
 if(b.engine=='TabbyAPI'&&!t.nv||b.engine=='MLX'&&!t.mac||b.engine=='vLLM'&&!t.nomac)return null;
 if(!b.gpu_gb)return b.file_gb<=t.gb?{t,n:b.file_gb,file:true,over:b.file_gb>t.lim}:null;
 const n=(t.uni?b.unified_gb:b.gpu_gb)-m.context_gb*(1-S.ctx/262144);
 if(n<=t.gb)return{t,n,over:n>t.lim};
 return!t.uni&&b.engine=='llama.cpp'&&b.experts_gb&&b.experts_gb<=+S.ram&&n-b.experts_gb<=t.gb?{t,n:n-b.experts_gb,ram:b.experts_gb}:null};
// Nobody measured it: a range from memory bandwidth, or from GPU cores for the prompt. docs/speed.md has the formula and its error.
export const HOW='https://github.com/sveitser/okclanker/blob/main/docs/speed.md';
const guess=(m,b,f)=>{
 const z=m.size,d=DEV[S.rig[0][0]],n=pooled()?units():1;if(!z||!d?.bandwidth_gb_s||f.ram||b.engine!='llama.cpp'||S.rig.length>1)return null;
 const o=D.speed.output.find(o=>o.backend==d.backend&&o.moe==!!z.moe),p=n==1&&z.prompt_estimate&&D.speed.prompt.find(p=>p.generation==d.generation);
 if(!o||n>o.cards)return null; // equal cards take turns, so together they are as fast as one
 const t=1000/(b.file_gb*z.active_b/z.params_b/(d.bandwidth_gb_s*o.efficiency)*1000+z.layers*o.layer_ms+o.token_ms)*(o.devices[d.id]||1)*(D.speed.models[m.id]||1); // measured on this chip or with this model: how far off it was
 // [low end of the error bar, high end, estimate]; some Macs come with more than one GPU size
 const c=d.gpu_cores,C=d.gpu_cores_max||c,s=p&&p.k/z.active_b;
 return{out:[t*o.low,t*o.high,t],prompt:p&&[c*s*p.low,C*s*p.high,Math.sqrt(c*C)*s]}};
export const over=f=>f?.over?`<a href="${MACOS}">over macOS's default limit</a> of ${f.t.lim.toFixed(0)} GB`:'';
export const sig=n=>{const k=10**Math.max(0,Math.floor(Math.log10(n))-1);return (Math.round(n/k)*k).toLocaleString('en')};

// The fastest run, and the fastest without a draft model to compare it with. Fast ones come first.
export const best=R=>{const p=R.find(r=>!r.speculative);return R.length?[...new Set([R[0],p||R[0]])]:[]};
// Every build of a model that fits, or was measured on this hardware; with one engine only, if named.
export function fitting(m,fw='any'){
 const r=[],T=targets(),mine=D.runs.filter(x=>x.model==m.id&&(fw=='any'||x.engine==fw)&&x.device.every(d=>S.rig.some(u=>u[0]==d.id&&u[1]>=d.count))).sort((a,b)=>b.speed.decode_tok_s-a.speed.decode_tok_s),used=new Set;
 for(const b of m.build||[]){
  const fit=T.map(t=>fits(m,b,t)).filter(Boolean);
  const runs=mine.filter(x=>x.build==b.name&&b.url.startsWith(x.url));runs.forEach(x=>used.add(x)); // the same file, whichever engine ran it
  if(fw!='any'&&b.engine!=fw&&!runs.length)continue;
  if(fit.length||runs.length)r.push({m,b,fit,runs,engine:b.engine,est:!runs.length&&fit.length?guess(m,b,fit[0]):null})}
 // measured on this device, but no agent score for that exact build
 const rest={};for(const x of mine)if(!used.has(x))(rest[x.build+x.url+x.engine]??=[]).push(x);
 for(const runs of Object.values(rest))r.push({m,fit:[],runs,engine:runs[0].engine});
 return r}

// The hardware as a link says it: rtx-4090 or 2x-rtx-4090,mac-studio-m3-ultra-96gb
export const rigText=()=>S.rig.map(u=>(u[1]>1?u[1]+'x-':'')+u[0]).join(',');
export function readRig(t){const v=String(t).split(',').map(x=>{const[,n,id]=x.match(/^(?:([1-8])x-)?(.+)$/)||[];return[id,+(n||1)]});
 if(!v.every(u=>DEV[u[0]]))return false;S.rig=v;return true}

// A link with hardware in it says everything about it; what it leaves out is as on a first visit.
export const LINKED={ctx:'32768',ram:'0',tps:'0'};
{const q=new URLSearchParams(location.search);if(q.get('on')&&readRig(q.get('on')))for(const[k,v]of Object.entries(LINKED)){const x=q.get(k);S[k]=(k=='tps'?/^\d+$/.test(x):({ctx:CTX,ram:RAM})[k][x])?x:v}}

// Both parts of the page listen. The one that made the change can leave itself out.
const heard=[];
export const onRig=(who,f)=>heard.push([who,f]);
export const changed=skip=>{try{localStorage.okclanker2=JSON.stringify(S)}catch{}heard.forEach(([w,f])=>w!=skip&&f())};

// The device list, in any fieldset. Returns the function that draws it.
export function rigBox(el){
 const box=i=>el.querySelector(`[data-d="${i}"]`);
 el.addEventListener('change',e=>{const t=e.target,n=t.dataset.n;e.stopPropagation();
  if(n)S.rig[n][1]=+t.value;else if('pool'in t.dataset)S.pool=!!t.value;else return;
  changed();const x=el.querySelector(n?`[data-n="${n}"]`:`[data-pool][value="${t.value}"]`);(x?.box||x)?.focus()});
 el.addEventListener('click',e=>{const x=e.target.closest('[data-x]');
  if(x)S.rig.splice(x.dataset.x,1);else if('add'in e.target.dataset)S.rig.push([S.rig.at(-1)[0],1]);else return;
  changed();(x?el.querySelector('[data-add]'):box(S.rig.length-1)).focus()});
 return()=>{const cards=S.rig.every(u=>DEV[u[0]].kind=='gpu'),link=(u,t)=>`<a href="${esc(u)}">${t}</a>`;
  el.innerHTML=`<legend>Devices</legend><div class="rig">`+S.rig.map((u,i)=>`<div class="unit"><select data-n="${i}" aria-label="Count">${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}"${n==u[1]?' selected':''}>${n}×</option>`).join('')}</select><div class="combo"><input data-d="${i}" type="text" aria-label="Device"></div>${DEV[u[0]].url?link(DEV[u[0]].url,'Spec'):'<span></span>'}${S.rig.length>1?`<button type="button" class="cp q" data-x="${i}">Remove</button>`:''}</div>`).join('')+
  `<div class="row2"><button type="button" class="cp q" data-add>Add device</button>${units()>1?`<label><input type="radio" name="pool-${el.id}" data-pool value="1"${S.pool?' checked':''}><span>Pool memory</span></label><label><input type="radio" name="pool-${el.id}" data-pool value=""${S.pool?'':' checked'}><span>Each on its own</span></label>${S.pool?`<small class="small">${link(cards?'https://github.com/ggml-org/llama.cpp/blob/master/docs/multi-gpu.md':'https://github.com/ggml-org/llama.cpp/blob/master/tools/rpc/README.md',cards?'llama.cpp multi-GPU':'llama.cpp RPC')}</small>`:''}`:''}</div></div>`;
  dress();
  S.rig.forEach((u,i)=>combo(box(i),{typed:true,current:()=>u[0],shown:()=>DEV[u[0]].name,
   groups:()=>GRP.map(([t,k])=>[t,k.map(k=>({value:k,name:DEV[k].name,extra:ALSO(DEV[k])[1]}))]),
   pick:k=>{u[0]=k;changed();box(i).focus()}}))}}
