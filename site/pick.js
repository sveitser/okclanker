// Every list on the page: a text box with a list under it, drawn by the page itself.
// Phone browsers show <select> in a popup of their own, and Firefox for Android has shown it empty.
import{search}from'./fuzzy.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');let made=0;

// groups(): [[heading, [{value, name, extra, off}]]]; current(): value; shown(): text while closed; pick(value)
export function combo(input,{groups,current,shown,pick,typed}){
 const id='list-'+made++,list=document.createElement('div');let at=null,quiet=false;
 Object.assign(list,{id,className:'list',hidden:true});list.setAttribute('role','listbox');list.setAttribute('aria-label',input.getAttribute('aria-label'));input.after(list);
 input.readOnly=!typed;input.autocomplete='off';input.spellcheck=false;input.value=shown();
 for(const[k,v]of Object.entries({role:'combobox','aria-expanded':false,'aria-controls':id,'aria-autocomplete':typed?'list':'none'}))input.setAttribute(k,v);
 const on=()=>[...list.querySelectorAll('[data-v]')];
 const mark=o=>{at?.classList.remove('at');at=o;if(!o)return input.removeAttribute('aria-activedescendant');
  o.classList.add('at');input.setAttribute('aria-activedescendant',o.id);
  const top=o.offsetTop-(o.previousElementSibling?.matches('b')?o.previousElementSibling.offsetHeight:0);
  if(top<list.scrollTop)list.scrollTop=top;else if(o.offsetTop+o.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=o.offsetTop+o.offsetHeight-list.clientHeight};
 const open=q=>{let G=groups(),n=0;const cur=current();
  // best match first, still under its heading
  if(q){const hit=search(q,G.flatMap(g=>g[1]),o=>[o.name,o.extra||'']);G=G.map(([t,v])=>[t,hit.filter(h=>v.includes(h))]).filter(g=>g[1].length).sort((a,b)=>hit.indexOf(a[1][0])-hit.indexOf(b[1][0]))}
  list.innerHTML=G.map(([t,v])=>`<div role="group"${t?` aria-label="${esc(t)}"`:''}>${t?`<b aria-hidden="true">${esc(t)}</b>`:''}${v.map(o=>`<div role="option" id="${id}-${n++}" ${o.off?'aria-disabled="true"':`data-v="${esc(o.value)}"`} aria-selected="${o.value==cur}">${esc(o.name)}</div>`).join('')}</div>`).join('')||'<div role="option" aria-disabled="true" aria-selected="false">0 results</div>';
  list.hidden=false;input.setAttribute('aria-expanded','true');
  const r=input.getBoundingClientRect();list.classList.toggle('up',innerHeight-r.bottom<list.offsetHeight+8&&r.top>innerHeight-r.bottom);
  list.classList.toggle('left',false);if(list.getBoundingClientRect().right>document.documentElement.clientWidth)list.classList.add('left');
  mark((!q&&list.querySelector('[data-v][aria-selected=true]'))||list.querySelector('[data-v]'))};
 const shut=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');mark(null);input.value=shown()};
 const take=o=>{shut();pick(o.dataset.v);if(input.isConnected)input.value=shown()};
 input.addEventListener('click',()=>{if(!list.hidden)return typed?0:shut();if(typed)input.select();open('')});
 input.addEventListener('focus',()=>{if(typed)input.select()});
 input.addEventListener('blur',shut);
 input.addEventListener('input',()=>open(input.value.trim()));
 input.addEventListener('change',e=>e.stopPropagation()); // only a pick counts
 list.addEventListener('mousedown',e=>e.preventDefault()); // keep focus in the box
 // the list may sit inside a <label>, which would click the box again
 list.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const o=e.target.closest('[data-v]');if(o)take(o)});
 input.addEventListener('keydown',e=>{if(e.isComposing||e.ctrlKey||e.metaKey)return;
  const o=on(),i=o.indexOf(at),step={ArrowDown:1,ArrowUp:-1,PageDown:8,PageUp:-8}[e.key];
  if(step){e.preventDefault();if(list.hidden)open('');else if(o.length)mark(o[Math.abs(step)==1?(i+step+o.length)%o.length:Math.max(0,Math.min(o.length-1,i+step))])}
  else if(e.key=='Enter'||e.key==' '&&!typed){e.preventDefault();if(list.hidden)open('');else if(at)take(at)}
  else if(e.key=='Escape'&&!list.hidden){e.preventDefault();shut()}
  else if(!typed&&e.key.length==1){if(list.hidden)open('');const v=on(),j=v.indexOf(at),k=[...v.slice(j+1),...v.slice(0,j+1)].find(x=>x.textContent.toLowerCase().startsWith(e.key.toLowerCase()));if(k)mark(k)}})}

// Puts a list like that in front of every <select>, which keeps the value and still sends "change".
export function dress(){for(const s of document.querySelectorAll('select')){
 if(s.box){s.box.value=s.selectedOptions[0]?.textContent??'';continue}
 const box=s.box=document.createElement('input'),wrap=document.createElement('div'),item=o=>({value:o.value,name:o.textContent,off:o.disabled});
 box.type='text';box.setAttribute('aria-label',s.getAttribute('aria-label')||s.closest('label')?.querySelector('span')?.textContent.trim()||'');
 wrap.className='combo';wrap.append(box);s.before(wrap);s.hidden=true;
 combo(box,{typed:s.options.length>20,current:()=>s.value,shown:()=>s.selectedOptions[0]?.textContent??'',
  groups:()=>{const plain=[...s.children].filter(c=>c.matches('option')).map(item);return[...(plain.length?[['',plain]]:[]),...[...s.querySelectorAll('optgroup')].map(g=>[g.label,[...g.children].map(item)])]},
  pick:v=>{if(v==s.value)return;s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))}})}}
