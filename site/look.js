// Lets everyone pick how the page looks: a look, and bright, dark or whatever the device is set to.
// Colours and type of each look are in looks.css, its picture in scenes.js. ?look=hack opens the page with one.
import{SCENES}from'./scenes.js';
// id: [name, three colours for the button, Google Fonts]
const LOOKS={
wash:['Watercolour',['#d9432f','#6fb3b0','#fbf5ea'],'Forum|Alegreya+Sans:wght@400;500;700'],
solar:['Solarpunk',['#3f9d55','#ffcf5c','#6fcbe0'],'Federo|Figtree:wght@400;500;600'],
alley:['Alley cat',['#8c3422','#ffb14a','#3fc9b8'],'Bungee|Barlow:wght@400;500;600'],
rain:['Noodle bar',['#0c2b36','#ff4fa3','#ffb45e'],'Tilt+Neon|IBM+Plex+Sans:wght@400;500;600'],
edge:['Night shift',['#f9ed12','#ff3348','#27e1e8'],'Chakra+Petch:ital,wght@0,400;0,500;0,600;0,700;1,700'],
steam:['Steampunk',['#c98f3c','#7d3b2c','#ead9b5'],'Metamorphous|Vollkorn:wght@400;500;600'],
arcade:['Arcade',['#ff2fa0','#19e3ff','#c6ff3d'],'Press+Start+2P|Outfit:wght@400;500;600'],
acid:['Acid',['#d4ff1f','#ff2d87','#111111'],'Dela+Gothic+One|Archivo:wght@400;500;600'],
hack:['Hacker',['#000000','#00ff41','#0a7a28'],'VT323|JetBrains+Mono:wght@400;500;700'],
gelato:['Gelato',['#ffc9dc','#b9ecd4','#fff0a8'],'Chango|Nunito:wght@400;500;800'],
vapor:['Sunset 95',['#ffb5d2','#b9a7ff','#9de8ea'],'Righteous|Jost:wght@400;500;600'],
dream:['Dream',['#c3aae4','#f5b8d8','#a9d8f5'],'Comfortaa:wght@700|Quicksand:wght@500;700'],
plain:['Plain',['#e9eaec','#121314','#ff4f00'],'']};
const MODES=[['','Auto'],['light','Bright'],['dark','Dark']],root=document.documentElement,$=i=>document.getElementById(i),night=matchMedia('(prefers-color-scheme: dark)');
const save=(k,v)=>{try{localStorage[k]=v}catch{}};
const dark=()=>root.dataset.theme?root.dataset.theme=='dark':night.matches;
const wear=()=>{let k=root.dataset.look;if(!LOOKS[k])k=root.dataset.look='wash';const f=LOOKS[k][2],id='font-'+k;
 if(f&&!$(id)){const l=document.createElement('link');Object.assign(l,{id,rel:'stylesheet',href:'https://fonts.googleapis.com/css2?'+f.split('|').map(x=>'family='+x).join('&')+'&display=swap'});l.onload=()=>document.fonts.ready.then(tell);document.head.append(l)}
 $('scene').innerHTML=SCENES[k]?.(dark())||'';$('look-now').textContent=LOOKS[k][0];
 for(const b of $('wear').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.k?b.dataset.k==k:b.dataset.m==(root.dataset.theme||''));tell()};
const tell=()=>dispatchEvent(new Event('look')); // the chart measures its text again
$('wear').querySelector('div').innerHTML=`<p>${MODES.map(([v,n])=>`<button type="button" data-m="${v}">${n}</button>`).join('')}</p>`+Object.entries(LOOKS).map(([k,[n,c]])=>`<button type="button" data-k="${k}"><span aria-hidden="true">${c.map(x=>`<i style="background:${x}"></i>`).join('')}</span>${n}</button>`).join('');
$('wear').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.k)save('slopindex_look',root.dataset.look=b.dataset.k);else{b.dataset.m?root.dataset.theme=b.dataset.m:delete root.dataset.theme;save('slopindex_mode',b.dataset.m)}wear()});
addEventListener('click',e=>{if(!$('wear').contains(e.target))$('wear').open=false});
addEventListener('keydown',e=>{if(e.key=='Escape'&&$('wear').open){$('wear').open=false;$('wear').firstElementChild.focus()}});
night.addEventListener('change',wear);wear();
