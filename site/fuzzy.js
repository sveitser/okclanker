// Text search for the device picker and the model table.
// Every word of the query has to match. Lower is better; null is no match; FUZZY and up is a guess.
export const FUZZY=5;
const strip=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

// edits between two words, a swap of neighbours counts as one
function edits(a,b){
 const d=[Array.from({length:b.length+1},(_,j)=>j)];
 for(let i=1;i<=a.length;i++){d[i]=[i];
  for(let j=1;j<=b.length;j++){
   d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!=b[j-1]));
   if(i>1&&j>1&&a[i-1]==b[j-2]&&a[i-2]==b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}}
 return d[a.length][b.length]}

function word(q,words,main){
 // from the start of any word, across spaces: "m4max" finds "M4 Max", "8gb" finds "8 GB" but not "48 GB"
 let best=null;
 for(let i=0;i<words.length;i++){const s=words.slice(i).join('');
  if(!s.startsWith(q))continue;
  let n=0,whole=false;for(const w of words.slice(i)){n+=w.length;if(n>=q.length){whole=n==q.length;break}}
  best=Math.min(best??9,whole?0:1)}
 if(best!=null)return best;
 if(/\d/.test(q)||q.length<2)return null; // numbers are never guessed: 4080 is not a typo of 4090
 if(q.length>2&&words.some(w=>w.includes(q)))return 2;
 const max=q.length>6?2:q.length>3?1:0;
 if(max&&words.some(w=>[w,w.slice(0,q.length)].some(x=>edits(q,x)<=max)))return FUZZY;
 // letters in order: "mbp" finds "MacBook Pro"
 return new RegExp('(^| )'+[...q].join('.*')).test(main)?FUZZY+3:null}

export function score(query,name,extra=''){
 const main=strip(name),words=(main+' '+strip(extra)).split(' ').filter(Boolean);
 let sum=0,worst=0;
 for(const q of query.split(/\s+/).map(q=>strip(q).replaceAll(' ','')).filter(Boolean)){
  const s=word(q,words,main);if(s==null)return null;sum+=s;worst=Math.max(worst,s)}
 return{sum,guess:worst>=FUZZY}}

// guesses only show when nothing matches as typed
export function search(query,list,text){
 const hit=list.map((item,i)=>({item,i,s:score(query,...text(item))})).filter(h=>h.s);
 const sure=hit.filter(h=>!h.s.guess);
 return(sure.length?sure:hit).sort((a,b)=>a.s.sum-b.s.sum||a.i-b.i).map(h=>h.item)}
