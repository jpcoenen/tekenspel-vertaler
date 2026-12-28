// Berichten: p = Pictomania (tafel met A, B, C), d = Doodle Dash (kaart plus gekozen nummer).
// Een te lange ronde gaat in delen; het volgnummer zegt welke delen bij elkaar horen.
// s = seintje bij een Doodle Dash-kaart die gasten al hebben: welk woord, en open of dicht. De teller (0-9) maakt elk seintje uniek.
const GKL=['groen','geel','oranje','rood','blauw','paars','roze','zwart'];
const kaal=w=>[...String(w??'').replace(/[‘’´`]/g,"'").replace(/[“”„]/g,'"').replace(/[–—]/g,'-').replace(/[|~^\s]+/g,' ').trim()].map(c=>NR.has(c.toLowerCase())?c:(b=>NR.has(b.toLowerCase())?b:'')(c.normalize('NFD')[0])).join('').slice(0,70)||'?';
function maakBerichten(i,tag){tag%=10;if(i.spel==='d')return[pak(`d${tag}${i.nr}${i.open?1:0}${i.teller%10}|${i.w.map(kaal).join('|')}`)];
  const l=['A','B','C'].filter(p=>i.kaarten[p]),deel=ps=>pak(`p${tag}${l.join('').toLowerCase()}|`+ps.map(p=>p.toLowerCase()+Math.max(0,GKL.indexOf(i.kaarten[p].kleur))+i.kaarten[p].w.map(kaal).join('|')).join('|'));
  const een=deel(l);return een.length<=230?[een]:l.map(p=>deel([p]))}
const maakSein=(i,tag)=>pak(`s${tag%10}${i.nr}${i.open?1:0}${i.teller%10}`);
function leesBericht(b){const t=pakuit(b);if(!t)return null;if(/^s\d[1-7][01]\d$/.test(t))return{spel:'s',tag:+t[1],nr:+t[2],open:t[3]==='1',teller:+t[4]};
  const f=t.split('|'),h=f.shift();
  if(/^d\d[1-7][01]\d$/.test(h)&&f.length===7)return{spel:'d',tag:+h[1],nr:+h[2],open:h[3]==='1',teller:+h[4],w:f};
  if(!/^p\d[abc]{1,3}$/.test(h)||!f.length||f.length%7)return null;const kaarten={};
  for(let i=0;i<f.length;i+=7){const w=f.slice(i,i+7);if(!/^[abc][0-7]/.test(w[0]))return null;kaarten[w[0][0].toUpperCase()]={kleur:GKL[+w[0][1]],w:[w[0].slice(2),...w.slice(1)]}}
  return{spel:'p',tag:+h[1],plek:[...h.slice(2).toUpperCase()],kaarten}}
