// Stuurt kaarten heen en weer door een nagebootste kamer met galm en ruis. Draaien: node test/geluid.mjs
import {readFileSync} from 'node:fs';
const h=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
const G=new Function(h.slice(h.indexOf('const GELUID'),h.indexOf('const $='))+'return GELUID')();
G.oefen(h.match(/id="oefen">([^<]*)</)[1]);
const sr=48000,ruis=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.2832*Math.random());
const kamer=x=>{const y=Float32Array.from({length:x.length+sr/2},(_,i)=>x[i]||0);for(let k=0;k<60;k++){const s=.003+Math.random()*.35,d=s*sr|0,a=.22*10**(-3*s/.5)*(Math.random()<.5?-1:1);for(let i=0;i<x.length;i++)y[i+d]+=a*x[i]}return y};
const w=s=>s.split(','),ronde={spel:'p',kaarten:{A:{kleur:'geel',w:w('metselaar,schoenmaker,kleermaker,houthakker,smid,timmerman,slager')},B:{kleur:'groen',w:w('melk,chocolademelk,yoghurt,boter,vla,slagroom,smeerkaas')},C:{kleur:'oranje',w:w('Adam en Eva,Romeo en Julia,Suske en Wiske,Tarzan en Jane,Hans en Grietje,Willem-Alexander en Máxima,Caesar en Cleopatra')}}};
const woord={spel:'d',nr:4,open:false,teller:5,w:w('persconferentie,café,wasmachine,vuurtoren,tandarts,Titanic,sneeuwpop')};
let mis=0;
for(const inhoud of [ronde,woord])for(const band of ['laag','hoog'])for(const [naam,M] of [['snel',G.OFDM],['trage tonen',G.TOON]]){
  const [b]=G.maakBerichten(inhoud,3),golf=naam==='snel'?G.OFDM.zender(b,band,1).golf(0,band==='hoog'?20:10):G.TOON.golf(b,sr,band,0);
  const k=kamer(golf),y=Float32Array.from({length:k.length+2*sr},(_,i)=>(k[i-sr]||0)*.3+ruis()*.05);
  let uit=null,t=0;const o=M.Ontvanger(sr,band,d=>{if(!d)return;const m=G.leesBericht(d);if(!m)return false;uit??=[m,(t/sr-1).toFixed(1)]});for(;t<y.length;t+=4096)o.voer(y.subarray(t,t+4096));
  const goed=!!uit&&(inhoud.spel==='d'?uit[0].nr===4&&uit[0].w.join()===inhoud.w.join():['A','B','C'].every(p=>uit[0].kaarten[p].w.join()===inhoud.kaarten[p].w.join()&&uit[0].kaarten[p].kleur===inhoud.kaarten[p].kleur));
  if(!goed)mis++;console.log(goed?'goed':'MIS ',inhoud.spel==='d'?'Doodle Dash':'Pictomania ',band,naam,uit?uit[1]+' s':'niets ontvangen')}
// seintjes: toon, verberg, ander woord
for(const band of ['laag','hoog']){const t=[];let fout=0;for(let n=0;n<20;n++){
  const nr=1+n%7,open=n%2===0,g=G.OFDM.zender(G.maakSein({nr,open,teller:n%10},3),band,n%4).golf(0,band==='hoog'?8:4,true),k=kamer(g),y=Float32Array.from({length:k.length+sr},(_,i)=>(k[i-sr/2]||0)*.3+ruis()*.05);
  let uit=null,p=0;const o=G.OFDM.Ontvanger(0,band,d=>{if(!d)return;const m=G.leesBericht(d);if(!m)return false;if(m.nr!==nr||m.open!==open||m.tag!==3||m.teller!==n%10)fout++;uit??=(p+4096)/sr-.5});for(;p<y.length;p+=4096)o.voer(y.subarray(p,p+4096));if(uit)t.push(uit)}
  t.sort((a,b)=>a-b);if(t.length<20||fout)mis++;console.log(t.length===20&&!fout?'goed':'MIS ','seintje',band,t.length+'/20, midden',t[t.length>>1]?.toFixed(2)+' s, traagst',t.at(-1)?.toFixed(2)+' s')}
process.exit(mis?1:0);
