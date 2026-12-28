// Tekst inpakken: voorspelt elk teken uit de vorige 0 tot 4 tekens, voorgeoefend op Nederlandse woorden, met een rekencoder.
const TEK=['\u0000','|','^',...' abcdefghijklmnopqrstuvwxyz0123456789',..."éèëïöüêàáçñô'’-.,!?&:/()%+\"~"],NR=new Map(TEK.map((c,i)=>[c,i])),NT=TEK.length;
function Model(){const t=new Map();return{
  leer(h,s,g=1){for(let o=0;o<=4&&o<=h.length;o++){const k=o+h.slice(h.length-o);let r=t.get(k);if(!r)t.set(k,r=new Map());r.set(s,(r.get(s)||0)+g)}},
  kans(h){let p=new Array(NT).fill(1/NT);for(let o=0;o<=4&&o<=h.length;o++){const r=t.get(o+h.slice(h.length-o));if(!r)break;let n=0;for(const v of r.values())n+=v;const u=r.size*(o?1.3:.5),q=p.map(x=>x*u/(n+u));for(const [s,v] of r)q[s]+=v/(n+u);p=q}
    const f=p.map(x=>1+Math.floor(x*65000));return f}}}
let OEFEN='';
function vers(){const m=Model();let h='|';for(const c of OEFEN){const s=NR.get(c);if(s===undefined)continue;m.leer(h,s,1);h=(h+c).slice(-4)}return m}
const net=s=>[...s].map(c=>{const l=c.toLowerCase();return c!==l&&NR.has(l)?'^'+l:NR.has(c)?c:'~'}).join('');
// 32-bits rekencoder (Subbotin): bytes in, bytes uit, op elk toestel gelijk
const TOP=2**24,BOD=2**16,U=2**32;
function pak(tekst){const m=vers(),uit=[];let lo=0,r=U-1,h='|';for(const c of net(tekst)+'\u0000'){const s=NR.get(c),f=m.kans(h);let t=0,a=0;for(let i=0;i<NT;i++){if(i<s)a+=f[i];t+=f[i]}
    r=Math.floor(r/t);lo+=a*r;if(lo>=U){lo-=U;for(let i=uit.length-1;i>=0;i--){if(uit[i]<255){uit[i]++;break}uit[i]=0}}r*=f[s];while(r<TOP){uit.push(Math.floor(lo/TOP));lo=lo%TOP*256;r*=256}m.leer(h,s,2);h=(h+c).slice(-4)}
  // genoeg bytes om binnen het laatste interval te vallen
  uit.push(Math.floor(lo/TOP)+1&255);if(uit.at(-1)===0)for(let i=uit.length-2;i>=0;i--){if(uit[i]<255){uit[i]++;break}uit[i]=0}
  return uit}
function pakuit(b){const m=vers();let lo=0,r=U-1,c=0,p=0,h='|',o='';const nb=()=>b[p++]??0;for(let i=0;i<4;i++)c=c*256+nb();
  for(let n=0;n<900;n++){const f=m.kans(h);let t=0;for(const x of f)t+=x;r=Math.floor(r/t);let v=Math.floor(c/r);if(v>=t)v=t-1;let s=0,a=0;while(a+f[s]<=v)a+=f[s++];c-=a*r;r*=f[s];while(r<TOP){c=c*256+nb();r*=256}
    if(!s)return o.replace(/\^(.)/g,(_,x)=>x.toUpperCase());m.leer(h,s,2);o+=TEK[s];h=(h+TEK[s]).slice(-4)}return null}
const KL=['groen','geel','oranje','paars','zwart'];
const rondeTekst=k=>k.map(([kl,w])=>Math.max(0,KL.indexOf(kl))+w.join('|')).join('|');
const tekstRonde=t=>{const d=t.split('|');if(d.length%7)return null;const u=[];for(let i=0;i<d.length;i+=7){const w=d.slice(i,i+7);u.push([KL[+w[0][0]]||'zwart',[w[0].slice(1),...w.slice(1)]])}return u};
