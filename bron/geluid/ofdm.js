// Tekst als breedbandgeluid, zonder vaste snelheid.
// Honderden draaggolven tegelijk (OFDM, QPSK) en een turbocode waarvan elk blok andere controlebits draagt.
// De ontvanger telt zachte bits van alle gehoorde blokken op en is klaar zodra de controle klopt.
const FS=48000,N=4096,CP=1024,SY=N+CP;
const BAND={laag:{a:128,b:853,d:1},hoog:{a:1476,b:1690,d:1}};           // draaggolven van 11,7 Hz: 1,5-10 kHz en 17,3-19,8 kHz
const PIEK=2.1; // piek ten opzichte van het gemiddelde vermogen
const NM=85,NF=16,NL=4,STAP=3;                                         // lengteklassen (x3 bytes), bloknummers, berichtlabels
const rnd=z=>()=>{z=(z+0x6d2b79f5)>>>0;let t=Math.imul(z^z>>>15,1|z);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const schud=(n,z)=>{const r=rnd(z),p=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}return p};
const crc=b=>{let r=0xb704ce;for(const x of b){r^=x<<16;for(let i=0;i<8;i++)r=r&0x800000?(r<<1^0x864cfb)&0xffffff:r<<1&0xffffff}return r};
const FT=new Map();
function fft(re,im,terug){const n=re.length;let t=FT.get(n);if(!t){const c=new Float64Array(n/2),s=new Float64Array(n/2),o=new Uint32Array(n);for(let i=0;i<n/2;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=Math.sin(2*Math.PI*i/n)}const l=Math.log2(n);for(let i=0;i<n;i++){let x=0;for(let b=0;b<l;b++)x|=(i>>b&1)<<l-1-b;o[i]=x}FT.set(n,t={c,s,o})}
  const {c,s,o}=t,z=terug?1:-1;for(let i=0;i<n;i++){const j=o[i];if(j>i){let x=re[i];re[i]=re[j];re[j]=x;x=im[i];im[i]=im[j];im[j]=x}}
  for(let h=1;h<n;h*=2){const st=n/h/2;for(let i=0;i<n;i+=2*h)for(let j=0;j<h;j++){const wr=c[j*st],wi=z*s[j*st],a=i+j,b=a+h,xr=re[b]*wr-im[b]*wi,xi=re[b]*wi+im[b]*wr;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}}
// indeling per band: ijktoon (Zadoff-Chu), loodstoontjes met het blokkenmerk, en de databits
const PLAN={};
function plan(band){if(PLAN[band])return PLAN[band];const {a,b,d}=BAND[band],C=b-a,zr=new Float64Array(C),zi=new Float64Array(C);let L=C;const pr=n=>{for(let i=2;i*i<=n;i++)if(n%i===0)return false;return true};while(!pr(L))L--;
  for(let k=0;k<C;k++){const n=k%L,f=-Math.PI*7*(n*(n+1)%(2*L))/L;zr[k]=Math.cos(f);zi[k]=Math.sin(f)}
  const lood=[],dat=[];for(let s=0;s<d;s++)for(let k=0;k<C;k++)((k+s*4)%8===3?lood:dat).push(s*C+k);
  const P=lood.length,merk=[];const rij=(z,n)=>{const r=rnd(z);return Int8Array.from({length:n},()=>r()<.5?-1:1)};
  const M=Array.from({length:NM*NL},(_,i)=>rij(1000+i,P)),F=Array.from({length:NF},(_,i)=>rij(5000+i,P));
  return PLAN[band]={a,b,d,C,zr,zi,lood,dat,P,M,F,E:2*dat.length,perm:Array.from({length:NF},(_,i)=>schud(2*dat.length,900+i)),scr:Array.from({length:NF},(_,i)=>rij(7000+i,2*dat.length))}}
// turbocode (8 toestanden, 13/15 octaal) met cirkelbuffer
const VOL=new Uint8Array(16),PAR=new Uint8Array(16);for(let s=0;s<8;s++)for(let u=0;u<2;u++){const a=s>>2&1,b=s>>1&1,c=s&1,f=u^b^c;VOL[s*2+u]=f<<2|a<<1|b;PAR[s*2+u]=f^a^c}
const TC=new Map();
function turbo(K){let t=TC.get(K);if(t)return t;const pi=schud(K,K*7+1),p0=schud(K,K+11),p1=schud(K,K+12),buf=[];for(const i of p0)buf.push(i);for(const i of p1){buf.push(K+i);buf.push(2*K+i)}TC.set(K,t={pi,buf});return t}
function codeer(bits){const K=bits.length,{pi}=turbo(K),u=new Uint8Array(3*K);u.set(bits);let s=0;for(let i=0;i<K;i++){u[K+i]=PAR[s*2+bits[i]];s=VOL[s*2+bits[i]]}s=0;for(let i=0;i<K;i++){const b=bits[pi[i]];u[2*K+i]=PAR[s*2+b];s=VOL[s*2+b]}return u}
function bcjr(ls,lp,la,K,uit){const A=new Float32Array((K+1)*8).fill(-1e6),B=new Float32Array(8),B2=new Float32Array(8);A[0]=0;
  for(let i=0;i<K;i++){const g=(ls[i]+la[i])/2,h=lp[i]/2;let mx=-1e9;for(let s=0;s<8;s++){const x=A[i*8+s];for(let u=0;u<2;u++){const j=s*2+u,v=x+(u?g:-g)+(PAR[j]?h:-h),n=(i+1)*8+VOL[j];if(v>A[n])A[n]=v}}for(let s=0;s<8;s++)mx=Math.max(mx,A[(i+1)*8+s]);for(let s=0;s<8;s++)A[(i+1)*8+s]-=mx}
  for(let i=K-1;i>=0;i--){const g=(ls[i]+la[i])/2,h=lp[i]/2;let m1=-1e9,m0=-1e9,mx=-1e9;for(let s=0;s<8;s++){let b=-1e9;for(let u=0;u<2;u++){const j=s*2+u,v=B[VOL[j]]+(u?g:-g)+(PAR[j]?h:-h);if(v>b)b=v;const w=v+A[i*8+s];if(u){if(w>m1)m1=w}else if(w>m0)m0=w}B2[s]=b;if(b>mx)mx=b}for(let s=0;s<8;s++)B[s]=B2[s]-mx;uit[i]=(m1-m0-ls[i]-la[i])*.75}}
function ontcijfer(L,K){const {pi}=turbo(K),ls=L.subarray(0,K),l1=L.subarray(K,2*K),l2=L.subarray(2*K),lsp=new Float32Array(K),a=new Float32Array(K),b=new Float32Array(K),e=new Float32Array(K),B=K/8;for(let i=0;i<K;i++)lsp[i]=ls[pi[i]];
  for(let r=0;r<10;r++){bcjr(ls,l1,a,K,e);for(let i=0;i<K;i++)b[i]=e[pi[i]];const x=new Float32Array(K);bcjr(lsp,l2,b,K,x);for(let i=0;i<K;i++)a[pi[i]]=x[i];
    const d=[];for(let i=0;i<B;i++){let v=0;for(let j=0;j<8;j++){const k=i*8+j;v=v*2+(ls[k]+a[k]+e[k]>0?1:0)}d.push(v)}
    if(crc(d.slice(0,-3))===d[B-3]*65536+d[B-2]*256+d[B-1]&&d[0]>0&&d[0]<=B-4)return d.slice(1,1+d[0])}return null}
// zender: blok f van bericht met label lab; blokken sluiten op elkaar aan en eindigen met een ijktoon
function zender(bytes,band,lab){const p=plan(band),kl=Math.ceil((bytes.length+4)/STAP),B=kl*STAP;if(kl>NM)throw Error('te lang');const d=[bytes.length,...bytes];while(d.length<B-3)d.push(0);const c=crc(d);d.push(c>>16,c>>8&255,c&255);
  const K=8*B,bits=new Uint8Array(K);d.forEach((x,i)=>{for(let j=0;j<8;j++)bits[i*8+j]=x>>7-j&1});const code=codeer(bits),{buf}=turbo(K);
  const W=256,top=.88,doel=PIEK;
  const sym=(xr,xi,u,o)=>{const re=new Float64Array(N),im=new Float64Array(N);for(let k=0;k<p.C;k++){re[p.a+k]=xr[k];im[p.a+k]=xi[k]}fft(re,im,true);let e=0;for(const v of re)e+=v*v;const sc=1/Math.sqrt(e/N);
    // pieken afvlakken en de vervorming buiten de band weer weghalen, zodat het geluid harder kan zonder bijgeluiden
    for(let r=0;r<6;r++){const x=new Float64Array(N),y=new Float64Array(N);for(let i=0;i<N;i++)x[i]=Math.max(-doel*.9,Math.min(doel*.9,re[i]*(r?1:sc)));fft(x,y,false);re.fill(0);im.fill(0);for(let k=p.a;k<p.b;k++){re[k]=x[k]*2/N;im[k]=y[k]*2/N}fft(re,im,true)}
    let m=0;for(const v of re)m=Math.max(m,Math.abs(v));const g=Math.min(top/doel,top/m);
    for(let i=-W;i<SY;i++){const w=i<0?.5-.5*Math.cos(Math.PI*(i+W)/W):i>=SY-W?.5+.5*Math.cos(Math.PI*(i-SY+W)/W):1;if(o+i>=0&&o+i<u.length)u[o+i]+=re[(i-CP+2*N)%N]*g*w}};
  return{blok:(1+p.d)*SY,golf(van,aantal,kort){let o=CP*(kort?4:8);const u=new Float32Array(o+aantal*(1+p.d)*SY+SY+960);
    // aanloop: sommige toestellen dempen het eerste stukje geluid
    const r=rnd(1);{const xr=p.zr.map(()=>r()<.5?-1:1),t=new Float32Array(2*SY);sym(xr,p.zi.map(()=>0),t,0);for(let i=0;i<o-200;i++)u[i]=t[i%N+CP]*Math.min(1,i/2000)*.7*Math.min(1,(o-200-i)/200)}
    for(let f=van;f<van+aantal;f++){sym(p.zr,p.zi,u,o);o+=SY;const n=f%NF,m=p.M[(kl-1)*NL+lab],fr=p.F[n],xr=new Float64Array(p.C*p.d),xi=new Float64Array(p.C*p.d);
      p.lood.forEach((q,i)=>{const k=q%p.C,v=m[i]*fr[i];xr[q]=v*p.zr[k];xi[q]=v*p.zi[k]});const of=n*p.E,v=new Float32Array(p.E);for(let i=0;i<p.E;i++)v[p.perm[n][i]]=(code[buf[(of+i)%(3*K)]]?1:-1)*p.scr[n][i];
      p.dat.forEach((q,i)=>{const k=q%p.C,x=v[2*i]*Math.SQRT1_2,y=v[2*i+1]*Math.SQRT1_2;xr[q]=x*p.zr[k]-y*p.zi[k];xi[q]=x*p.zi[k]+y*p.zr[k]});
      for(let s=0;s<p.d;s++){sym(xr.subarray(s*p.C,(s+1)*p.C),xi.subarray(s*p.C,(s+1)*p.C),u,o);o+=SY}}
    sym(p.zr,p.zi,u,o);return u}}}
// opname op een andere snelheid omrekenen naar 48 kHz, met een vooraf berekend filter in 512 tussenstappen
function omzetter(sr){if(Math.abs(sr/FS-1)<1e-9)return x=>x;const st=sr/FS,F=512,T=32,b=Math.min(1,1/st)*.98,tab=new Float32Array((F+1)*T);for(let f=0;f<=F;f++){let w=0;for(let j=0;j<T;j++){const t=j-15-f/F,q=Math.PI*t*b,g=(Math.abs(q)<1e-9?1:Math.sin(q)/q)*(.5+.5*Math.cos(Math.PI*Math.min(1,Math.abs(t)/16.5)));tab[f*T+j]=g;w+=g}for(let j=0;j<T;j++)tab[f*T+j]/=w}
  let staart=new Float32Array(T),pos=15;return x=>{const h=new Float32Array(staart.length+x.length);h.set(staart);h.set(x,staart.length);const u=new Float32Array(Math.max(0,Math.ceil((h.length-17-pos)/st)));let n=0;while(pos<h.length-17&&n<u.length){const i=Math.floor(pos),o=Math.round((pos-i)*F)*T,k=i-15;let v=0;for(let j=0;j<T;j++)v+=tab[o+j]*h[k+j];u[n++]=v;pos+=st}
    const weg=Math.max(0,Math.floor(pos)-15);staart=h.slice(weg);pos-=weg;return u.subarray(0,n)}}
function Ontvanger(_,band,bij,stand=()=>{}){const p=plan(band),FR=(1+p.d)*SY,R=1<<18,Q=R-1,ring=new Float32Array(R),G=2*N,mag=new Float32Array(R);
  let tot=0,vlg=G,sporen=[],rest=null;const acc=new Float32Array(R);
  function neem(t){const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=ring[t+i&Q];fft(re,im,false);const h={r:new Float64Array(p.C),i:new Float64Array(p.C)};for(let k=0;k<p.C;k++){const x=re[p.a+k],y=im[p.a+k],a=p.zr[k],b=p.zi[k];h.r[k]=x*a+y*b;h.i[k]=y*a-x*b}return h}
  function zoek(){const o=tot-G,re=new Float64Array(G),im=new Float64Array(G);for(let i=0;i<G;i++)re[i]=ring[o+i&Q];fft(re,im,false);const a=new Float64Array(G),b=new Float64Array(G);
    if(!p.kr){const r=new Float64Array(G),q=new Float64Array(G),x=new Float64Array(N),y=new Float64Array(N);for(let k=0;k<p.C;k++){x[p.a+k]=p.zr[k];y[p.a+k]=p.zi[k]}fft(x,y,true);for(let i=0;i<N;i++){r[i]=x[i];q[i]=y[i]}fft(r,q,false);p.kr=r;p.ki=q}
    for(let k=2*p.a-8;k<2*p.b+8;k++){a[k]=re[k]*p.kr[k]+im[k]*p.ki[k];b[k]=im[k]*p.kr[k]-re[k]*p.ki[k]}fft(a,b,true);let g=0;for(let i=0;i<N;i++){const m=a[i]*a[i]+b[i]*b[i];mag[o+i&Q]=m;g+=m}g/=N;
    // optellen over opeenvolgende blokken: zo komt een zwakke ijktoon toch boven de ruis uit
    const nu=[];let l=null;for(let i=0;i<N;i++){const t=o+i,m=mag[t&Q]/g,s=acc[t&Q]=m+.85*(t>=FR?acc[t-FR&Q]:1);if(m>11||s>19){const w=Math.max(m/11,s/19);if(l&&t-l.t<CP){if(w>l.w){l.t=t;l.w=w}}else nu.push(l={t,w})}}
    for(const x of nu){const s=sporen.find(s=>{const d=((x.t-s.t0-s.drift())%FR+FR)%FR;return d<900||d>FR-900});if(s){s.piek=x.t;s.w=Math.max(s.w*.9,x.w);continue}
      if(sporen.length>=6){sporen.sort((a,b)=>a.w-b.w);if(sporen[0].w>x.w)continue;weg(sporen.shift())}sporen.push(spoor(x.t,x.w))}}
  const punt=t=>{let b=t,bv=-1;for(let s=t-700;s<=t+50;s+=25){let e=0;for(let i=0;i<CP-150;i+=3)e+=mag[s+i&Q];if(e>bv){bv=e;b=s}}return b-60};
  // een spoor volgt een reeks blokken op vaste afstand
  function spoor(t,w){let t0=punt(t),terug=0;while(terug<14&&t0-(terug+1)*FR>Math.max(0,tot-R+G+FR)&&acc[t-(terug+1)*FR&Q]>8)terug++;t0-=terug*FR;
    const s={t0,w,piek:t,n:0,x:0,Z:[],D:[],o:[],lo:[],Xr:new Float64Array(p.C),Xi:new Float64Array(p.C),ru:new Float64Array(p.C),hs:new Float32Array(p.M.length*NF),he:0,m:-1,f0:0,klaar:false,poog:0};s.drift=()=>s.n*s.x;return s}
  const hoek=(x,uc,us)=>{const w=2*Math.PI*x/N,cs=Math.cos(w),sn=Math.sin(w);let c=Math.cos(w*p.a),s=Math.sin(w*p.a);for(let k=0;k<p.C;k++){uc[k]=c;us[k]=s;const d=c*cs-s*sn;s=s*cs+c*sn;c=d}};
  const uc=new Float64Array(p.C),us=new Float64Array(p.C);
  function kanaal(s,a,b,na){const C=p.C,r=new Float64Array(C),i=new Float64Array(C);for(let j=a;j<=b;j++){hoek(j*s.x-s.o[j],uc,us);const z=s.Z[j];for(let k=0;k<C;k++){r[k]+=z.r[k]*uc[k]-z.i[k]*us[k];i[k]+=z.r[k]*us[k]+z.i[k]*uc[k]}}const g=1/(b-a+1);for(let k=0;k<C;k++){r[k]*=g;i[k]*=g}return{r,i,n:b-a+1}}
  // zachte bits van blok j bij kanaal h
  function bits(s,j,h){const C=p.C,Lr=new Float64Array(C*p.d),Li=new Float64Array(C*p.d);for(let q=0;q<p.d;q++){const D=s.D[j][q];hoek((j+(1+q)/(1+p.d))*s.x-s.o[j],uc,us);for(let k=0;k<C;k++){const dr=D.r[k]*uc[k]-D.i[k]*us[k],di=D.r[k]*us[k]+D.i[k]*uc[k],w=1/(s.n0[k]*(1+1/h.n));Lr[q*C+k]=(dr*h.r[k]+di*h.i[k])*w;Li[q*C+k]=(di*h.r[k]-dr*h.i[k])*w}}return{Lr,Li}}
  // lezing van een blok met alleen zijn eigen twee ijktonen: kan tegen bewegen en haperingen
  function lokaal(s,j,v){const C=p.C,A=s.Z[j],Z=s.Z[j+1],xr=new Float64Array(C),xi=new Float64Array(C),lim=band==='hoog'?5:9,S=[];for(let k=0;k<C;k++){xr[k]=A.r[k]*Z.r[k]+A.i[k]*Z.i[k];xi[k]=A.r[k]*Z.i[k]-A.i[k]*Z.r[k]}
    const w=x=>{hoek(x,uc,us);let v=0;for(let k=0;k<C;k++)v+=xr[k]*uc[k]-xi[k]*us[k];return v};for(let x=-lim;x<=lim;x+=.3)S.push([x,w(x)]);const T=[];for(let i=1;i<S.length-1;i++)if(S[i][1]>S[i-1][1]&&S[i][1]>=S[i+1][1])T.push(S[i]);T.sort((a,b)=>b[1]-a[1]);
    return T.slice(0,band==='hoog'?4:1).map(([m])=>{let b=m,bv=-1e99;for(let x=m-.3;x<=m+.301;x+=.05){const q=w(x);if(q>bv){bv=q;b=x}}
      const hr=new Float64Array(C),hi=new Float64Array(C),ru=new Float64Array(C);hoek(b,uc,us);let gm=0;for(let k=0;k<C;k++){const zr=Z.r[k]*uc[k]-Z.i[k]*us[k],zi=Z.r[k]*us[k]+Z.i[k]*uc[k];hr[k]=(A.r[k]+zr)/2;hi[k]=(A.i[k]+zi)/2;gm+=ru[k]=((A.r[k]-zr)**2+(A.i[k]-zi)**2)/2}gm/=C;
      const Lr=new Float64Array(C*p.d),Li=new Float64Array(C*p.d),n0=new Float64Array(C);for(let k=0;k<C;k++){let e=0,n=0;for(let i=Math.max(0,k-8);i<=Math.min(C-1,k+8);i++){e+=ru[i];n++}n0[k]=1/(1.5*(e/n+gm*.1+1e-20))}
      for(let q=0;q<p.d;q++){const D=s.D[j][q];hoek(b*(1+q)/(1+p.d),uc,us);for(let k=0;k<C;k++){const dr=D.r[k]*uc[k]-D.i[k]*us[k],di=D.r[k]*us[k]+D.i[k]*uc[k];Lr[q*C+k]=(dr*hr[k]+di*hi[k])*n0[k];Li[q*C+k]=(di*hr[k]-dr*hi[k])*n0[k]}}return{Lr,Li,x:b+v}})}
  const lood=b=>Float64Array.from(p.lood,q=>Math.max(-5,Math.min(5,b.Lr[q])));
  function verder(s){const C=p.C,j=s.n;if(!j){s.o[0]=0;s.Z[0]=neem(s.t0)}
    s.o[j+1]=Math.round((j+1)*s.x);const t=s.t0+j*FR+s.o[j];s.D[j]=[];for(let q=0;q<p.d;q++)s.D[j].push(neem(t+(1+q)*SY));const A=s.Z[j],Z=s.Z[j+1]=neem(s.t0+(j+1)*FR+s.o[j+1]);s.n++;
    const v=s.o[j+1]-s.o[j];hoek(-v,uc,us);for(let k=0;k<C;k++){const r=A.r[k]*Z.r[k]+A.i[k]*Z.i[k],i=A.r[k]*Z.i[k]-A.i[k]*Z.r[k];s.Xr[k]=s.Xr[k]*.97+r*uc[k]-i*us[k];s.Xi[k]=s.Xi[k]*.97+r*us[k]+i*uc[k]}
    if(s.klaar)return;
    // klokverschil per blok uit alle ijktonen samen
    let xb=0,vb=-1e99;const pr=(x)=>{hoek(x,uc,us);let v=0;for(let k=0;k<C;k++)v+=s.Xr[k]*uc[k]-s.Xi[k]*us[k];return v};
    const lim=band==='hoog'?4.2:6;for(let x=-lim;x<=lim+.001;x+=.3){const v=pr(x)*(1-Math.abs(x)*.004);if(v>vb){vb=v;xb=x}}const mid=xb;for(let x=mid-.3;x<=mid+.301;x+=.03){const v=pr(x)*(1-Math.abs(x)*.004);if(v>vb){vb=v;xb=x}}s.x=xb;
    hoek(xb-v,uc,us);const ru=new Float64Array(C);for(let k=0;k<C;k++){const zr=Z.r[k]*uc[k]-Z.i[k]*us[k],zi=Z.r[k]*us[k]+Z.i[k]*uc[k];ru[k]=((A.r[k]-zr)**2+(A.i[k]-zi)**2)/2}
    const w=Math.max(.08,1/s.n);for(let k=0;k<C;k++)s.ru[k]+=(ru[k]-s.ru[k])*w;let gm=0;for(const v of s.ru)gm+=v;gm/=C;s.n0=new Float64Array(C);const br=s.n>6?3:8;for(let k=0;k<C;k++){let e=0,n=0;for(let i=Math.max(0,k-br);i<=Math.min(C-1,k+br);i++){e+=s.ru[i];n++}s.n0[k]=e/n+gm*.05+1e-20}
    const ver=Math.max(0,s.n-24),breed=kanaal(s,ver,s.n),lb=lood(bits(s,j,breed)),lok=s.lo[j]=lokaal(s,j,v);
    // welk bericht en welk blok? tel de aanwijzingen over alle blokken op
    if(s.m>=0){const M=p.M[s.m],F=p.F[(s.f0+j)%NF];let t=0;for(const l of [lb,...lok.map(lood)]){let a=0;for(let i=0;i<p.P;i++)a+=l[i]*M[i]*F[i];t=Math.max(t,a/(Math.hypot(...l)+1e-9))}s.sc=(s.sc||0)*.7+t*.3;if(t>4)s.goed=(s.goed||0)+1}
    else{const tel=(l,op)=>{const y=new Float64Array(p.P);let e=0,be=0,bi=-1;for(const v of l)e+=v*v;for(let f=0;f<NF;f++){const F=p.F[f],h=(f-j%NF+NF)%NF;for(let i=0;i<p.P;i++)y[i]=l[i]*F[i];for(let m=0;m<p.M.length;m++){const M=p.M[m];let c=0;for(let i=0;i<p.P;i++)c+=y[i]*M[i];const q=m*NF+h;if(op)c=s.hs[q]+=c;if(c>be){be=c;bi=q}}}return[be/Math.sqrt(op?(s.he+=e):e+1e-9),bi]};
      // een al bekend bericht mag met minder zekerheid herkend worden, als het bloknummer ook bij de tijd past
      const ken=sporen.filter(o=>o!==s&&o.m>=0&&!o.klaar&&o.goed>=2);{let bz=3.6,bq=-1;const E=Math.sqrt(s.he+lb.reduce((a,v)=>a+v*v,0)+1e-9);for(const o of ken){const m=o.m,v0=Math.round((s.t0-o.t0)/FR)+o.f0;for(const [l,e,op] of [[lb,E,1],...lok.map(lood).map(l=>[l,Math.hypot(...l)+1e-9,0])])for(let d=-1;d<=1;d++){const h=((v0+d)%NF+NF)%NF,F=p.F[(h+j)%NF];let c=op?s.hs[m*NF+h]:0;for(let i=0;i<p.P;i++)c+=l[i]*p.M[m][i]*F[i];if(c/e>bz){bz=c/e;bq=m*NF+h}}}if(bq>=0){s.m=bq/NF|0;s.f0=bq%NF;s.sc=5}}
      if(s.m<0){let [z,q]=tel(lb,true);if(!(z>=5.8)){let bz=0;for(const l of lok){const [a,b]=tel(lood(l),false);if(a>bz){bz=a;q=b}}
        // twee keer hetzelfde merk op rij is ook genoeg
        if(bz<6.2&&!(bz>4.6&&s.vq===q)){s.vq=bz>4.6?q:-1;return}}if(!(q>=0))return;s.m=q/NF|0;s.f0=q%NF;s.sc=6;s.goed=2}}
    const kl=(s.m/NL|0)+1,K=8*kl*STAP,{buf}=turbo(K),L=new Float32Array(3*K),M=p.M[s.m];const eerst=Math.max(0,s.n-60);
    for(let q=eerst;q<s.n;q++){const f=(s.f0+q)%NF,F=p.F[f];let g=null,gv=-9,nr=0;const br0=s.n>1&&q>=ver;
      for(const b of s.n>1&&q>=ver?[bits(s,q,breed),...s.lo[q]]:s.lo[q]){let c=0,e=1e-12;for(let i=0;i<p.P;i++){const v=b.Lr[p.lood[i]]*M[i]*F[i];c+=v;e+=v*v}
        // gemiddelde en spreiding op de loodstoontjes geven de juiste schaal van de zachte bits
        const mu=c/p.P,va=Math.max(e/p.P-mu*mu,mu*mu*.02),sc=mu/Math.sqrt(va)*Math.sqrt(p.P)-(br0&&nr===0?0:br0?1.2:2);nr++;if(sc>gv&&mu>0&&(br0&&nr===1||sc>.8)){gv=sc;g={b,a:mu/va*2*Math.SQRT1_2}}}
      if(!g)continue;const of=f*p.E,pe=p.perm[f],sr2=p.scr[f];for(let i=0;i<p.E;i++){const z=pe[i],v=(z&1?g.b.Li:g.b.Lr)[p.dat[z>>1]]*g.a*sr2[i];L[buf[(of+i)%(3*K)]]+=Math.max(-14,Math.min(14,v))}}
    stand(s.n,s.m);s.L=L.slice();const mee=sporen.filter(o=>o!==s&&o.m===s.m&&o.L&&!o.klaar&&o.goed>=1).map(o=>o.L);if(rest&&rest.m===s.m&&tot-rest.t<60*FS)mee.push(rest.L);const oud=mee.length>0;
    let u=s.n*p.E<K*1.02?null:ontcijfer(L,K); // eerst op eigen kracht, dan pas met wat er eerder is gehoord
    if(!u&&oud){for(const q of mee)for(let i=0;i<L.length;i++)L[i]+=q[i];u=ontcijfer(L,K)}
    if(u&&bij(u,{m:s.m,blokken:s.n,duur:(s.n+1/(1+p.d))*FR/FS,hulp:oud})!==false){s.klaar=true;s.Z=[];s.D=[];s.lo=[];rest=null;for(const o of [...sporen])if(o!==s&&o.m===s.m)sporen.splice(sporen.indexOf(o),1)}}
  function weg(s){if(s.m>=0&&!s.klaar&&s.L&&s.n>1){const L=s.L;if(rest&&rest.m===s.m&&tot-rest.t<60*FS)for(let i=0;i<L.length;i++)L[i]+=rest.L[i];rest={m:s.m,L,t:tot};if(!sporen.some(o=>o!==s&&o.m===s.m))bij(null,{m:s.m,blokken:s.n})}}
  function stap(){zoek();for(const s of [...sporen]){if(s.klaar){if(tot-s.piek>2*FR)sporen.splice(sporen.indexOf(s),1);continue}
      while(!s.klaar&&sporen.includes(s)&&tot>=s.t0+(s.n+1)*FR+s.drift()+N+12)verder(s);
      if(!s.klaar&&sporen.includes(s)&&(tot-s.piek>(s.m>=0?5:3)*FR+G&&(s.m<0||s.sc<3)||s.n>220)){weg(s);sporen.splice(sporen.indexOf(s),1)}}}
  const voeg=v=>{ring[tot&Q]=v;if(++tot>=vlg){vlg+=N;stap()}};
  return{voer(x){for(let i=0;i<x.length;i++)voeg(x[i])}}}
