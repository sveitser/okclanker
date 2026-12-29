// The looks people can pick. Runs before anything is drawn, so that the page appears once and whole.
// ?look=hack opens the page with one.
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
plain:['Plain',['#e9eaec','#121314','#ff4f00'],'Geist:wght@400;500;600']};
const root=document.documentElement;
{const q=new URLSearchParams(location.search),l=q.get('look');if(l)root.dataset.look=l;
try{const s=localStorage;if(l){s.okclanker_look=l;q.delete('look');history.replaceState(null,'',(q+''?'?'+q:location.pathname)+location.hash)}else if(s.okclanker_look)root.dataset.look=s.okclanker_look;if(s.okclanker_mode)root.dataset.theme=s.okclanker_mode}catch{}
if(!LOOKS[root.dataset.look])root.dataset.look='arcade'}
// Loads the fonts of a look once. Done when the page can be measured with them.
const got={},fonts=k=>got[k]||=new Promise(done=>{const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+[...LOOKS[k][2].split('|'),'Geist+Mono'].map(x=>'family='+x).join('&')+'&display=swap';
 l.onerror=done;l.onload=()=>{root.offsetHeight;document.fonts.ready.then(done)};document.head.append(l)});
// Hidden until the scripts have filled the page and the fonts are there, but fonts get at most 0.6 s.
// If a script never arrives, layout.css shows the page after 3 s.
root.classList.add('wait');fonts(root.dataset.look);
addEventListener('DOMContentLoaded',()=>Promise.race([fonts(root.dataset.look),new Promise(t=>setTimeout(t,600))]).then(()=>{dispatchEvent(new Event('look'));root.classList.remove('wait')}));
