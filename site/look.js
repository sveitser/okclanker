// Lets everyone pick how the page looks: a look, and bright, dark or whatever the device is set to.
// The looks are in looks.js, their colours and type in looks.css, their pictures in scenes.js.
import{SCENES}from'./scenes.js';
const MODES=[['','Auto'],['light','Bright'],['dark','Dark']],$=i=>document.getElementById(i),night=matchMedia('(prefers-color-scheme: dark)');
const save=(k,v)=>{try{localStorage[k]=v}catch{}};
const dark=()=>root.dataset.theme?root.dataset.theme=='dark':night.matches;
const wear=()=>{const k=root.dataset.look;fonts(k).then(tell);
 $('scene').innerHTML=SCENES[k]?.(dark())||'';$('look-now').textContent=LOOKS[k][0];
 for(const b of $('wear').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.k?b.dataset.k==k:b.dataset.m==(root.dataset.theme||''));tell()};
const tell=()=>dispatchEvent(new Event('look')); // the chart measures its text again
$('wear').querySelector('div').innerHTML=`<p>${MODES.map(([v,n])=>`<button type="button" data-m="${v}">${n}</button>`).join('')}</p>`+Object.entries(LOOKS).map(([k,[n,c]])=>`<button type="button" data-k="${k}"><span aria-hidden="true">${c.map(x=>`<i style="background:${x}"></i>`).join('')}</span>${n}</button>`).join('');
$('wear').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.k)save('okclanker_look',root.dataset.look=b.dataset.k);else{b.dataset.m?root.dataset.theme=b.dataset.m:delete root.dataset.theme;save('okclanker_mode',b.dataset.m)}wear()});
addEventListener('click',e=>{if(!$('wear').contains(e.target))$('wear').open=false});
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('wear').open){$('wear').open=false;$('wear').firstElementChild.focus()}});
night.addEventListener('change',wear);wear();
