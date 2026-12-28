// Tekst als geluid. Elke stand heeft een eigen startreeks, dus de luisteraar herkent de snelheid zelf.
// m: bits per toon, g: tonen tegelijk, w: wissel van toongroep tegen galm, T: symboolduur, r: codering
const STAND={laag:[{f0:1500,df:100,T:.05,m:4,g:2,w:2,r:'1/2'}],hoog:[{f0:17300,df:80,T:.05,m:4,g:1,w:2,r:'1/2'}]};
const VT=.05,VF={laag:[1500,100],hoog:[17300,80]};
const VOOR=[[3,12,7,0,14,5,10,1],[9,2,15,6,1,11,4,13],[6,9,0,13,3,8,12,2],[14,4,11,8,7,1,2,15]];
const GROOT=Array.from({length:42},(_,i)=>9+6*i),PONS={'1/2':[1,1],'2/3':[1,1,0,1],'3/4':[1,1,0,1,1,0]};
const crc16=b=>{let r=0xffff;for(const x of b){r^=x<<8;for(let i=0;i<8;i++)r=r&0x8000?(r<<1^0x1021)&0xffff:r<<1&0xffff}return r};
const par1=x=>{x^=x>>4;x^=x>>2;x^=x>>1;return x&1},UITV=Array.from({length:128},(_,s)=>[par1(s&0x79),par1(s&0x5b)]);
function vorm(B,c){const p=PONS[c.r],vol=(8*B+6)*2;let nut=0;for(let i=0;i<vol;i++)nut+=p[i%p.length];const e=c.m*c.g,n=Math.ceil(nut/e)*e;let st=Math.round(n*.618);const g=(a,b)=>b?g(b,a%b):a;while(g(st,n)>1)st++;return{vol,p,n,st,sym:n/e}}
const draai=(q,k,m)=>(5*q+3*k)&((1<<m)-1),fr=(c,q,k,t)=>c.f0+c.df*(((k*c.w+(q+k)%c.w)<<c.m)+t);
function duur(len,c){const B=GROOT.find(g=>g>=len+3);return B?8*VT+vorm(B,c).sym*c.T:0}
function golf(bytes,sr,band,sn){const c=STAND[band][sn],B=GROOT.find(g=>g>=bytes.length+3);if(!B)throw Error('te lang');
  const d=[bytes.length,...bytes];while(d.length<B-2)d.push(0);const h=crc16(d);d.push(h>>8,h&255);
  const {p,n,st,sym}=vorm(B,c),bits=new Uint8Array(n);let s=0,k=0,j=0;const uit=x=>{if(p[j++%p.length])bits[k++*st%n]=x},in1=b=>{s=(s>>1)|(b<<6);uit(UITV[s][0]);uit(UITV[s][1])};
  for(const x of d)for(let i=7;i>=0;i--)in1(x>>i&1);for(let i=0;i<6;i++)in1(0);
  const V=Math.round(VT*sr),m=Math.round(c.T*sr),data=new Float32Array(sym*m),r=Math.round(Math.min(.005,c.T*.12)*sr);
  for(let q=0;q<sym;q++)for(let a=0;a<c.g;a++){let t=0;for(let b=0;b<c.m;b++)t=t*2+bits[(q*c.g+a)*c.m+b];t^=draai(q,a,c.m);const w=2*Math.PI*fr(c,q,a,t)/sr,f=Math.PI*a*a/c.g+q*1.7*a;
    for(let i=0;i<m;i++)data[q*m+i]+=Math.sin(w*i+f)*Math.min(1,i/r,(m-i)/r)}
  let top=0;for(const v of data)top=Math.max(top,Math.abs(v));const sch=Math.min(.85/top*(c.g>2?1.25:1),1);
  const u=new Float32Array(8*V+data.length+Math.round(.05*sr)),rv=.005*sr;
  VOOR[sn].forEach((t,q)=>{const w=2*Math.PI*(VF[band][0]+VF[band][1]*(t+16*(q%2)))/sr;for(let i=0;i<V;i++)u[q*V+i]=.6*Math.sin(w*i)*Math.min(1,i/rv,(V-i)/rv)});
  for(let i=0;i<data.length;i++)u[8*V+i]=Math.max(-.85,Math.min(.85,data[i]*sch));return u}
function viterbi(l,k){let a=new Float32Array(64).fill(-1e9),b=new Float32Array(64);a[0]=0;const t=new Uint8Array(k*64);
  for(let i=0;i<k;i++){const x=l[2*i],y=l[2*i+1];for(let s=0;s<64;s++){const A=UITV[s<<1],C=UITV[s<<1|1],p=a[s<<1&63]+(A[0]?x:-x)+(A[1]?y:-y),q=a[(s<<1|1)&63]+(C[0]?x:-x)+(C[1]?y:-y);if(q>p){b[s]=q;t[i*64+s]=1}else{b[s]=p;t[i*64+s]=0}}[a,b]=[b,a]}
  const o=new Uint8Array(k);let s=0;for(let i=k-1;i>=0;i--){o[i]=s>>5;s=(s<<1|t[i*64+s])&63}return o}
function Ontvanger(sr,band,bij,bezig=()=>{}){
  const N=2**Math.ceil(Math.log2(52*sr)),K=N-1,ring=new Float32Array(N),V=Math.round(VT*sr),H=Math.round(sr*.01),cv=Float64Array.from({length:32},(_,t)=>2*Math.cos(2*Math.PI*(VF[band][0]+VF[band][1]*t)/sr));
  const venster=new Map(),ven=n=>{let v=venster.get(n);if(!v)venster.set(n,v=Float32Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*(i+.5)/n)));return v},lin=new Float32Array(Math.round(.2*sr));
  const E=[];let tot=0,vlg=V,stap=0,kand=null,oud=null,vrij=0;
  const laad=(p,n)=>{const v=ven(n);for(let i=0;i<n;i++)lin[i]=ring[p+i&K]*v[i]};
  const kracht=(co,n)=>{let a=0,b=0;for(let i=0;i<n;i++){const x=lin[i]+co*a-b;b=a;a=x}return a*a+b*b-co*a*b+1e-12};
  function start(){let bs=0,bv=0;for(let s=0;s<STAND[band].length;s++){let v=0;for(let q=0;q<8;q++){const e=E[E.length-1-(7-q)*5],o=16*(q%2);let z=0;for(let i=0;i<16;i++)z+=e[o+i];v+=Math.sqrt(e[o+VOOR[s][q]]/z)}if(v>bv){bv=v;bs=s}}return[bv/8,bs]}
  function fijn(p,s){let b=p,bv=-1;for(let d=-5;d<=5;d++){const x=p+Math.round(d*sr*.002);let v=0;for(let q=0;q<8;q++){laad(x+q*V,V);v+=Math.sqrt(kracht(cv[VOOR[s][q]+16*(q%2)],V))}if(v>bv){bv=v;b=x}}return b}
  function symbool(k){const c=k.c,q=k.e.length,n=k.m,p=k.p+8*V+Math.round(q*c.T*sr);laad(p,n);const e=new Float32Array(c.g<<c.m);for(let a=0;a<c.g;a++)for(let t=0;t<1<<c.m;t++)e[a<<c.m|t]=kracht(2*Math.cos(2*Math.PI*fr(c,q,a,t)/sr),n);k.e.push(e)}
  function zacht(k,sym){const c=k.c,M=1<<c.m,l=new Float32Array(sym*c.g*c.m),gem=new Float64Array(c.g*c.w*M);
    for(let q=0;q<sym;q++)for(let i=0;i<c.g*M;i++)gem[((q+(i>>c.m))%c.w)*c.g*M+i]+=k.e[q][i];const top=Math.max(...gem)*1e-4,x=new Float32Array(M);
    for(let q=0;q<sym;q++)for(let a=0;a<c.g;a++){const z=((q+a)%c.w)*c.g*M,dr=draai(q,a,c.m);let s=0;for(let t=0;t<M;t++){const i=a<<c.m|t;s+=x[t^dr]=k.e[q][i]/(gem[z+i]+top)}
      for(let b=0;b<c.m;b++){let m1=0,m0=0;for(let t=0;t<M;t++)if(t>>(c.m-1-b)&1){if(x[t]>m1)m1=x[t]}else if(x[t]>m0)m0=x[t];l[(q*c.g+a)*c.m+b]=(Math.sqrt(m1)-Math.sqrt(m0))/Math.sqrt(s)}}return l}
  function lees(l,B,v){const z=new Float32Array(v.vol);let k=0;for(let i=0;i<v.vol;i++)if(v.p[i%v.p.length])z[i]=l[k++*v.st%v.n];const o=viterbi(z,8*B+6),d=[];for(let i=0;i<B;i++){let x=0;for(let j=0;j<8;j++)x=x*2+o[8*i+j];d.push(x)}
    return crc16(d.slice(0,-2))===d[B-2]*256+d[B-1]&&d[0]<=B-3&&d[0]>0?d.slice(1,1+d[0]):null}
  const eind=()=>{kand=null};
  function stapje(){laad(tot-V,V);const e=new Float32Array(32);for(let t=0;t<32;t++)e[t]=kracht(cv[t],V);E.push(e);if(E.length>40)E.shift();if(E.length<36)return;
    const p=tot-8*V;if(p>=vrij){const [v,s]=start();if(v>.5&&(!kand||v>kand.v||tot-kand.p>12*V&&v>.62)){const c=STAND[band][s],hz=kand&&Math.abs(kand.p-p)<V;if(!hz&&kand&&kand.e.length>10)oud=kand;kand={p,v,s,c,m:Math.round(c.T*sr),e:[],g:0,rustig:0,fijn:0}}}
    if(!kand)return;const k=kand;if(!k.fijn){if(tot<k.p+8*V+V)return;k.p=fijn(k.p,k.s);k.fijn=1}
    while(tot>=k.p+8*V+Math.round((k.e.length+1)*k.c.T*sr)){symbool(k);
      // hoe toonachtig is het laatste stuk? zo merkt de luisteraar meteen dat het signaal voorbij is
      const x=k.e.at(-1),M=1<<k.c.m;let sc=0;for(let a=0;a<k.c.g;a++){let z=0,h=0;for(let t=0;t<M;t++){z+=x[a<<k.c.m|t];h=Math.max(h,x[a<<k.c.m|t])}sc+=h/z}let kr=0;for(const y of x)kr+=y;k.ref=k.e.length===1?kr:k.ref;k.top=Math.max(k.top||0,k.sm=(k.sm??kr)*.8+kr*.2);
      for(;;){const B=GROOT[k.g];if(B===undefined){oud=k;bij(null,{stand:k.s});return eind()}const v=vorm(B,k.c);if(k.e.length<v.sym)break;k.g++;
        const l=zacht(k,v.sym);let d=lees(l,B,v),x2=false;
        if(!d&&oud&&oud.s===k.s&&oud.e.length>=v.sym){const m=zacht(oud,v.sym);for(let i=0;i<m.length;i++)m[i]+=l[i];d=lees(m,B,v);x2=!!d}
        if(d&&bij(d,{x2,stand:k.s,duur:(tot-k.p)/sr})!==false){oud=null;vrij=tot;return eind()}}
      bezig(k.e.length*k.c.T,k.s);
      if(k.sm<k.top*.04&&k.e.length*k.c.T>.4){oud=k;bij(null,{stand:k.s});return eind()}}}
  return{voer(x){for(let i=0;i<x.length;i++){ring[tot&K]=x[i];if(++tot>=vlg){vlg+=H;stapje()}}}}}
