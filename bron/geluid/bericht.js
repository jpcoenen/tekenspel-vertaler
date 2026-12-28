// Berichten: p = Pictomania (tafel met A, B, C), w = Doodle Dash (het gekozen woord).
// Een te lange ronde gaat in delen; het volgnummer zegt welke delen bij elkaar horen.
// Bij Doodle Dash reist het woord zelf mee met 'toon', zodat gasten niets vooraf hoeven te ontvangen. De teller maakt elk bericht uniek.
const GKL=['groen','geel','oranje','rood','blauw','paars','roze','zwart'];
const kaal=w=>[...String(w??'').replace(/[‘’´`]/g,"'").replace(/[“”„]/g,'"').replace(/[–—]/g,'-').replace(/[|~^\s]+/g,' ').trim()].map(c=>NR.has(c.toLowerCase())?c:(b=>NR.has(b.toLowerCase())?b:'')(c.normalize('NFD')[0])).join('').slice(0,70)||'?';
function maakBerichten(i,tag){tag%=10;if(i.spel==='w')return[pak(i.doe==='toon'?`w${i.teller%10}1|${kaal(i.w)}`:`w${i.teller%10}${i.doe==='verberg'?0:2}`)];
  const l=['A','B','C'].filter(p=>i.kaarten[p]),deel=ps=>pak(`p${tag}${l.join('').toLowerCase()}|`+ps.map(p=>p.toLowerCase()+Math.max(0,GKL.indexOf(i.kaarten[p].kleur))+i.kaarten[p].w.map(kaal).join('|')).join('|'));
  const een=deel(l);return een.length<=230?[een]:l.map(p=>deel([p]))}
function leesBericht(b){const t=pakuit(b);if(!t)return null;const f=t.split('|'),h=f.shift();
  if(/^w\d[012]$/.test(h))return h[2]==='1'?f.length===1&&f[0]?{spel:'w',teller:+h[1],doe:'toon',w:f[0]}:null:f.length?null:{spel:'w',teller:+h[1],doe:h[2]==='0'?'verberg':'nieuw'};
  if(!/^p\d[abc]{1,3}$/.test(h)||!f.length||f.length%7)return null;const kaarten={};
  for(let i=0;i<f.length;i+=7){const w=f.slice(i,i+7);if(!/^[abc][0-7]/.test(w[0]))return null;kaarten[w[0][0].toUpperCase()]={kleur:GKL[+w[0][1]],w:[w[0].slice(2),...w.slice(1)]}}
  return{spel:'p',tag:+h[1],plek:[...h.slice(2).toUpperCase()],kaarten}}
