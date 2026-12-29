// What models are judged by: ECI, or one benchmark from data/benchmarks.toml. The chart and the table share the choice.
export const D=JSON.parse(document.getElementById('data').textContent);
const ALL=[{id:'eci',name:'ECI',eci:true},...D.benchmarks],SCORES={eci:Object.fromEntries(D.eci.map(m=>[m.slug,m.value])),...D.results};
const find=id=>ALL.find(b=>b.id==id),q=new URLSearchParams(location.search);
// a link says everything it means; without one, the last choice made in this browser
let id=q.get('by');if(!location.search)try{id=localStorage.okclanker_by}catch{}
let now=find(id)||ALL[0];const heard=[];
export const by=()=>now;
export const value=slug=>SCORES[now.id][slug];
export const text=v=>now.eci?v.toFixed(1):(v>=99.95?'100':v<10?+v.toFixed(1):v.toFixed(0))+'%';
export const of=(b,slug)=>SCORES[b.id][slug];
export const link=slug=>now.eci?'https://epoch.ai/models/'+slug:now.url;
export const range=()=>now.eci?[148,184]:[0,100];
export const onChange=f=>heard.push(f);
export function judge(id){now=find(id)||ALL[0];
 const q=new URLSearchParams(location.search);now.eci?q.delete('by'):q.set('by',now.id);
 try{history.replaceState(null,'',address(q));localStorage.okclanker_by=now.id}catch{}
 heard.forEach(f=>f())}
export const address=q=>{const s=q.toString().replaceAll('%2C',',');return(s?'?'+s:location.pathname)+location.hash};
// note(b) can add a few words to each
export const options=(note=()=>'')=>{const o=b=>`<option value="${b.id}"${b==now?' selected':''}>${b.eci?'ECI, all benchmarks':b.name}${note(b)}</option>`,T=[...new Set(D.benchmarks.map(b=>b.topic))];
 return o(ALL[0])+T.map(t=>`<optgroup label="${t}">${D.benchmarks.filter(b=>b.topic==t).map(o).join('')}</optgroup>`).join('')};
