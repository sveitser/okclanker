// Text search over models, devices and tasks. Everything else on the page works without JavaScript.
/*fuzzy*/
// Links to the old single page, such as ?on=2x-rtx-3090 or ?by=proofbench, go to the page they meant.
{const q=new URLSearchParams(location.search),on=q.get('on')?.split(','),by=q.get('by');
if(location.pathname=='/'&&on)location.replace(on.length>1?'/devices/#mix':`/devices/${on[0].replace(/^\dx-/,'')}/`);
else if(location.pathname=='/'&&by)location.replace(`/tasks/${by}/`);
else{const to={'#enclaves':'/confidential/','#tests':'/estimates/','#find':'/#models'}[location.pathname=='/'&&location.hash];if(to)location.replace(to)}}

const box=document.querySelector('search'),input=box.firstElementChild,list=document.createElement('div');
let all,at=-1;
box.hidden=false;
Object.assign(list,{id:'found',role:'listbox',hidden:true});
box.append(list);
for(const[k,v]of Object.entries({role:'combobox','aria-expanded':false,'aria-controls':'found','aria-autocomplete':'list',autocomplete:'off',spellcheck:false}))input.setAttribute(k,v);

const mark=i=>{const o=[...list.children];o[at]?.setAttribute('aria-selected',false);at=o.length?(i+o.length)%o.length:-1;
 if(at<0)return input.removeAttribute('aria-activedescendant');
 o[at].setAttribute('aria-selected',true);o[at].scrollIntoView({block:'nearest'});input.setAttribute('aria-activedescendant',o[at].id)};
const shut=()=>{list.hidden=true;input.setAttribute('aria-expanded',false)};
async function find(){
 all??=fetch('/search.json').then(r=>r.json());
 const q=input.value.trim();if(!q)return shut();
 const hits=search(q,await all,([name,,also])=>[name,also]).slice(0,60);if(q!=input.value.trim())return;
 list.replaceChildren(...hits.map(([name,href],i)=>{const a=document.createElement('a');Object.assign(a,{href,textContent:name,id:'found-'+i,role:'option',tabIndex:-1});return a}));
 if(!hits.length)list.textContent='0 results';
 list.hidden=false;input.setAttribute('aria-expanded',true);at=-1;mark(0)}
input.addEventListener('input',find);
input.addEventListener('focus',find);
input.addEventListener('keydown',e=>{if(e.isComposing)return;
 if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();mark(at+(e.key=='ArrowDown'?1:-1))}
 else if(e.key=='Enter')list.children[at]?.click();
 else if(e.key=='Escape')shut()});
box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget))shut()});
