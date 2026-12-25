const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let LG='ar';try{LG=localStorage.getItem('detro-lang')||(/^ar/i.test(navigator.language)?'ar':'en')}catch(e){LG=/^ar/i.test(navigator.language)?'ar':'en'}
const t=(k,v)=>{let x=(I18N[LG]&&I18N[LG][k])||I18N.en[k]||k;if(v)for(const q in v)x=x.split('{'+q+'}').join(v[q]);return x};
const TN=new Proxy({},{get:(_,k)=>t(k)}),TE={floor:'FLOOR',column:'COLUMN',beam:'BEAM',cbeam:'CONT. BEAM',joint:'JOINT',slab:'SLAB',footing:'FOOTING'};
const FD={floor:[['tws','l_ftws','H12@150 C/C'],['twl','l_ftwl','H12@200 C/C'],['ows','l_fows','H12@150 C/C'],['owl','l_fowl','H10@200 C/C'],['tt','l_ftt','']],
joint:[['cmain','l_cmain','8H20'],['clink','l_jlink','H10@100 C/C'],['btop','l_top','3H16'],['bbot','l_bot','3H16'],['cl','l_cornerL','2H16']],
cbeam:[['top','l_ctop','2H16'],['tsup','l_tsup','3H16'],['bot','l_bot','4H20'],['link','l_link','H10@200 C/C'],['jlink','l_jlink','H10@100 C/C']],
column:[['main','l_main','8H16'],['link','l_link','H10@150 C/C']],
beam:[['top','l_top','3H16'],['bot','l_bot','4H16'],['link','l_link','H10@150 C/C']],
slab:[['bx','l_bx','H12@200 C/C'],['by','l_by','H12@200 C/C'],['tx','l_tx',''],['ty','l_ty','']],
footing:[['bx','l_bx','H16@200 C/C'],['by','l_by','H16@200 C/C'],['tx','l_tx',''],['ty','l_ty','']]};
const V={floor:{},column:{},beam:{},cbeam:{},joint:{},slab:{},footing:{}};
const S={type:'column',cur:null,cands:[],txt:[],layers:[],ox:0,oy:0,u:1,out:null,auto:true};
const COL={PANEL:8,CONCRETE:7,STIRRUP:1,REBAR:1,REBAR_BX:1,REBAR_BY:7,REBAR_TX:4,REBAR_TY:5,DIM:4,TEXT:7};
const STY={PANEL_BM:['#d97706',1],PANEL_CL:['#7c3aed',1],PANEL:['#6b6b78',1.2],PANEL_TW:['#3b5bdb',1],PANEL_OW:['#e10b2b',1],PANEL_X:['#8a8a96',1],CONCRETE:['#0B0B0F',2.2],STIRRUP:['#E10B2B',1.8],REBAR:['#E10B2B',1],REBAR_BX:['#E10B2B',1.3],REBAR_BY:['#0B0B0F',1.3],REBAR_TX:['#00A3B0',1.3,'6 4'],REBAR_TY:['#006E78',1.3,'6 4'],DIM:['#00808C',1],TEXT:['#0B0B0F',1]};
/* ---- DXF reading ---- */
function parseDXF(t){
 const L=t.split(/\r?\n/),E=[];let i=0,inEnt=false,cur=null;
 for(;i+1<L.length;i+=2){const c=+L[i].trim(),v=L[i+1].trim();
  if(c==0&&v=='ENDSEC'&&inEnt)break;
  if(c==2&&v=='ENTITIES'){inEnt=true;continue}
  if(!inEnt)continue;
  if(c==0){if(cur)E.push(cur);cur={t:v,c:[]}}else if(cur)cur.c.push([c,L[i+1]])}
 if(cur)E.push(cur);
 const polys=[],txt=[],layers=new Set(),pts=[];let pl=null;
 const lay=e=>{const f=e.c.find(a=>a[0]==8);return f?f[1].trim():'0'};
 for(const e of E){const ly=lay(e);layers.add(ly);
  if(e.t=='LINE'){const g=k=>+(e.c.find(a=>a[0]==k)||[0,0])[1];pts.push([g(10),g(20)],[g(11),g(21)])}
  else if(e.t=='LWPOLYLINE'){const p=[];let x=null;for(const[c,v]of e.c){if(c==10)x=+v;else if(c==20&&x!==null){p.push([x,+v]);x=null}}
   const fl=+((e.c.find(a=>a[0]==70)||[0,0])[1]);polys.push({p,closed:!!(fl&1)});pts.push(...p)}
  else if(e.t=='POLYLINE'){const fl=+((e.c.find(a=>a[0]==70)||[0,0])[1]);pl={p:[],closed:!!(fl&1)}}
  else if(e.t=='VERTEX'&&pl){const g=k=>+(e.c.find(a=>a[0]==k)||[0,0])[1];pl.p.push([g(10),g(20)])}
  else if(e.t=='SEQEND'&&pl){polys.push(pl);pts.push(...pl.p);pl=null}
  else if(e.t=='TEXT'||e.t=='MTEXT'){e.c.filter(a=>a[0]==1||a[0]==3).forEach(a=>txt.push(a[1]))}
  else if(e.t=='CIRCLE'){const g=k=>+(e.c.find(a=>a[0]==k)||[0,0])[1];pts.push([g(10)-g(40),g(20)-g(40)],[g(10)+g(40),g(20)+g(40)])}}
 return finish(polys,txt,layers,pts,E.length);
}
function finish(polys,txt,layers,pts,n){
 const bb=p=>{const x=p.map(a=>a[0]),y=p.map(a=>a[1]);return{x0:Math.min(...x),y0:Math.min(...y),w:Math.max(...x)-Math.min(...x),h:Math.max(...y)-Math.min(...y)}};
 let cands=polys.filter(q=>q.closed&&q.p.length>=3).map(q=>bb(q.p)).filter(b=>b.w>0&&b.h>0).sort((a,b)=>b.w*b.h-a.w*a.h);
 const seen=new Set();cands=cands.filter(b=>{const k=[b.x0,b.y0,b.w,b.h].map(n=>n.toFixed(2)).join();if(seen.has(k))return false;seen.add(k);return true}).slice(0,12);
 if(!cands.length&&pts.length){const b=bb(pts);if(b.w>0&&b.h>0)cands=[b]}
 return{cands,txt,layers:[...layers],n};
}
function classify(W,H){
 const T=S.txt.join(' ').toLowerCase(),Ly=S.layers.join(' ').toLowerCase(),mn=Math.min(W,H),mx=Math.max(W,H);
 const K=[['footing',/footing|found|ftg|قاعد|\bf\d+\b/],['slab',/slab|بلاط|\bs\d+\b/],['beam',/beam|كمر|جسر|\bb\d+\b/],['column',/column|colum|عمود|اعمدة|\bc\d+\b/]];
 for(const[k,r]of K){if(r.test(T))return[k,'r_text'];if(r.test(Ly.replace(/\d+/g,'')))return[k,'r_layer']}
 if(mx>=3000)return['slab','r_big'];
 if(mn>=900)return['footing','r_wide'];
 if(mx/mn>=1.8&&mx<=1200)return['beam','r_ratio'];
 return['column','r_compact'];
}
/* ---- bars ---- */
function pb(s){const m=/^\s*(?:(\d+)\s*)?[HTYØΦ⌀]\s*(\d+)(?:\s*@\s*(\d+))?/i.exec(s||'');return m?{n:m[1]?+m[1]:null,d:+m[2],s:m[3]?+m[3]:null}:null}
/* ---- code tables & shape engine ---- */
const PG={6:110,8:115,10:120,12:125,16:130,20:190,25:240,32:305,40:380,50:475},PL={6:110,8:115,10:130,12:160,16:210,20:290,25:365,32:465,40:580,50:725};
const near=(tb,d)=>{const k=Object.keys(tb).map(Number).sort((a,b)=>a-b);return tb[k.find(x=>x>=d)||k[k.length-1]]};
const RAD=Math.PI/180;
function rr(code,d,kind){if(code=='bs'||code=='ec2')return d<=16?2*d:3.5*d;if(code=='aci'){if(kind=='link')return d<=16?2*d:3*d;return d<=25?3*d:(d<=36?4*d:5*d)}return 2*d}
function bendDed(code,d,deg,kind){if(code=='simple')return 0;const r=rr(code,d,kind);if(code=='bs'&&deg>=90)return .5*r+d;const k=(r+d)*Math.tan(deg*RAD/2);return 2*k-deg*RAD*(r+d/2)}
function hookOf(code,d,kind){
 if(code=='bs')return{leg:near(kind=='link'?PL:PG,d),ded:.5*rr(code,d,kind)+d};
 if(code=='ec2'){const deg=kind=='link'?135:90,e=Math.max(10*d,70),r=rr(code,d,kind),k=(r+d)*Math.tan(deg*RAD/2);return{leg:e+k,ded:2*k-deg*RAD*(r+d/2)}}
 if(code=='aci'){const deg=kind=='link'?135:90,e=kind=='link'?Math.max(6*d,75):12*d,r=rr(code,d,kind),k=(r+d)*Math.tan(deg*RAD/2);return{leg:e+k,ded:2*k-deg*RAD*(r+d/2)}}
 return{leg:kind=='link'?Math.max(10*d,75):12*d,ded:0}}
function ecMat(){const fck=Math.min(+$('#fck').value||30,50),fyk=+$('#fyk').value||500,fctm=.3*Math.pow(fck,2/3),fbd=2.25*.7*fctm/1.5;return{fck,fyk,fctm,fbd,fyd:fyk/1.15}}
const ec2lb=(m,d)=>d/4*m.fyd/m.fbd,ec2lap=(m,d)=>Math.ceil(Math.max(1.5*ec2lb(m,d),.45*ec2lb(m,d),15*d,200)/10)*10;
const worst=(p,ties)=>{const R=[p[0],p[p.length-1],...ties];let w=0;for(const q of p)w=Math.max(w,Math.min(...R.map(r=>Math.abs(r-q))));return w};
function ecChecks(x){
 const m=ecMat(),A=d=>Math.PI*d*d/4,out=[],ck=(k,v,ok)=>out.push({k,v,ok}),{W,H,c,type}=x,cl=d=>Math.max(d,20,25);
 const cov=d=>ck('ck_cover',{a:c,b:d+10},c>=d+10),amin=(b,d)=>Math.max(.26*m.fctm/m.fyk*b*d,.0013*b*d);
 if(type=='column'&&x.main&&x.xs){const d=x.main.d,lk=x.lk,As=x.tot*A(d),lim=Math.min(20*d,Math.min(W,H),400);
  ck('ck_minphi',{a:d},d>=8);ck('ck_linkphi',{a:lk.d,b:Math.max(6,d/4)},lk.d>=Math.max(6,d/4));
  ck('ck_linksp_col',{a:x.ls,b:Math.round(lim)},x.ls<=lim);
  const w=Math.max(worst(x.xs,x.tieYp),worst(x.ys,x.tieXp));ck('ck_restr',{a:Math.round(w)},w<=150);
  const sp=Math.min((x.xs[x.xs.length-1]-x.xs[0])/(x.xs.length-1),(x.ys[x.ys.length-1]-x.ys[0])/(x.ys.length-1))-d;ck('ck_clear',{a:Math.round(sp),b:cl(d)},sp>=cl(d));
  const rho=As/(W*H)*100;ck('ck_rho',{a:rho.toFixed(2)},rho>=.2&&rho<=4);cov(Math.max(d,lk.d));
  ck('ck_lap',{d,a:Math.round(ec2lb(m,d)),b:ec2lap(m,d),f:m.fck},true)}
 else if(type=='beam'&&x.bot&&x.tieYp){const b=x.bot,t=x.top,lk=x.lk,d=H-c-lk.d-b.d/2,Asb=x.nb*A(b.d),Ast=t?x.nt*A(t.d):0,mn=amin(W,d);
  ck('ck_asmin',{a:Math.round(Asb),b:Math.round(mn)},Asb>=mn);ck('ck_asmax',{a:Math.round(Asb+Ast),b:Math.round(.04*W*H)},Asb+Ast<=.04*W*H);
  [[b,x.nb],[t,x.nt]].forEach(([q,n])=>{if(q&&n>1){const s=(W-2*(c+lk.d)-n*q.d)/(n-1);ck('ck_clear',{a:Math.round(s),b:cl(q.d)},s>=cl(q.d))}});
  ck('ck_linksp_beam',{a:x.ls,b:Math.round(.75*d)},x.ls<=.75*d);
  const legs=2+x.tieYp.length,sl=(W-2*c-lk.d)/(legs-1),lm=Math.min(.75*d,600);ck('ck_legsp',{a:Math.round(sl),b:Math.round(lm)},sl<=lm);
  const rw=legs*A(lk.d)/(x.ls*W)*100,rm=.08*Math.sqrt(m.fck)/m.fyk*100;ck('ck_rhow',{a:rw.toFixed(3),b:rm.toFixed(3)},rw>=rm);cov(Math.max(b.d,lk.d))}
 else if(type=='slab'||type=='footing'){const T=x.T;if(!(T>0)){ck('ck_need_t',{},false);return out}
  const bs={};['bx','by'].forEach(k=>{const b=pb(x.v[k]);if(b&&b.s)bs[k]=b});const ks=Object.keys(bs);if(!ks.length)return out;
  const sp=ks.map(k=>bs[k].s).sort((p,q)=>p-q),mm=Math.min(3*T,400),sc=Math.min(3.5*T,450);
  ck('ck_maxsp_main',{a:sp[0],b:Math.round(mm)},sp[0]<=mm);ck('ck_maxsp_sec',{a:sp[sp.length-1],b:Math.round(sc)},sp[sp.length-1]<=sc);
  ks.forEach(k=>{const b=bs[k],d=T-c-b.d/2,As=A(b.d)*1000/b.s,mn=amin(1000,d);ck('ck_asmin',{a:Math.round(As),b:Math.round(mn)},As>=mn);const g=b.s-b.d;ck('ck_clear',{a:Math.round(g),b:cl(b.d)},g>=cl(b.d))});
  [['bx','tx'],['by','ty']].forEach(([p,q])=>{const As=[p,q].reduce((a,k)=>{const b=pb(x.v[k]);return a+(b&&b.s?A(b.d)*1000/b.s:0)},0);ck('ck_asmax',{a:Math.round(As),b:Math.round(.04*1000*T)},As<=.04*1000*T)});
  cov(Math.max(...ks.map(k=>bs[k].d)))}
 return out;
}
function stPos(L,ls,lz,sz){
 const u=q=>{const a=[];for(let x=50;x<=L-50+1e-6;x+=q)a.push(x);return a};
 if(!lz||!sz||2*lz>=L)return u(lz&&sz?sz:ls);
 const zl=[];for(let x=50;x<=lz+1e-6;x+=sz)zl.push(x);const zr=zl.map(x=>L-x).reverse(),mid=[],z0=zl[zl.length-1],gap=zr[0]-z0,k=Math.max(0,Math.ceil(gap/ls-1e-9)-1);
 for(let i=1;i<=k;i++)mid.push(Math.round(z0+gap*i/(k+1)));return[...zl,...mid,...zr]}
const maxGap=(p,ties)=>{const r=[p[0],p[p.length-1],...ties].sort((a,b)=>a-b);let g=0;for(let i=1;i<r.length;i++)g=Math.max(g,r[i]-r[i-1]);return g};
const linkLen=(code,d,A,B)=>{const h=hookOf(code,d,'link');return 2*(A+B)+2*h.leg-3*bendDed(code,d,90,'link')-2*h.ded};
const tieLen=(code,d,A)=>{const h=hookOf(code,d,'link');return A+2*h.leg-2*h.ded};
const pick=(k,m)=>{const r=[];for(let q=0;q<Math.min(k,m);q++){const i=Math.min(m,Math.max(1,Math.round((q+1)*(m+1)/(Math.min(k,m)+1))));if(!r.includes(i))r.push(i)}return r};
function build(){
 if(S.type=='cbeam')return buildCB();
 if(S.type=='joint')return buildJT();
 if(S.type=='floor')return buildFL();
 const W=+$('#W').value,H=+$('#H').value,c=+$('#cov').value||40,v=V[S.type],P=[],M=[],sm=[],code=$('#code').value;
 const bars=[],MK={},L=+$('#len').value||3000,lapF=+$('#lap').value||40,lapLen=d=>code=='ec2'?ec2lap(ecMat(),d):lapF*d,hk=$('#hook').checked,N=Math.max(1,Math.floor(+$('#qty').value||1)),T=+$('#thk').value||0;
 const tiX=Math.max(0,Math.floor(+$('#tieX').value||0)),tiY=Math.max(0,Math.floor(+$('#tieY').value||0)),crk=Math.max(0,Math.floor(+$('#crk').value||0));
 const th=Math.max(W,H)/26,cb=S.type=='column'||S.type=='beam';let nl=0;
 const add=(key,desc,d,n,len,shape)=>{const m=String(bars.length+1).padStart(2,'0');bars.push({m,desc,d,n:n*N,len:Math.round(len),shape});MK[key]=m;return m};
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),C=(x,y,r)=>P.push({t:'c',x,y,r,l:'REBAR'}),T_=(x,y,s,a,h,ly)=>P.push({t:'t',x,y,h:h||th,s,a:a||'s',l:ly||'TEXT'});
 const R=(a,b,c2,d,y)=>{l(a,b,c2,b,y);l(c2,b,c2,d,y);l(c2,d,a,d,y);l(a,d,a,b,y)};
 const done=(extra)=>{const o={P,M,sm,th,W,H,bars,L,N,nl,vol:cb?W*H*L*N/1e9:0,ctx:{W,H,L,T,c,code,hk,lapLen,MK,type:S.type,v,...extra}};o.checks=code=='ec2'?ecChecks(o.ctx):[];return o};
 R(0,0,W,H,'CONCRETE');
 l(0,-th*1.2,W,-th*1.2,'DIM');l(0,-th*1.5,0,-th*.9,'DIM');l(W,-th*1.5,W,-th*.9,'DIM');T_(W/2,-th*1.1,String(W),'m',th*.7,'DIM');
 l(-th*1.5,0,-th*1.5,H,'DIM');l(-th*1.8,0,-th*1.2,0,'DIM');l(-th*1.8,H,-th*1.2,H,'DIM');T_(-th*1.8,H/2,String(H),'e',th*.7,'DIM');
 T_(W/2,H+th*1.2,`${TE[S.type]} ${W} x ${H}`,'m',th);
 let ly=-th*3.2;const lab=s=>{T_(W/2,ly,s,'m');ly-=th*1.4;nl++};
 if(cb){
  const lk=pb(v.link)||{d:10,s:150};if(!pb(v.link))M.push(['m_link']);
  const o=c+lk.d/2;if(W-2*o<=0||H-2*o<=0){M.push(['m_cover']);return done({lk,ls:150})}
  const ls=lk.s||150;if(!lk.s)M.push(['m_sp',{n:'Stirrups'}]);
  let pos=stPos(L,ls,0,0),zone=null,nL=pos.length;const extra={lk,ls},beamT=S.type=='beam';
  const zoneCalc=(dL,dEff,hx)=>{const zr=$('#zone').value;if(zr=='none')return;let lz,sz;const mn=Math.min(W,H),b0=mn-2*c-lk.d,mx=Math.max(W,H);
   if(zr=='manual'){lz=+$('#zlen').value||0;sz=+$('#zsp').value||0}
   else if(beamT){if(zr=='ec8m'){lz=H;sz=Math.min(H/4,24*lk.d,8*dL,225)}else if(zr=='ec8h'){lz=1.5*H;sz=Math.min(H/4,24*lk.d,6*dL,175)}else{lz=2*H;sz=Math.min(dEff/4,6*dL,150)}}
   else{if(zr=='ec8m'){lz=Math.max(mx,L/6,450);sz=Math.min(b0/2,175,8*dL)}else if(zr=='ec8h'){lz=Math.max(mx,L/6,600);sz=Math.min(b0/3,125,6*dL)}else{lz=Math.max(mx,L/6,450);sz=Math.min(mn/4,6*dL,Math.min(150,Math.max(100,100+(350-hx)/3)))}}
   lz=Math.ceil(lz/10)*10;sz=Math.min(ls,Math.max(50,Math.floor(sz/5)*5));if(!(lz>0&&sz>0)){M.push(['m_zone2']);return}
   if(2*lz>=L)M.push(['m_zone']);pos=stPos(L,ls,lz,sz);nL=pos.length;zone={lz,sz,zr}};
  R(o,o,W-o,H-o,'STIRRUP');
  let tieXp=[],tieYp=[];
  const linkLab=()=>{const mk=add('link','l_link',lk.d,nL,linkLen(code,lk.d,W-2*c,H-2*c),'shape_link');lab(`${mk} STIRRUPS H${lk.d}@${zone?zone.sz+'/'+ls:ls} C/C`);
   if(tieXp.length){const m2=add('tieX','l_tiex',lk.d,tieXp.length*nL,tieLen(code,lk.d,W-2*c),'shape_tie');tieXp.forEach(y=>l(o,y,W-o,y,'STIRRUP'));lab(`${m2} CROSS-TIES X ${tieXp.length}H${lk.d}`)}
   if(tieYp.length){const m3=add('tieY','l_tiey',lk.d,tieYp.length*nL,tieLen(code,lk.d,H-2*c),'shape_tie');tieYp.forEach(x=>l(x,o,x,H-o,'STIRRUP'));lab(`${m3} CROSS-TIES Y ${tieYp.length}H${lk.d}`)}};
  const hh=d=>{const h=hookOf(code,d,'main');return hk?2*(h.leg-h.ded):0};
  const row=(b,y,nm)=>{if(!b){M.push(['m_bad',{n:t(nm)}]);return}const n=Math.max(2,b.n||2),i0=c+lk.d+b.d/2,x0=i0,x1=W-i0;
   for(let i=0;i<n;i++)C(x0+(x1-x0)*i/(n-1),y,b.d/2);return n};
  if(S.type=='column'){const b=pb(v.main);if(!b)M.push(['m_bad',{n:'Main bars'}]);else{
   const n=Math.max(4,b.n||4),i0=c+lk.d+b.d/2,x0=i0,x1=W-i0,y0=i0,y1=H-i0,ex=n-4,eh=Math.round(ex*W/(2*(W+H))),ev=Math.max(0,Math.floor((ex-2*eh)/2));
   [[x0,y0],[x1,y0],[x0,y1],[x1,y1]].forEach(p=>C(p[0],p[1],b.d/2));
   for(let i=1;i<=eh;i++){const x=x0+(x1-x0)*i/(eh+1);C(x,y0,b.d/2);C(x,y1,b.d/2)}
   for(let i=1;i<=ev;i++){const y=y0+(y1-y0)*i/(ev+1);C(x0,y,b.d/2);C(x1,y,b.d/2)}
   if((tiX&&!ev)||(tiY&&!eh))M.push(['m_tie']);
   tieXp=pick(tiX,ev).map(i=>y0+(y1-y0)*i/(ev+1));tieYp=pick(tiY,eh).map(i=>x0+(x1-x0)*i/(eh+1));
   extra.xs=Array.from({length:eh+2},(_,i)=>x0+(x1-x0)*i/(eh+1));extra.ys=Array.from({length:ev+2},(_,i)=>y0+(y1-y0)*i/(ev+1));extra.tieXp=tieXp;extra.tieYp=tieYp;
   const tot=4+2*eh+2*ev,mk=add('main','l_main',b.d,tot,L+lapLen(b.d),'shape_str');lab(`${mk} MAIN BARS ${tot}H${b.d}`);sm.push(`Main bars: ${tot}H${b.d}`);if(tot!=n)M.push(['m_dist',{a:tot,b:n}]);
   extra.main=b;extra.tot=tot;zoneCalc(b.d,0,Math.max(maxGap(extra.xs,tieYp),maxGap(extra.ys,tieXp)))}}
  else{const t=pb(v.top),b=pb(v.bot);const i0=c+lk.d,nt=row(t,H-i0-(t?t.d/2:0),'l_top'),nb=row(b,i0+(b?b.d/2:0),'l_bot');
   if(nt){const mk=add('top','l_top',t.d,nt,L+hh(t.d),hk?'shape_hook':'shape_str');lab(`${mk} TOP ${nt}H${t.d}`);sm.push(`Top bars: ${nt}H${t.d}`);extra.top=t;extra.nt=nt}
   if(nb){let k=Math.min(crk,nb),rise=H-2*(c+lk.d)-b.d;if(crk>nb)M.push(['m_crkn']);
    if(k&&(rise<=0||L<2*(.15*L+rise)+rise)){M.push(['m_crank']);k=0}
    const base=L+hh(b.d);
    if(nb-k>0){const mk=add('bot','l_bot',b.d,nb-k,base,hk?'shape_hook':'shape_str');lab(`${mk} BOTTOM ${nb-k}H${b.d}`)}
    if(k){const mk=add('crank','l_crank',b.d,k,base+2*(Math.SQRT2-1)*rise-4*bendDed(code,b.d,45,'main'),'shape_crank');lab(`${mk} CRANKED ${k}H${b.d}`)}
    sm.push(`Bottom bars: ${nb}H${b.d}`);extra.bot=b;extra.nb=nb;extra.k=k;extra.rise=rise;
    const m2=nb-2;if(tiY&&m2<1)M.push(['m_tie']);const x0=c+lk.d+b.d/2,x1=W-x0;tieYp=pick(tiY,Math.max(0,m2)).map(i=>x0+(x1-x0)*i/(nb-1))}}
  if(beamT){extra.tieYp=tieYp;if(extra.bot)zoneCalc(Math.min(extra.bot.d,extra.top?extra.top.d:99),H-c-lk.d-extra.bot.d/2,0)}
  extra.pos=pos;extra.zone=zone;linkLab();extra.nL=nL;return done(extra);
 }
 [['bx','REBAR_BX','BOTTOM X',1],['by','REBAR_BY','BOTTOM Y',0],['tx','REBAR_TX','TOP X',1],['ty','REBAR_TY','TOP Y',0]].forEach(([k,ya,nm,hz])=>{
  if(!(v[k]||'').trim())return;const b=pb(v[k]);if(!b||!b.s){M.push(['m_sp',{n:nm}]);return}
  let n=0;const lim=hz?H:W;for(let p=c;p<=lim-c+1e-6;p+=b.s){hz?l(c,p,W-c,p,ya):l(p,c,p,H-c,ya);n++}
  const h=hookOf(code,b.d,'main'),leg=T>0?T-2*c:h.leg,len=(hz?W:H)-2*c+(hk?2*(leg-h.ded):0);
  const mk=add(k,'l_'+k,b.d,n,len,hk?'shape_hook':'shape_str'),s=`${nm}: H${b.d} @${b.s} C/C (${n} bars)`;lab(`${mk} ${s}`);sm.push(s)});
 return done({});
}
/* ---- continuous beam + joints ---- */
function buildCB(){
 const W=+$('#W').value,H=+$('#H').value,c=+$('#cov').value||40,v=V.cbeam,code=$('#code').value,hk=$('#hook').checked,N=Math.max(1,Math.floor(+$('#qty').value||1));
 const bc=+$('#colB').value||400,ch=+$('#colH').value||400,ratio=+$('#ext').value||.3,mt=ecMat(),zr=$('#zone').value;
 let spans=($('#spans').value||'').split(/[\s,;xX]+/).map(Number).filter(n=>n>=500);
 const P=[],M=[],bars=[],MK={botMK:[]},ck=[],th=Math.max(W,H)/20;let nl=0;
 if(spans.length<2||spans.length>8){M.push(['m_spans']);spans=[5000,4000]}
 const ns=spans.length,xs=[];let acc=0;for(let j=0;j<=ns;j++){xs.push(acc);acc+=bc+(spans[j]||0)}const Ltot=xs[ns]+bc;
 const lk=pb(v.link)||{d:10,s:200},jl=pb(v.jlink)||{d:10,s:100},top=pb(v.top)||{n:2,d:16},tsup=pb(v.tsup),bot=pb(v.bot)||{n:3,d:16};
 if(!pb(v.link)||!pb(v.top)||!pb(v.bot))M.push(['m_cbbad']);
 const ls=lk.s||200,jsp=jl.s||100,nt=top.n||2,nb=bot.n||3,ns2=tsup?(tsup.n||2):0;
 const add=(key,desc,d,n,len,shape,dv)=>{const m=String(bars.length+1).padStart(2,'0');bars.push({m,desc,dv,d,n:n*N,len:Math.round(len),shape});if(key)MK[key]=m;return m};
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),C=(x,y,r,y2)=>P.push({t:'c',x,y,r,l:y2||'REBAR'}),T_=(x,y,s,a,h,ly)=>P.push({t:'t',x,y,h:h||th,s,a:a||'s',l:ly||'TEXT'});
 const R=(a,b,c2,d,y)=>{l(a,b,c2,b,y);l(c2,b,c2,d,y);l(c2,d,a,d,y);l(a,d,a,b,y)};
 const hk_=d=>{const h=hookOf(code,d,'main');return h.leg-h.ded};
 /* zones */
 let zone=null;const dL=Math.min(bot.d,top.d),dEff=H-c-lk.d-bot.d/2;
 if(zr!='none'){let lz,sz;if(zr=='manual'){lz=+$('#zlen').value||0;sz=+$('#zsp').value||0}else if(zr=='ec8m'){lz=H;sz=Math.min(H/4,24*lk.d,8*dL,225)}else if(zr=='ec8h'){lz=1.5*H;sz=Math.min(H/4,24*lk.d,6*dL,175)}else{lz=2*H;sz=Math.min(dEff/4,6*dL,150)}
  lz=Math.ceil(lz/10)*10;sz=Math.min(ls,Math.max(50,Math.floor(sz/5)*5));if(lz>0&&sz>0)zone={lz,sz,zr};else M.push(['m_zone2'])}
 const posBy=spans.map(L=>stPos(L,ls,zone?zone.lz:0,zone?zone.sz:0));
 /* bars */
 const topLen=Ltot-2*c+(hk?2*hk_(top.d):0);MK.top=add('top','l_ctop',top.d,nt,topLen,hk?'shape_hook':'shape_str');
 spans.forEach((L,i)=>{const ea=i==0?bc-c:Math.min(bc-c,Math.max(12*bot.d,150)),eb=i==ns-1?bc-c:Math.min(bc-c,Math.max(12*bot.d,150));
  const len=L+ea+eb+(i==0&&hk?hk_(bot.d):0)+(i==ns-1&&hk?hk_(bot.d):0);MK.botMK.push(add(null,'l_botspan',bot.d,nb,len,(i==0||i==ns-1)&&hk?'shape_hook':'shape_str',{i:i+1}))});
 const ext=L=>Math.ceil(ratio*L/50)*50;
 if(tsup)for(let j=1;j<ns;j++)MK['ts'+j]=add(null,'l_tsup',tsup.d,ns2,ext(spans[j-1])+bc+ext(spans[j]),'shape_str',{i:j});
 const nLk=posBy.reduce((a,p)=>a+p.length,0);MK.link=add('link','l_link',lk.d,nLk,linkLen(code,lk.d,W-2*c,H-2*c),'shape_link');
 const nj=Math.floor((H-2*c)/jsp)+1;MK.jlink=add('jlink','l_jlink',jl.d,nj*(ns+1),linkLen(code,jl.d,bc-2*c,ch-2*c),'shape_link');
 /* cross-sections: mid-span and support */
 const sec=(ox,nTop,nBot,tag)=>{R(ox,0,ox+W,H,'CONCRETE');const o=c+lk.d/2;R(ox+o,o,ox+W-o,H-o,'STIRRUP');
  const row=(n,d,y)=>{const i0=c+lk.d+d/2;for(let i=0;i<n;i++)C(ox+i0+(W-2*i0)*(n>1?i/(n-1):.5),y,d/2)};
  row(nTop,top.d,H-(c+lk.d+top.d/2));row(nBot,bot.d,c+lk.d+bot.d/2);T_(ox+W/2,H+th*1.2,tag,'m',th*.8);
  l(ox,-th*1.2,ox+W,-th*1.2,'DIM');l(ox,-th*1.5,ox,-th*.9,'DIM');l(ox+W,-th*1.5,ox+W,-th*.9,'DIM');T_(ox+W/2,-th*1.1,String(W),'m',th*.7,'DIM')};
 sec(0,nt,nb,'MID-SPAN');sec(W+th*4,nt+ns2,nb,'SUPPORT');
 l(-th*1.5,0,-th*1.5,H,'DIM');l(-th*1.8,0,-th*1.2,0,'DIM');l(-th*1.8,H,-th*1.2,H,'DIM');T_(-th*1.8,H/2,String(H),'e',th*.7,'DIM');
 let ly=-th*3.2;const lab=s=>{T_(W/2,ly,s,'s');ly-=th*1.4;nl++};
 lab(`${MK.top} CONT. TOP ${nt}H${top.d}`);if(tsup)lab(`${MK.ts1||'--'} SUPPORT TOP +${ns2}H${tsup.d}`);lab(`${MK.botMK[0]}.. BOTTOM ${nb}H${bot.d}/span`);lab(`${MK.link} STIRRUPS H${lk.d}@${zone?zone.sz+'/'+ls:ls}`);lab(`${MK.jlink} JOINT LINKS H${jl.d}@${jsp}`);
 /* checks */
 const a=(k,vv,ok)=>ck.push({k,v:vv,ok});
 [[top.d,'top'],[bot.d,'bot']].forEach(([d])=>{const h=hk?hookOf(code,d,'main'):{leg:0,ded:0},lb=ec2lb(mt,d),a1=(c>3*d&&hk)?.7:1,req=Math.max(a1*lb,.3*lb,10*d,100),dev=bc-c+(hk?h.leg-h.ded:0);a('ck_janch',{d,a:Math.round(dev),b:Math.round(req)},dev>=req)});
 const mx=Math.max(top.d,bot.d,tsup?tsup.d:0);a('ck_jbar',{a:mx,b:Math.round(bc/20)},mx<=bc/20);
 a('ck_jhoop',{a:jsp,b:150},jsp<=150);
 if(code=='ec2'){const A=d=>Math.PI*d*d/4,d_=H-c-lk.d-bot.d/2,mn=Math.max(.26*mt.fctm/mt.fyk*W*d_,.0013*W*d_),Asb=nb*A(bot.d);
  a('ck_asmin',{a:Math.round(Asb),b:Math.round(mn)},Asb>=mn);a('ck_linksp_beam',{a:ls,b:Math.round(.75*d_)},ls<=.75*d_);
  [[bot.d,nb],[top.d,nt+ns2]].forEach(([d,n])=>{if(n>1){const s=(W-2*(c+lk.d)-n*d)/(n-1),m=Math.max(d,20,25);a('ck_clear',{a:Math.round(s),b:m},s>=m)}})}
 return{P,M,sm:[],th,W,H,bars,L:Ltot,N,nl,vol:W*H*spans.reduce((p,q)=>p+q,0)*N/1e9,checks:ck,ctx:{type:'cbeam',W,H,c,code,hk,spans,bc,ch,xs,Ltot,top,tsup,bot,lk,jl,ls,jsp,posBy,zone,MK,ratio,ext,ns,hk_}};
}
function cbView(o,mode){
 const x=o.ctx,P=[],lb=[],{H,c,spans,bc,xs,Ltot,top,tsup,bot,lk,jl,hk,code,MK,ns,jsp,ext}=x;
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),T_=(a,b,s,al,h,ly)=>P.push({t:'t',x:a,y:b,h,s,a:al||'s',l:ly||'TEXT'});
 const R=(a,b,c2,d,y)=>{l(a,b,c2,b,y);l(c2,b,c2,d,y);l(c2,d,a,d,y);l(a,d,a,b,y)};
 const yb=c+lk.d+bot.d/2,yt=H-(c+lk.d+top.d/2),y2=yt-(top.d/2+25+(tsup?tsup.d:0)/2),hl=d=>Math.min(hookOf(code,d,'main').leg,H*.6);
 if(mode=='joint'){
  const th=H/12,S=Math.max(1.5*H,600),cv=.8*H,cc=c+jl.d+8;let ly=-cv-th*1.6;const lab=s=>{T_(0,ly,s,'s',th);ly-=th*1.4;lb.push(s)};
  R(0,-cv,bc,H+cv,'CONCRETE');R(bc,0,bc+S,H,'CONCRETE');
  [cc,bc-cc].forEach(q=>l(q,-cv,q,H+cv,'REBAR_BY'));
  for(let y=c;y<=H-c+1e-6;y+=jsp)l(c,y,bc-c,y,'STIRRUP');
  l(bc+S,yt,c,yt,'REBAR_TX');l(bc+S,yb,c,yb,'REBAR_BX');if(hk){l(c,yt,c,yt-hl(top.d),'REBAR_TX');l(c,yb,c,yb+hl(bot.d),'REBAR_BX')}
  (x.posBy[0]||[]).filter(p=>p<=S-50).forEach(p=>l(bc+p,c+lk.d/2,bc+p,H-c-lk.d/2,'STIRRUP'));
  l(0,H+cv+th*.6,bc,H+cv+th*.6,'DIM');T_(bc/2,H+cv+th*.9,String(bc),'m',th*.8,'DIM');
  l(bc+S+th,0,bc+S+th,H,'DIM');T_(bc+S+th*1.3,H/2,String(H),'s',th*.8,'DIM');
  T_(0,H+cv+th*2.4,'EXTERIOR JOINT DETAIL','s',th);
  const jc=o.checks.filter(q=>q.k=='ck_janch');lab(`${MK.top} TOP ${top.n||2}H${top.d} ${hk?'+ HOOK':''}`);lab(`${MK.botMK[0]} BOTTOM ${bot.n||3}H${bot.d} ${hk?'+ HOOK':''}`);lab(`${MK.jlink} JOINT LINKS H${jl.d}@${jsp}`);
  if(jc[0])lab(`ANCHORAGE H${jc[0].v.d}: ${jc[0].v.a} / ${jc[0].v.b} mm`);
  return{P,th,W:bc+S,H,sm:lb,nl:lb.length,xmin:-th*2,xmax:bc+S+th*8,ymin:ly-th,ymax:H+cv+th*3.4};
 }
 const th=Math.max(Ltot,H)/45,cv=H;let ly=-cv-th*4.4;const lab=s=>{T_(0,ly,s,'s',th);ly-=th*1.4;lb.push(s)};
 R(0,0,Ltot,H,'CONCRETE');xs.forEach(q=>{R(q,-cv,q+bc,H+cv,'CONCRETE');[c+jl.d+8,bc-c-jl.d-8].forEach(w=>l(q+w,-cv,q+w,H+cv,'REBAR_BY'));for(let y=c;y<=H-c+1e-6;y+=jsp)l(q+c,y,q+bc-c,y,'STIRRUP')});
 l(c,yt,Ltot-c,yt,'REBAR_TX');if(hk){l(c,yt,c,yt-hl(top.d),'REBAR_TX');l(Ltot-c,yt,Ltot-c,yt-hl(top.d),'REBAR_TX')}
 spans.forEach((L,i)=>{const xa=xs[i]+bc,xb=xs[i+1],ea=i==0?bc-c:Math.min(bc-c,Math.max(12*bot.d,150)),eb=i==ns-1?bc-c:Math.min(bc-c,Math.max(12*bot.d,150));
  l(xa-ea,yb,xb+eb,yb,'REBAR_BX');if(hk&&i==0)l(xa-ea,yb,xa-ea,yb+hl(bot.d),'REBAR_BX');if(hk&&i==ns-1)l(xb+eb,yb,xb+eb,yb+hl(bot.d),'REBAR_BX');
  (x.posBy[i]||[]).forEach(p=>l(xa+p,c+lk.d/2,xa+p,H-c-lk.d/2,'STIRRUP'));
  l(xa,-cv-th*1.2,xb,-cv-th*1.2,'DIM');l(xa,-cv-th*1.5,xa,-cv-th*.9,'DIM');l(xb,-cv-th*1.5,xb,-cv-th*.9,'DIM');T_((xa+xb)/2,-cv-th*1.1,String(L),'m',th*.8,'DIM');
  if(x.zone){const yy=H+th*.5,z=x.zone;l(xa,yy,xa+z.lz,yy,'DIM');l(xb-z.lz,yy,xb,yy,'DIM')}});
 if(tsup)for(let j=1;j<ns;j++){const a=Math.ceil(x.ratio*spans[j-1]/50)*50,b=Math.ceil(x.ratio*spans[j]/50)*50;l(xs[j]-a,y2,xs[j]+bc+b,y2,'REBAR_TY')}
 T_(Ltot/2,H+cv+th*1.4,'CONTINUOUS BEAM - ELEVATION','m',th);
 lab(`${MK.top} CONT. TOP ${top.n||2}H${top.d}`);if(tsup)lab(`${MK.ts1} SUPPORT TOP +${tsup.n||2}H${tsup.d} (${x.ratio}L each side)`);lab(`${MK.botMK[0]}.. BOTTOM ${bot.n||3}H${bot.d} per span`);lab(`${MK.link} STIRRUPS H${lk.d}@${x.zone?x.zone.sz+'/'+x.ls:x.ls}`);lab(`${MK.jlink} JOINT LINKS H${jl.d}@${jsp}`);
 return{P,th,W:Ltot,H,sm:lb,nl:lb.length,xmin:-th*2,xmax:Ltot+th*2,ymin:ly-th,ymax:H+cv+th*3};
}
/* ---- roof / corner joints ---- */
function buildJT(){
 const W=+$('#W').value,H=+$('#H').value,c=+$('#cov').value||40,v=V.joint,code=$('#code').value,kind=$('#jkind').value,N=Math.max(1,Math.floor(+$('#qty').value||1));
 const bc=+$('#colB').value||400,ch=+$('#colH').value||400,Lc=+$('#len').value||3000,mt=ecMat();
 const cm=pb(v.cmain)||{n:8,d:20},cl=pb(v.clink)||{d:10,s:100},bt=pb(v.btop)||{n:3,d:16},bb=pb(v.bbot)||{n:3,d:16},lL=pb(v.cl)||{n:2,d:16};
 const P=[],M=[],bars=[],MK={},ck=[],th=Math.max(bc,H,W)/14;let nl=0;
 if(!pb(v.cmain)||!pb(v.clink)||!pb(v.btop)||!pb(v.bbot))M.push(['m_cbbad']);
 const jsp=cl.s||100,hkOf=d=>hookOf(code,d,'main');
 const req=d=>{const lb=ec2lb(mt,d),a1=c>3*d?.7:1;return Math.max(a1*lb,.3*lb,10*d,100)};
 const add=(key,desc,d,n,len,shape)=>{const m=String(bars.length+1).padStart(2,'0');bars.push({m,desc,d,n:n*N,len:Math.round(len),shape});MK[key]=m;return m};
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),C=(x,y,r,y2)=>P.push({t:'c',x,y,r,l:y2||'REBAR'}),T_=(x,y,s,a,h,ly)=>P.push({t:'t',x,y,h:h||th,s,a:a||'s',l:ly||'TEXT'});
 const R=(a,b,c2,d,y)=>{l(a,b,c2,b,y);l(c2,b,c2,d,y);l(c2,d,a,d,y);l(a,d,a,b,y)};
 const cc=c+cl.d+cm.d/2,yt=H-(c+cl.d+bt.d/2),yb=c+cl.d+bb.d/2,yh=H-(c+cl.d+bt.d+25+cm.d/2),yh2=yh-(cm.d+25),hl=d=>Math.min(hkOf(d).leg,H*.6);
 const nj=Math.floor((H-2*c)/jsp)+1,nf=Math.max(2,Math.round(2+(cm.n-4)/4)),hj=hkOf(cm.d);
 const lab=(s,x0,y0)=>{T_(x0,y0-nl*th*1.4,s,'s');nl++};
 let box,title,x0l=0,y0l;
 if(kind=='roof_ext'||kind=='roof_int'){
  const S=Math.max(1.5*H,700),Lcd=Math.min(Lc,1500),ox=kind=='roof_int'?S:0,tot=kind=='roof_int'?2*S+bc:bc+S;
  R(0,0,tot,H,'CONCRETE');R(ox,-Lcd,ox+bc,0,'CONCRETE');
  for(let y=c;y<=H-c+1e-6;y+=jsp)l(ox+c,y,ox+bc-c,y,'STIRRUP');
  if(kind=='roof_ext'){
   const Lh=Math.ceil(req(cm.d)/10)*10,Lv=Lc+yh,Lv2=Lc+yh2;
   l(cc,-Lcd,cc,yh,'REBAR');l(cc,yh,Math.min(cc+Lh,tot-c),yh,'REBAR');
   l(bc-cc,-Lcd,bc-cc,yh2,'REBAR');l(bc-cc,yh2,bc-cc+Math.min(hj.leg,S),yh2,'REBAR');
   l(tot,yt,c,yt,'REBAR_TX');l(c,yt,c,yt-hl(bt.d),'REBAR_TX');l(tot,yb,c,yb,'REBAR_BX');l(c,yb,c,yb+hl(bb.d),'REBAR_BX');
   MK.o=add('o','l_cout',cm.d,nf,Lv+Lh-bendDed(code,cm.d,90,'main'),'shape_L');
   if(cm.n-nf>0)MK.i=add('i','l_cin',cm.d,cm.n-nf,Lv2+hj.leg-hj.ded,'shape_hook1');
   [bt,bb].forEach(b=>{const h=hkOf(b.d),dev=bc-c+h.leg-h.ded,r_=req(b.d);ck.push({k:'ck_janch',v:{d:b.d,a:Math.round(dev),b:Math.round(r_)},ok:dev>=r_})});
   title='ROOF EXTERIOR JOINT';
  }else{
   const Lv=Lc+yh;
   [ox+cc,ox+bc-cc].forEach((q,i)=>{l(q,-Lcd,q,yh,'REBAR');const e=Math.min(hj.leg,bc/2-cc);l(q,yh,q+(i?-e:e),yh,'REBAR')});
   l(0,yt,tot,yt,'REBAR_TX');l(0,yb,ox+bc-c,yb,'REBAR_BX');l(tot,yb,ox+c,yb,'REBAR_BX');
   MK.o=add('o','l_call',cm.d,cm.n,Lv+hj.leg-hj.ded,'shape_hook1');
   const mx=Math.max(bt.d,bb.d);ck.push({k:'ck_jbar',v:{a:mx,b:Math.round(bc/20)},ok:mx<=bc/20});
   title='ROOF INTERIOR JOINT';
  }
  l(ox,H+th*.6,ox+bc,H+th*.6,'DIM');T_(ox+bc/2,H+th*.9,String(bc),'m',th*.8,'DIM');
  l(tot+th,0,tot+th,H,'DIM');T_(tot+th*1.3,H/2,String(H),'s',th*.8,'DIM');
  T_(0,H+th*2.2,title,'s',th);box={xmin:-th*2,xmax:tot+th*6,ymax:H+th*3.2};y0l=-Lcd-th*1.6;
 }else{
  const S=Math.max(2*W,800),Lx=Math.ceil(req(lL.d)/10)*10;title='CORNER JOINT (PLAN, TOP LEVEL)';
  R(0,0,bc,ch,'CONCRETE');R(bc,0,bc+S,W,'CONCRETE');R(0,ch,W,ch+S,'CONCRETE');
  R(c+cl.d/2,c+cl.d/2,bc-c-cl.d/2,ch-c-cl.d/2,'STIRRUP');
  const i0=c+cl.d+cm.d/2,x0=i0,x1=bc-i0,y0=i0,y1=ch-i0,ex=Math.max(0,cm.n-4),eh=Math.round(ex*bc/(2*(bc+ch))),ev=Math.max(0,Math.floor((ex-2*eh)/2));
  [[x0,y0],[x1,y0],[x0,y1],[x1,y1]].forEach(p=>C(p[0],p[1],cm.d/2));
  for(let i=1;i<=eh;i++){const x=x0+(x1-x0)*i/(eh+1);C(x,y0,cm.d/2);C(x,y1,cm.d/2)}
  for(let i=1;i<=ev;i++){const y=y0+(y1-y0)*i/(ev+1);C(x0,y,cm.d/2);C(x1,y,cm.d/2)}
  const pos=(n,d,L)=>Array.from({length:n},(_,i)=>c+cl.d+d/2+(L-2*(c+cl.d+d/2))*(n>1?i/(n-1):.5));
  pos(bt.n||3,bt.d,W).forEach(y=>{l(bc+S,y,c,y,'REBAR_TX');C(c,y,bt.d/2,'REBAR_TX')});
  pos(bt.n||3,bt.d,W).forEach(x=>{l(x,ch+S,x,c,'REBAR_TX');C(x,c,bt.d/2,'REBAR_TX')});
  const vx=c+cl.d+cm.d+lL.d;l(vx,vx,Math.min(vx+Lx,bc+S-c),vx,'REBAR_TY');l(vx,vx,vx,Math.min(vx+Lx,ch+S-c),'REBAR_TY');
  MK.l=add('l','l_cornerL',lL.d,lL.n||2,2*Lx-bendDed(code,lL.d,90,'main'),'shape_L');
  [bt,bb].forEach(b=>{const h=hkOf(b.d),dev=bc-c+h.leg-h.ded,r_=req(b.d);ck.push({k:'ck_janch',v:{d:b.d,a:Math.round(dev),b:Math.round(r_)},ok:dev>=r_})});
  l(0,-th*.8,bc,-th*.8,'DIM');T_(bc/2,-th*.6,String(bc),'m',th*.7,'DIM');l(-th*.8,0,-th*.8,ch,'DIM');T_(-th*1.1,ch/2,String(ch),'e',th*.7,'DIM');
  T_(0,ch+S+th*1.2,title,'s',th);box={xmin:-th*4,xmax:bc+S+th,ymax:ch+S+th*3};y0l=-th*2.6;
 }
 MK.j=add('j','l_jlink',cl.d,nj,linkLen(code,cl.d,bc-2*c,ch-2*c),'shape_link');
 ck.push({k:'ck_jhoop',v:{a:jsp,b:150},ok:jsp<=150});
 const L0=[];Object.keys(MK).forEach(k=>{});
 bars.forEach(b=>lab(`${b.m} ${t(b.desc)} ${b.d?'H'+b.d:''} x${b.n/N}`,x0l,y0l));
 const ymin=y0l-nl*th*1.4-th;
 return{P,M,sm:[],th,W:bc,H,bars,L:Lc,N,nl,vol:0,checks:ck,ctx:{type:'joint',kind,W,H,c,code,MK,bc,ch,cm,cl},xmin:box.xmin,xmax:box.xmax,ymax:box.ymax,ymin};
}
/* ---- whole-floor slab plan ---- */
const SEED=/(panel|بانل|لوحة|بلاطة)\s*[-_#]?\s*\d+/i,EXCL=/void|duct|mech|lift|elev|stair|shaft|opening|منور|فتحة|مصعد|سلم|\bup\b|\bdn\b/i;
function parseFull(text){
 const L=text.split(/\r?\n/),segs=[],texts=[],lay={};let inEnt=false,e=null,pl=null;
 const add=(a,b,c,d,l)=>{segs.push([a,b,c,d,l]);const q=lay[l]||(lay[l]={n:0,len:0});q.n++;q.len+=Math.hypot(c-a,d-b)};
 const flush=()=>{if(!e)return;const t=e.t,l=e.l;
  if(t=='LINE')add(e.p[0],e.p[1],e.p[2],e.p[3],l);
  else if(t=='LWPOLYLINE'){const v=e.v;for(let i=0;i+1<v.length;i++)add(v[i][0],v[i][1],v[i+1][0],v[i+1][1],l);if((e.f&1)&&v.length>2)add(v[v.length-1][0],v[v.length-1][1],v[0][0],v[0][1],l)}
  else if(t=='POLYLINE')pl={v:[],f:e.f,l};
  else if(t=='VERTEX'&&pl)pl.v.push([e.p[0],e.p[1]]);
  else if(t=='SEQEND'&&pl){const v=pl.v;for(let i=0;i+1<v.length;i++)add(v[i][0],v[i][1],v[i+1][0],v[i+1][1],pl.l);if((pl.f&1)&&v.length>2)add(v[v.length-1][0],v[v.length-1][1],v[0][0],v[0][1],pl.l);pl=null}
  else if((t=='TEXT'||t=='MTEXT')&&e.s){const s=e.s.replace(/\\[A-Za-z][^;]*;|\\P|[{}]/g,' ').replace(/\s+/g,' ').trim();const al=e.al>0||e.va>0&&e.p[2]!==undefined;texts.push({s,x:al&&e.p[2]!==undefined?e.p[2]:e.p[0],y:al&&e.p[3]!==undefined?e.p[3]:e.p[1],l})}
  e=null};
 for(let i=0;i+1<L.length;i+=2){const c=+L[i].trim(),v=L[i+1];
  if(c==0){const s=v.trim();if(s=='ENDSEC'&&inEnt){flush();break}flush();if(inEnt)e={t:s,l:'0',p:[0,0,undefined,undefined],v:[],f:0,s:'',al:0,va:0};continue}
  if(c==2&&v.trim()=='ENTITIES'){inEnt=true;continue}
  if(!e)continue;
  if(c==8)e.l=v.trim();else if(c==1||c==3)e.s+=(c==3?v:'')+(c==1?v:'');else if(c==70)e.f=+v;else if(c==72)e.al=+v;else if(c==73)e.va=+v;
  else if(c==10){if(e.t=='LWPOLYLINE')e.v.push([+v,0]);else e.p[0]=+v}
  else if(c==20){if(e.t=='LWPOLYLINE'){if(e.v.length)e.v[e.v.length-1][1]=+v}else e.p[1]=+v}
  else if(c==11)e.p[2]=+v;else if(c==21)e.p[3]=+v;}
 flush();return{segs,texts,layers:lay};
}
function hullOf(P){P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[];for(const p of P){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}const up=[];for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}up.pop();lo.pop();return lo.concat(up)}
function minRect(H,grow){let b=null;for(let i=0;i<H.length;i++){const a=H[i],q=H[(i+1)%H.length],th=Math.atan2(q[1]-a[1],q[0]-a[0]),c=Math.cos(th),s=Math.sin(th);let u0=1e18,u1=-1e18,v0=1e18,v1=-1e18;
  for(const p of H){const uu=p[0]*c+p[1]*s,vv=-p[0]*s+p[1]*c;u0=Math.min(u0,uu);u1=Math.max(u1,uu);v0=Math.min(v0,vv);v1=Math.max(v1,vv)}
  const A=(u1-u0)*(v1-v0);if(!b||A<b.A)b={A,c,s,u0,u1,v0,v1}}
 const w=b.u1-b.u0+2*grow,h=b.v1-b.v0+2*grow,uc=(b.u0+b.u1)/2,vc=(b.v0+b.v1)/2,cx=uc*b.c-vc*b.s,cy=uc*b.s+vc*b.c;
 const eu=[b.c,b.s],ev=[-b.s,b.c];const sh=w<=h;const ex=sh?eu:ev,ey=sh?ev:eu;return{cx,cy,lx:Math.min(w,h),ly:Math.max(w,h),ex,ey}}
function rasterGrid(F,o){
 const u=o.u,segs=F.segs.filter(s=>o.layers.has(s[4]));if(!segs.length)return null;
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;for(const s of segs){x0=Math.min(x0,s[0],s[2]);y0=Math.min(y0,s[1],s[3]);x1=Math.max(x1,s[0],s[2]);y1=Math.max(y1,s[1],s[3])}
 x0*=u;y0*=u;x1*=u;y1*=u;const cell=Math.max(o.cell,Math.max(x1-x0,y1-y0)/1600),gw=Math.ceil((x1-x0)/cell)+5,gh=Math.ceil((y1-y0)/cell)+5,N=gw*gh;
 const wall=new Uint8Array(N),ix=x=>Math.floor((x*u-x0)/cell)+2,iy=y=>Math.floor((y*u-y0)/cell)+2;
 for(const s of segs){const n=Math.max(1,Math.ceil(Math.hypot(s[2]-s[0],s[3]-s[1])*u/(cell*.5)));for(let i=0;i<=n;i++){const t=i/n,x=ix(s[0]+(s[2]-s[0])*t),y=iy(s[1]+(s[3]-s[1])*t);if(x>=0&&y>=0&&x<gw&&y<gh)wall[y*gw+x]=1}}
 const dil=(w,r)=>{if(!r)return w;const a=new Uint8Array(N),b=new Uint8Array(N);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)if(w[y*gw+x])for(let k=-r;k<=r;k++){const xx=x+k;if(xx>=0&&xx<gw)a[y*gw+xx]=1}
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)if(a[y*gw+x])for(let k=-r;k<=r;k++){const yy=y+k;if(yy>=0&&yy<gh)b[yy*gw+x]=1}return b};
 return{u,x0,y0,x1,y1,cell,gw,gh,N,wall,ix,iy,dil,cache:{}};
}
/* click-to-fill: the closed region around a point (mm, absolute) */
function fillAt(G,gap,xm,ym){
 const{gw,gh,N,cell,x0,y0}=G,r0=Math.max(1,Math.ceil(gap/cell/2));
 for(const r of [r0,r0*2,r0*4]){
  const W=G.cache[r]||(G.cache[r]=G.dil(G.wall,r));let sx=Math.floor((xm-x0)/cell)+2,sy=Math.floor((ym-y0)/cell)+2;
  if(sx<1||sy<1||sx>=gw-1||sy>=gh-1)return null;let p=sy*gw+sx;
  if(W[p]){let f=-1;for(let rad=1;rad<=4&&f<0;rad++)for(let dy=-rad;dy<=rad&&f<0;dy++)for(let dx=-rad;dx<=rad;dx++){const q=(sy+dy)*gw+sx+dx;if(q>=0&&q<N&&!W[q]){f=q;break}}if(f<0)return{wall:true};p=f}
  const vis=new Uint8Array(N),Q=new Int32Array(N);let h=0,t=0,bord=false;Q[t++]=p;vis[p]=1;
  while(h<t){const q=Q[h++],x=q%gw,y=(q/gw)|0;if(x==0||y==0||x==gw-1||y==gh-1){bord=true;break}
   if(!W[q-1]&&!vis[q-1]){vis[q-1]=1;Q[t++]=q-1}if(!W[q+1]&&!vis[q+1]){vis[q+1]=1;Q[t++]=q+1}if(!W[q-gw]&&!vis[q-gw]){vis[q-gw]=1;Q[t++]=q-gw}if(!W[q+gw]&&!vis[q+gw]){vis[q+gw]=1;Q[t++]=q+gw}}
  if(bord||t>N*.5)continue;
  const mn=new Map();for(let i=0;i<t;i++){const q=Q[i],x=q%gw,y=(q/gw)|0,m=mn.get(y);if(!m)mn.set(y,[x,x]);else{if(x<m[0])m[0]=x;if(x>m[1])m[1]=x}}
  const P=[];for(const[y,m]of mn)for(const yy of [y,y+1])for(const xx of [m[0],m[1]+1])P.push([x0+(xx-2)*cell,y0+(yy-2)*cell]);
  const rc=minRect(hullOf(P),(r+.5)*cell),area=t*cell*cell;return{...rc,area,fill:Math.min(1,area/(rc.lx*rc.ly))};
 }
 return{leak:true};
}
function floorRun(F,o){
 const G=rasterGrid(F,o);if(!G)return{regions:[],failed:[],cell:o.cell};const{u,x0,y0,x1,y1,cell,gw,gh,N,wall,ix,iy,dil}=G;
 const seeds=F.texts.filter(t=>SEED.test(t.s)).map((t,i)=>({name:t.s.toUpperCase(),x:t.x,y:t.y,i}));
 const lab=new Int32Array(N),Q=new Int32Array(N),regions=[],byId=[null];let failed=seeds.slice();
 const r0=Math.max(1,Math.ceil(o.gap/cell/2));
 for(const r of [r0,r0*2,r0*4]){if(!failed.length)break;const W=dil(wall,r),still=[];
  for(const sd of failed){let sx=ix(sd.x),sy=iy(sd.y);if(sx<1||sy<1||sx>=gw-1||sy>=gh-1){still.push(sd);continue}
   let p=sy*gw+sx;
   if(W[p]){let f=-1;for(let rad=1;rad<=6&&f<0;rad++)for(let dy=-rad;dy<=rad&&f<0;dy++)for(let dx=-rad;dx<=rad;dx++){const q=(sy+dy)*gw+sx+dx;if(q>=0&&q<N&&!W[q]){f=q;break}}if(f<0){still.push(sd);continue}p=f}
   if(lab[p]){const R=byId[lab[p]];R.aliases.push(sd.name);continue}
   const id=byId.length;let h=0,t=0,bord=false;Q[t++]=p;lab[p]=id;
   while(h<t){const q=Q[h++],x=q%gw,y=(q/gw)|0;if(x==0||y==0||x==gw-1||y==gh-1)bord=true;
    if(x>0&&!W[q-1]&&!lab[q-1]){lab[q-1]=id;Q[t++]=q-1}if(x<gw-1&&!W[q+1]&&!lab[q+1]){lab[q+1]=id;Q[t++]=q+1}
    if(y>0&&!W[q-gw]&&!lab[q-gw]){lab[q-gw]=id;Q[t++]=q-gw}if(y<gh-1&&!W[q+gw]&&!lab[q+gw]){lab[q+gw]=id;Q[t++]=q+gw}}
   if(bord||t>N*.5){for(let i=0;i<t;i++)lab[Q[i]]=0;still.push(sd);continue}
   const mn=new Map();for(let i=0;i<t;i++){const q=Q[i],x=q%gw,y=(q/gw)|0,m=mn.get(y);if(!m)mn.set(y,[x,x]);else{if(x<m[0])m[0]=x;if(x>m[1])m[1]=x}}
   const P=[];for(const[y,m]of mn){for(const yy of [y,y+1])for(const xx of [m[0],m[1]+1])P.push([x0+(xx-2)*cell,y0+(yy-2)*cell])}
   const rc=minRect(hullOf(P),(r+.5)*cell),R={id,name:sd.name,aliases:[],cells:t,area:t*cell*cell,...rc,r};R.fill=Math.min(1,R.area/(R.lx*R.ly));byId.push(R);regions.push(R)}
  failed=still}
 for(const t of F.texts){if(!EXCL.test(t.s))continue;const x=ix(t.x),y=iy(t.y);if(x<0||y<0||x>=gw||y>=gh)continue;const R=byId[lab[y*gw+x]];if(R&&!R.excl)R.excl=t.s}
 regions.forEach(R=>{if(!R.excl&&EXCL.test(R.name))R.excl=R.name;if(!R.excl&&R.area<.6e6)R.excl='tiny'});
 // unique names
 const seen={};regions.sort((a,b)=>b.cy-a.cy||a.cx-b.cx).forEach(R=>{seen[R.name]=(seen[R.name]||0)+1;R.label=seen[R.name]>1?`${R.name} (${seen[R.name]})`:R.name});
 return{regions,failed:failed.map(f=>f.name),cell,x0,y0,x1,y1,u,gap:r0*cell};
}
function floorAuto(F,u){
 const names=Object.keys(F.layers).sort((a,b)=>F.layers[b].len-F.layers[a].len).slice(0,10),score=ls=>floorRun(F,{layers:new Set(ls),u,cell:100,gap:160}).regions.filter(r=>!r.excl&&r.fill>.8).length;
 let best=[],bs=0;for(const n of names){const s=score([n]);if(s>bs){bs=s;best=[n]}}
 for(let k=0;k<3&&best.length;k++){let imp=false;for(const n of names){if(best.includes(n))continue;const s=score([...best,n]);if(s>bs){bs=s;best=[...best,n];imp=true;break}}if(!imp)break}
 return best;
}
function fullFromDB(db){
 const segs=[],texts=[],lay={},add=(a,b,c,d,l)=>{segs.push([a,b,c,d,l]);const q=lay[l]||(lay[l]={n:0,len:0});q.n++;q.len+=Math.hypot(c-a,d-b)};
 for(const e of db.entities||[]){const l=e.layer||'0';
  if(e.type=='LINE'&&e.startPoint&&e.endPoint)add(e.startPoint.x,e.startPoint.y,e.endPoint.x,e.endPoint.y,l);
  else if(e.type=='LWPOLYLINE'||e.type=='POLYLINE'){const v=e.vertices||[];for(let i=0;i+1<v.length;i++)add(v[i].x,v[i].y,v[i+1].x,v[i+1].y,l);if(((e.flag||0)&1||e.closed)&&v.length>2)add(v[v.length-1].x,v[v.length-1].y,v[0].x,v[0].y,l)}
  else if((e.type=='TEXT'||e.type=='MTEXT')&&e.text){const p=e.startPoint||e.insertionPoint||e.position||{x:0,y:0};texts.push({s:String(e.text).replace(/\\[A-Za-z][^;]*;|\\P|[{}]/g,' ').trim(),x:p.x,y:p.y,l})}}
 return{segs,texts,layers:lay};
}
/* ---- interactive plan editor: items ---- */
const KINDS={slab:'S',void:'V',beam:'B',column:'C'};
const DEF={beam:{b:300,h:600,top:'3H16',bot:'3H16',link:'H10@200 C/C'},column:{w:400,d:400,rot:0,main:'8H16',link:'H10@150 C/C',lc:3000}};
function planOrg(F,u){let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;const g=(x,y)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)};for(const s of F.segs){g(s[0],s[1]);g(s[2],s[3])}if(x0>x1)for(const t of F.texts)g(t.x,t.y);if(x0>x1){x0=y0=0;x1=y1=1000/u}return{x0:x0*u,y0:y0*u,x1:x1*u,y1:y1*u}}
const nid=()=>S.fl.nid=(S.fl.nid||0)+1;
function itemName(kind){const n=S.fl.items.filter(i=>i.kind==kind).length+1;return {slab:'S',void:'V',beam:'B',column:'C'}[kind]+n}
function newItem(kind,g){const it={id:nid(),kind,auto:false,name:itemName(kind),...(DEF[kind]||{}),...g};return it}
function pushUndo(){const fl=S.fl;(fl.undo=fl.undo||[]).push(JSON.stringify(fl.items));if(fl.undo.length>40)fl.undo.shift()}
function itemArea(it){return it.kind=='beam'?Math.hypot(it.p2[0]-it.p1[0],it.p2[1]-it.p1[1])*it.b:it.kind=='column'?it.w*it.d:it.lx*it.ly}
function itemCorners(it){ // absolute mm
 if(it.kind=='beam'){const dx=it.p2[0]-it.p1[0],dy=it.p2[1]-it.p1[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*it.b/2,ny=dx/L*it.b/2;return[[it.p1[0]+nx,it.p1[1]+ny],[it.p2[0]+nx,it.p2[1]+ny],[it.p2[0]-nx,it.p2[1]-ny],[it.p1[0]-nx,it.p1[1]-ny]]}
 if(it.kind=='column'){const a=(it.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return[[-1,-1],[1,-1],[1,1],[-1,1]].map(q=>{const x=q[0]*it.w/2,y=q[1]*it.d/2;return[it.cx+x*c-y*s,it.cy+x*s+y*c]})}
 let lx=it.lx,ly=it.ly,ex=it.ex,ey=it.ey;if(lx>ly){[lx,ly]=[ly,lx];[ex,ey]=[ey,ex]}
 return[[-1,-1],[1,-1],[1,1],[-1,1]].map(q=>[it.cx+ex[0]*q[0]*lx/2+ey[0]*q[1]*ly/2,it.cy+ex[1]*q[0]*lx/2+ey[1]*q[1]*ly/2])}
function itemHit(it,x,y){
 if(it.kind=='beam'){const dx=it.p2[0]-it.p1[0],dy=it.p2[1]-it.p1[1],L2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-it.p1[0])*dx+(y-it.p1[1])*dy)/L2));return Math.hypot(x-it.p1[0]-dx*t,y-it.p1[1]-dy*t)<=Math.max(it.b/2,120)}
 const c=itemCorners(it);let ins=false;for(let i=0,j=3;i<4;j=i++){if((c[i][1]>y)!=(c[j][1]>y)&&x<(c[j][0]-c[i][0])*(y-c[i][1])/(c[j][1]-c[i][1])+c[i][0])ins=!ins}return ins}
function hitTest(x,y){let best=null;for(const it of S.fl.items)if(itemHit(it,x,y)&&(!best||itemArea(it)<=itemArea(best)))best=it;return best}
function regionToItem(r,label,excl,auto){return{id:nid(),kind:excl?'void':'slab',auto:!!auto,name:label,cx:r.cx,cy:r.cy,lx:r.lx,ly:r.ly,ex:r.ex,ey:r.ey,fill:r.fill,excl:excl||'',s:'',l:''}}
function buildFL(){
 const fl=S.fl,empty=m=>({P:[],M:[[m]],sm:[],th:100,W:1000,H:1000,bars:[],N:1,nl:0,vol:0,checks:[],ctx:{type:'floor',rows:[],area:0,nin:0,nex:0}});
 if(!fl)return empty('m_nofloor');
 const O=fl.org,c=+$('#cov').value||25,cb=Math.max(c,40),T=+$('#thk').value||200,bear=+$('#bear').value||150,all=$('#allb').checked,v=V.floor,code=$('#code').value,mt=ecMat();
 const X=x=>x-O.x0,Y=y=>y-O.y0,P=[],M=[],bars=[],ck=[],rows=[],ext=Math.max(O.x1-O.x0,O.y1-O.y0),pad=n=>String(n).padStart(2,'0');
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),Tx=(x,y,s,h)=>P.push({t:'t',x,y,h,s,a:'m',l:'TEXT'}),hf=d=>{const h=hookOf(code,d,'main');return h.leg-h.ded};
 const poly=(pts,layer)=>{const q=pts.map(p=>[X(p[0]),Y(p[1])]);P.push({t:'p',pts:q,l:layer});for(let i=0;i<4;i++)l(q[i][0],q[i][1],q[(i+1)%4][0],q[(i+1)%4][1],'PANEL')};
 const amin=(b,d)=>Math.max(.26*mt.fctm/mt.fyk*b*d,.0013*b*d);
 let area=0,nin=0,nex=0,nirr=0,ks=0,kb=0,kc=0;
 for(const it of fl.items){
  const crn=itemCorners(it),ctr=it.kind=='beam'?[(it.p1[0]+it.p2[0])/2,(it.p1[1]+it.p2[1])/2]:[it.cx,it.cy],cx=X(ctr[0]),cy=Y(ctr[1]);
  if(it.kind=='void'){poly(crn,'PANEL_X');const th=Math.max(90,Math.min(450,Math.min(it.lx,it.ly)/13));Tx(cx,cy,it.name,th);Tx(cx,cy-th*1.4,it.excl&&it.excl!='tiny'?it.excl:'VOID',th*.7);nex++;continue}
  if(it.kind=='slab'){
   let lx=+it.lx,ly=+it.ly,ex=it.ex,ey=it.ey;if(lx>ly){[lx,ly]=[ly,lx];[ex,ey]=[ey,ex]}
   const ow=ly/lx>=2,ty=ow?'ow':'tw';poly(crn,ow?'PANEL_OW':'PANEL_TW');
   const th=Math.max(90,Math.min(450,Math.min(lx,ly)/13));ks++;nin++;
   if(it.auto&&it.fill<.85){nirr++;ck.push({k:'ck_firr',v:{p:it.name,f:Math.round(it.fill*100)},ok:false})}
   const sB=pb(it.s||v[ty+'s']),lB=pb(it.l||v[ty+'l']),tB=pb(v.tt),mk=sfx=>`P${pad(ks)}-${sfx}`;let pk=0;
   const run=(b,dir,key,layer,sfx,top)=>{if(!b||!b.s){if(!top)M.push(['m_sp',{n:it.name+' '+sfx}]);return}
    const across=dir?lx:ly,along=dir?ly:lx,n=Math.floor((across-2*c)/b.s)+1,len=along+(top?-2*c:2*bear),a=dir?ey:ex,bb=dir?ex:ey,cnt=all?n:Math.min(n,2);
    for(let i=0;i<cnt;i++){const o2=-across/2+c+i*b.s;l(cx+bb[0]*o2-a[0]*len/2,cy+bb[1]*o2-a[1]*len/2,cx+bb[0]*o2+a[0]*len/2,cy+bb[1]*o2+a[1]*len/2,layer)}
    bars.push({m:mk(sfx),desc:key,dv:{p:it.name},d:b.d,n,len:Math.round(len),shape:'shape_str'});
    const A_=Math.PI*b.d*b.d/4*1000/b.s,mn=amin(1000,T-c-b.d/2);
    if(b.s>Math.min(3.5*T,450))ck.push({k:'ck_fsp',v:{p:it.name+' '+sfx,a:b.s,b:Math.round(Math.min(3.5*T,450))},ok:false});
    if(!top&&A_<mn)ck.push({k:'ck_fas',v:{p:it.name+' '+sfx,a:Math.round(A_),b:Math.round(mn)},ok:false});pk++;return b};
   run(sB,0,'l_fs','REBAR_BX','S');run(lB,1,'l_fl','REBAR_BY','L');
   if(tB&&tB.s){run(tB,0,'l_fts','REBAR_TX','TS',1);run(tB,1,'l_ftl','REBAR_TY','TL',1)}
   Tx(cx,cy+th*1.2,it.name,th);Tx(cx,cy,`${Math.round(lx)} x ${Math.round(ly)}`,th*.7);
   Tx(cx,cy-th*1.1,`S: ${sB?'H'+sB.d+(sB.s?'@'+sB.s:''):'-'}`,th*.75);Tx(cx,cy-th*2,`L: ${lB?'H'+lB.d+(lB.s?'@'+lB.s:''):'-'}`,th*.75);
   area+=lx*ly/1e6;rows.push({p:it.name,sz:Math.round(lx)+'×'+Math.round(ly),a:lx*ly/1e6,ty});continue}
  if(it.kind=='beam'){
   kb++;nin++;const dx=it.p2[0]-it.p1[0],dy=it.p2[1]-it.p1[1],L=Math.hypot(dx,dy);if(L<200)continue;const ux=dx/L,uy=dy/L,nx=-uy,ny=ux,b=+it.b,h=+it.h;
   poly(crn,'PANEL_BM');const p1=[X(it.p1[0]),Y(it.p1[1])],th=Math.max(80,Math.min(260,b/1.2));
   const tp=pb(it.top)||{n:2,d:16},bt=pb(it.bot)||{n:3,d:16},lk=pb(it.link)||{d:10,s:200},ls=lk.s||200,pos=stPos(L,ls,0,0);
   l(p1[0]+nx*b*.2,p1[1]+ny*b*.2,p1[0]+nx*b*.2+ux*L,p1[1]+ny*b*.2+uy*L,'REBAR_BX');l(p1[0]-nx*b*.2,p1[1]-ny*b*.2,p1[0]-nx*b*.2+ux*L,p1[1]-ny*b*.2+uy*L,'REBAR_TX');
   if(all)pos.forEach(q=>{const bx=p1[0]+ux*q,by=p1[1]+uy*q,w=b/2-cb;l(bx+nx*w,by+ny*w,bx-nx*w,by-ny*w,'STIRRUP')});
   Tx(cx,cy+th*.9,it.name,th);Tx(cx,cy-th*.1,`${b} x ${h}  L=${Math.round(L)}`,th*.7);Tx(cx,cy-th*1.1,`T:${tp.n||2}H${tp.d} B:${bt.n||3}H${bt.d} S:H${lk.d}@${ls}`,th*.65);
   const m=k=>`B${pad(kb)}-${k}`,dv={p:it.name};
   bars.push({m:m('T'),desc:'l_btop',dv,d:tp.d,n:tp.n||2,len:Math.round(L+2*hf(tp.d)),shape:'shape_hook'},{m:m('B'),desc:'l_bbot',dv,d:bt.d,n:bt.n||3,len:Math.round(L+2*hf(bt.d)),shape:'shape_hook'},
    {m:m('L'),desc:'l_blink',dv,d:lk.d,n:pos.length,len:Math.round(linkLen(code,lk.d,b-2*cb,h-2*cb)),shape:'shape_link'});
   rows.push({p:it.name,sz:`${b}×${h} L=${Math.round(L)}`,a:null,ty:'beam'});continue}
  if(it.kind=='column'){
   kc++;nin++;poly(crn,'PANEL_CL');const q=crn.map(p=>[X(p[0]),Y(p[1])]);l(q[0][0],q[0][1],q[2][0],q[2][1],'PANEL');l(q[1][0],q[1][1],q[3][0],q[3][1],'PANEL');
   const mn=pb(it.main)||{n:8,d:16},lk=pb(it.link)||{d:10,s:150},ls=lk.s||150,Lc=+it.lc||3000,w=+it.w,d=+it.d,th=Math.max(70,Math.min(260,Math.min(w,d)/4)),n=Math.max(4,mn.n||4);
   Tx(cx,cy-th*.4,it.name,th);Tx(cx,cy-th*1.5,`${n}H${mn.d} / H${lk.d}@${ls}`,th*.6);
   const m=k=>`C${pad(kc)}-${k}`,dv={p:it.name},lapL=code=='ec2'?ec2lap(mt,mn.d):40*mn.d;
   bars.push({m:m('M'),desc:'l_cmainx',dv,d:mn.d,n,len:Math.round(Lc+lapL),shape:'shape_str'},{m:m('L'),desc:'l_clinkx',dv,d:lk.d,n:Math.floor((Lc-100)/ls)+1,len:Math.round(linkLen(code,lk.d,w-2*cb,d-2*cb)),shape:'shape_link'});
   rows.push({p:it.name,sz:`${w}×${d}`,a:null,ty:'column'})}
 }
 ck.unshift({k:'ck_fsum',v:{n:nin,m:nex,k:nirr,l:0},ok:!nirr});
 const W=O.x1-O.x0,H=O.y1-O.y0;
 return{P,M,sm:[],th:100,W,H,bars,L:0,N:1,nl:0,vol:0,checks:ck,sw:ext/1500,xmin:-ext*.02,xmax:W+ext*.02,ymin:-ext*.02,ymax:H+ext*.02,ctx:{type:'floor',area,rows,nin,nex,nirr}};
}
function svgBody(P,Y,sw,ns){let s='';const vef=ns?' vector-effect="non-scaling-stroke"':'';
 for(const e of P){const st=STY[e.l]||STY.TEXT;
  if(e.t=='l')s+=`<line x1="${e.x1}" y1="${Y(e.y1)}" x2="${e.x2}" y2="${Y(e.y2)}" stroke="${st[0]}" stroke-width="${ns?st[1]:sw*st[1]}"${vef}${st[2]?` stroke-dasharray="${ns?st[2]:st[2].split(' ').map(n=>n*sw).join(' ')}"`:''}/>`;
  else if(e.t=='p')s+=`<polygon points="${e.pts.map(q=>q[0]+','+Y(q[1])).join(' ')}" fill="${st[0]}" fill-opacity=".16"/>`;
  else if(e.t=='c')s+=`<circle cx="${e.x}" cy="${Y(e.y)}" r="${e.r}" fill="${st[0]}"/>`;
  else s+=`<text x="${e.x}" y="${Y(e.y)}" font-size="${e.h}" fill="${st[0]}" text-anchor="${{s:'start',m:'middle',e:'end'}[e.a]}">${esc(e.s)}</text>`}
 return s}
function bgPath(){
 const fl=S.fl,O=fl.org,u=fl.u,H=O.y1-O.y0,minL=Math.max(O.x1-O.x0,H)/1200;
 let lay=fl.layers;if(!lay.size)lay=new Set(Object.keys(fl.F.layers).sort((a,b)=>fl.F.layers[b].len-fl.F.layers[a].len).slice(0,3));
 const key=[...lay].join('|');if(fl.bgKey==key)return fl.bgd;
 let d='',n=0;for(const s of fl.F.segs){if(!lay.has(s[4]))continue;const x1=s[0]*u-O.x0,y1=H-(s[1]*u-O.y0),x2=s[2]*u-O.x0,y2=H-(s[3]*u-O.y0);if(Math.abs(x2-x1)+Math.abs(y2-y1)<minL)continue;d+=`M${Math.round(x1)} ${Math.round(y1)}L${Math.round(x2)} ${Math.round(y2)}`;if(++n>30000)break}
 fl.bgKey=key;fl.bgd=d;return d}
function planFit(){const fl=S.fl,cv=$('#cv'),O=fl.org,W=O.x1-O.x0,H=O.y1-O.y0,m=Math.max(W,H)*.03,cw=cv.clientWidth||700,ch=cv.clientHeight||440,sc=Math.max((W+2*m)/cw,(H+2*m)/ch);fl.vb=[W/2-cw*sc/2,H/2-ch*sc/2,cw*sc,ch*sc]}
function planSVG(o){
 const fl=S.fl,O=fl.org,W=o.W,H=o.H;if(!fl.vb)planFit();
 const Y=y=>H-y,th0=Math.max(W,H)/260;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" id="planSvg" viewBox="${fl.vb.join(' ')}" font-family="Cairo,Arial,sans-serif" style="touch-action:none;user-select:none">`;
 s+=`<path d="${bgPath()}" fill="none" stroke="#8c8c99" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
 fl.F.texts.slice(0,600).forEach(t=>{s+=`<text x="${t.x*fl.u-O.x0}" y="${Y(t.y*fl.u-O.y0)}" font-size="${th0}" fill="#b7b7c2" text-anchor="middle">${esc(t.s)}</text>`});
 s+=svgBody(o.P.filter(okP),Y,1,true);
 const sel=fl.items.find(i=>i.id==fl.sel);
 if(sel){const q=itemCorners(sel).map(p=>`${p[0]-O.x0},${Y(p[1]-O.y0)}`).join(' ');s+=`<polygon points="${q}" fill="none" stroke="#ff9800" stroke-width="3" vector-effect="non-scaling-stroke"/>`}
 (fl.tmp||[]).forEach(p=>{s+=`<circle cx="${p[0]-O.x0}" cy="${Y(p[1]-O.y0)}" r="${th0*.9}" fill="#00c2d1" stroke="#0b0b0f" stroke-width="1" vector-effect="non-scaling-stroke"/>`});
 return s+'</svg>';
}
function longView(o){
 const x=o.ctx,P=[],lb=[],{c,L,T,hk,type,MK}=x,col=type=='column',beam=type=='beam',cb=col||beam;
 const Lx=cb?L:x.W,D=beam?x.H:col?x.W:(T||Math.round(Math.min(x.W,x.H)/6)),th=Math.max(Lx,D)/26;
 const l=(x1,y1,x2,y2,y)=>P.push({t:'l',x1,y1,x2,y2,l:y}),C=(a,b,r,y)=>P.push({t:'c',x:a,y:b,r,l:y}),Tx=(a,b,s,al,h,ly)=>P.push({t:'t',x:a,y:b,h:h||th,s,a:al||'s',l:ly||'TEXT'});
 const R=(a,b,c2,d,y)=>{l(a,b,c2,b,y);l(c2,b,c2,d,y);l(c2,d,a,d,y);l(a,d,a,b,y)};
 R(0,0,Lx,D,'CONCRETE');
 l(0,-th*1.2,Lx,-th*1.2,'DIM');l(0,-th*1.5,0,-th*.9,'DIM');l(Lx,-th*1.5,Lx,-th*.9,'DIM');Tx(Lx/2,-th*1.1,String(Lx),'m',th*.7,'DIM');
 l(-th*1.5,0,-th*1.5,D,'DIM');l(-th*1.8,0,-th*1.2,0,'DIM');l(-th*1.8,D,-th*1.2,D,'DIM');Tx(-th*1.8,D/2,String(D),'e',th*.7,'DIM');
 Tx(Lx/2,D+th*(x.zone?2:1.2),`${TE[type]} - LONGITUDINAL SECTION`,'m',th);
 let ly=-th*3.2;const lab=s=>{Tx(Lx/2,ly,s,'m');ly-=th*1.4;lb.push(s)};
 const hl=d=>hk?Math.min(D/3,12*d):0;
 if(cb){
  const lk=x.lk||{d:10},ls=x.ls||150,ys=(d,s)=>s?c+lk.d+d/2:D-(c+lk.d+d/2);
  (x.pos||[]).forEach(xx=>l(xx,c+lk.d/2,xx,D-c-lk.d/2,'STIRRUP'));
  if(x.zone){const z=x.zone,yy=D+th*.5;l(0,yy,z.lz,yy,'DIM');l(Lx-z.lz,yy,Lx,yy,'DIM');Tx(z.lz/2,yy+th*.3,`${z.lz}`,'m',th*.6,'DIM');Tx(Lx-z.lz/2,yy+th*.3,`${z.lz}`,'m',th*.6,'DIM')}
  if(col&&x.main){const d=x.main.d,y1=ys(d,1),y2=ys(d,0);l(0,y1,Lx,y1,'REBAR');l(0,y2,Lx,y2,'REBAR');l(0,-th*.4,Math.min(Lx,x.lapLen(d)),-th*.4,'DIM');Tx(Math.min(Lx,x.lapLen(d))+th*.3,-th*.7,`LAP ${Math.round(x.lapLen(d))}`,'s',th*.6,'DIM');lab(`${MK.main} MAIN BARS ${x.tot}H${d}`)}
  if(beam){
   if(x.top){const d=x.top.d,y=ys(d,0);l(c,y,Lx-c,y,'REBAR');if(hk){const h=hl(d);l(c,y,c,y-Math.abs(h),'REBAR');l(Lx-c,y,Lx-c,y-Math.abs(h),'REBAR')}lab(`${MK.top} TOP ${x.nt}H${d}`)}
   if(x.bot){const d=x.bot.d,y=ys(d,1),k=x.k||0;
    if(x.nb-k>0){l(c,y,Lx-c,y,'REBAR_BX');if(hk){const h=Math.abs(hl(d));l(c,y,c,y+h,'REBAR_BX');l(Lx-c,y,Lx-c,y+h,'REBAR_BX')}lab(`${MK.bot} BOTTOM ${x.nb-k}H${d}`)}
    if(k){const yt=ys(d,0),a=.15*Lx,r=x.rise,pts=[[c,yt],[a,yt],[a+r,y],[Lx-a-r,y],[Lx-a,yt],[Lx-c,yt]];
     for(let i=0;i<5;i++)l(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],'REBAR_TX');lab(`${MK.crank} CRANKED ${k}H${d} @45deg`)}}
  }
  lab(`${MK.link} STIRRUPS H${lk.d}@${x.zone?x.zone.sz+'/'+ls:ls} C/C`);
 }else{
  const v=x.v;
  [['bx','REBAR_BX',1,1],['by','REBAR_BY',1,0],['tx','REBAR_TX',0,1],['ty','REBAR_TY',0,0]].forEach(([k,ya,bot,line])=>{
   const b=pb(v[k]);if(!(v[k]||'').trim()||!b||!b.s)return;const y=bot?c+b.d/2:D-c-b.d/2,m=MK[k];
   if(line){l(c,y,Lx-c,y,ya);if(hk){const h=Math.max(0,D-2*c)*(bot?1:-1);l(c,y,c,y+h,ya);l(Lx-c,y,Lx-c,y+h,ya)}}
   else for(let p=c;p<=Lx-c+1e-6;p+=b.s)C(p,y,b.d/2,ya);
   lab(`${m} ${k[0]=='b'?'BOTTOM':'TOP'} ${k[1].toUpperCase()}: H${b.d}@${b.s} C/C`)});
 }
 return{P,th,W:Lx,H:D,sm:lb,nl:lb.length};
}

function toSVG(o0){
 const o={...o0,P:o0.P.filter(okP)};
 const{P,th,W,H}=o,x0=o.xmin!=null?o.xmin:-th*5,x1=o.xmax!=null?o.xmax:W+th*3,yt=o.ymax!=null?o.ymax:H+th*3,yb=o.ymin!=null?o.ymin:th*-3.2-th*1.4*((o.nl||o.sm.length)+1)-th*.6,sw=o.sw||Math.max(W,H)/200,Y=y=>yt-y;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} 0 ${x1-x0} ${yt-yb}" role="img" aria-label="رسم التسليح" font-family="Cairo,Arial,sans-serif">`;
 s+=svgBody(P,Y,sw,false);
 return s+'</svg>';
}
const okP=e=>Object.values(e).every(v=>typeof v!='number'||isFinite(v))&&(e.t!='p'||e.pts.every(q=>isFinite(q[0])&&isFinite(q[1])));
function toDXF(o0){
 const o={...o0,P:o0.P.filter(okP)};const k=1/S.u,g=[],a=(c,v)=>g.push(c,v),X=x=>S.ox+x*k,Yy=y=>S.oy+y*k,n4=v=>(+v).toFixed(4);
 const names=[...new Set(['0',...Object.keys(COL),...o.P.map(e=>e.l).filter(Boolean).filter(l=>!(l in COL)&&!l.startsWith('PANEL_'))])];let hs=0x100;const H=()=>(hs++).toString(16).toUpperCase();
 // extents of the drawing (output coordinates)
 let x0=1e30,y0=1e30,x1=-1e30,y1=-1e30;const grow=(x,y)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)};
 for(const e of o.P){if(e.t=='l'){grow(X(e.x1),Yy(e.y1));grow(X(e.x2),Yy(e.y2))}else if(e.t=='c'){grow(X(e.x)-e.r*k,Yy(e.y)-e.r*k);grow(X(e.x)+e.r*k,Yy(e.y)+e.r*k)}else if(e.t=='t')grow(X(e.x),Yy(e.y))}
 if(x0>x1){x0=y0=0;x1=y1=100}
 const w=Math.max(x1-x0,1e-6),h=Math.max(y1-y0,1e-6),cx=(x0+x1)/2,cy=(y0+y1)/2,vh=Math.max(h,w/1.34)*1.15;
 a(0,'SECTION');a(2,'HEADER');
 a(9,'$ACADVER');a(1,'AC1009');a(9,'$DWGCODEPAGE');a(3,'ANSI_1252');a(9,'$INSBASE');a(10,0);a(20,0);a(30,0);
 a(9,'$EXTMIN');a(10,n4(x0));a(20,n4(y0));a(30,0);a(9,'$EXTMAX');a(10,n4(x1));a(20,n4(y1));a(30,0);
 a(9,'$LIMMIN');a(10,n4(x0));a(20,n4(y0));a(9,'$LIMMAX');a(10,n4(x1));a(20,n4(y1));
 a(9,'$ORTHOMODE');a(70,0);a(9,'$REGENMODE');a(70,1);a(9,'$FILLMODE');a(70,1);a(9,'$QTEXTMODE');a(70,0);a(9,'$MIRRTEXT');a(70,0);
 a(9,'$LTSCALE');a(40,1);a(9,'$ATTMODE');a(70,1);a(9,'$TEXTSIZE');a(40,n4(Math.max(o.th*k,0.1)));a(9,'$TRACEWID');a(40,1);
 a(9,'$TEXTSTYLE');a(7,'Standard');a(9,'$CLAYER');a(8,'0');a(9,'$CELTYPE');a(6,'ByLayer');a(9,'$CECOLOR');a(62,256);
 a(9,'$HANDLING');a(70,1);a(9,'$HANDSEED');a(5,'FFFFF');a(9,'$LUNITS');a(70,2);a(9,'$LUPREC');a(70,4);a(9,'$AUNITS');a(70,0);a(9,'$AUPREC');a(70,2);
 a(9,'$TILEMODE');a(70,1);a(9,'$MAXACTVP');a(70,64);a(0,'ENDSEC');
 a(0,'SECTION');a(2,'TABLES');
 a(0,'TABLE');a(2,'VPORT');a(70,1);a(0,'VPORT');a(5,H());a(2,'*Active');a(70,0);a(10,0);a(20,0);a(11,1);a(21,1);a(12,n4(cx));a(22,n4(cy));a(13,0);a(23,0);a(14,.5);a(24,.5);a(15,.5);a(25,.5);a(16,0);a(26,0);a(36,1);a(17,0);a(27,0);a(37,0);a(40,n4(vh));a(41,1.34);a(42,50);a(43,0);a(44,0);a(50,0);a(51,0);a(71,0);a(72,1000);a(73,1);a(74,3);a(75,0);a(76,0);a(77,0);a(78,0);a(0,'ENDTAB');
 a(0,'TABLE');a(2,'LTYPE');a(70,3);for(const n of ['ByBlock','ByLayer','Continuous']){a(0,'LTYPE');a(5,H());a(2,n);a(70,0);a(3,'');a(72,65);a(73,0);a(40,0)}a(0,'ENDTAB');
 a(0,'TABLE');a(2,'LAYER');a(70,names.length);for(const n of names){a(0,'LAYER');a(5,H());a(2,n);a(70,0);a(62,n=='0'?7:(COL[n]||7));a(6,'Continuous')}a(0,'ENDTAB');
 a(0,'TABLE');a(2,'STYLE');a(70,1);a(0,'STYLE');a(5,H());a(2,'Standard');a(70,0);a(40,0);a(41,1);a(50,0);a(71,0);a(42,2.5);a(3,'txt');a(4,'');a(0,'ENDTAB');
 a(0,'TABLE');a(2,'VIEW');a(70,0);a(0,'ENDTAB');a(0,'TABLE');a(2,'UCS');a(70,0);a(0,'ENDTAB');
 a(0,'TABLE');a(2,'APPID');a(70,1);a(0,'APPID');a(5,H());a(2,'ACAD');a(70,0);a(0,'ENDTAB');
 a(0,'TABLE');a(2,'DIMSTYLE');a(70,1);a(0,'DIMSTYLE');a(105,H());a(2,'Standard');a(70,0);a(3,'');a(4,'');a(5,'');a(6,'');a(7,'');a(40,1);a(41,2.5);a(42,.625);a(43,3.75);a(44,1.25);a(45,0);a(46,0);a(47,0);a(48,0);a(140,2.5);a(141,2.5);a(142,0);a(143,.03937007874);a(144,1);a(145,0);a(146,1);a(147,.625);a(71,0);a(72,0);a(73,0);a(74,0);a(75,0);a(76,0);a(77,1);a(78,8);a(170,0);a(171,3);a(172,1);a(173,0);a(174,0);a(175,0);a(176,0);a(177,0);a(178,0);a(0,'ENDTAB');
 a(0,'ENDSEC');
 a(0,'SECTION');a(2,'BLOCKS');
 for(const n of ['$Model_Space','$Paper_Space']){a(0,'BLOCK');a(5,H());a(8,'0');a(2,n);a(70,0);a(10,0);a(20,0);a(30,0);a(3,n);a(1,'');a(0,'ENDBLK');a(5,H());a(8,'0')}
 a(0,'ENDSEC');
 a(0,'SECTION');a(2,'ENTITIES');
 for(const e of o.P){
  if(e.t=='p')continue;
  if(e.t=='l'){a(0,'LINE');a(5,H());a(8,e.l);a(10,n4(X(e.x1)));a(20,n4(Yy(e.y1)));a(30,0);a(11,n4(X(e.x2)));a(21,n4(Yy(e.y2)));a(31,0)}
  else if(e.t=='c'){a(0,'CIRCLE');a(5,H());a(8,e.l);a(10,n4(X(e.x)));a(20,n4(Yy(e.y)));a(30,0);a(40,n4(e.r*k))}
  else{a(0,'TEXT');a(5,H());a(8,e.l);a(10,n4(X(e.x)));a(20,n4(Yy(e.y)));a(30,0);a(40,n4(e.h*k));a(1,String(e.s).replace(/[^\x20-\x7E]/g,'?'));
   const al={s:0,m:1,e:2}[e.a];if(al){a(72,al);a(11,n4(X(e.x)));a(21,n4(Yy(e.y)));a(31,0);a(73,2)}}}
 a(0,'ENDSEC');a(0,'EOF');
 const out=[];for(let i=0;i<g.length;i+=2)out.push(String(g[i]).padStart(3),String(g[i+1]));return out.join('\r\n')+'\r\n';
}
function fromDB(db){
 const polys=[],txt=[],pts=[],layers=new Set(),E=db.entities||[];
 for(const e of E){layers.add(e.layer||'0');
  if(e.type=='LWPOLYLINE'||e.type=='POLYLINE'){const p=(e.vertices||[]).map(v=>[v.x,v.y]);polys.push({p,closed:!!((e.flag||0)&1)||!!e.closed});pts.push(...p)}
  else if(e.type=='LINE'&&e.startPoint&&e.endPoint)pts.push([e.startPoint.x,e.startPoint.y],[e.endPoint.x,e.endPoint.y]);
  else if(e.type=='CIRCLE'&&e.center){pts.push([e.center.x-e.radius,e.center.y-e.radius],[e.center.x+e.radius,e.center.y+e.radius])}
  else if((e.type=='TEXT'||e.type=='MTEXT')&&e.text)txt.push(String(e.text))}
 return finish(polys,txt,layers,pts,E.length);
}
let LD=null;
async function parseDWG(buf){
 if(!LD){const m=await import('./vendor/libredwg/loader.js');LD={lib:await m.LibreDwg.create('./vendor/libredwg/wasm/'),T:m.Dwg_File_Type}}
 const dwg=LD.lib.dwg_read_data(buf,LD.T.DWG),db=LD.lib.convert(dwg);
 try{LD.lib.dwg_free(dwg)}catch(e){}
 const r=fromDB(db);try{r.F=fullFromDB(db)}catch(e){}return r;
}
/* ---- BBS ---- */
const wt=(d,mm)=>d*d/162.2*mm/1000;
function bbsData(o){
 const rows=o.bars.map(b=>({...b,tl:b.n*b.len/1000,w:b.n*wt(b.d,b.len)}));
 const by={};rows.forEach(r=>{const x=by[r.d]||(by[r.d]={d:r.d,tl:0,w:0});x.tl+=r.tl;x.w+=r.w});
 const sum=Object.values(by).sort((p,q)=>p.d-q.d),tw=rows.reduce((p,r)=>p+r.w,0),tt=rows.reduce((p,r)=>p+r.tl,0);
 const vol=o.vol||0;
 return{rows,sum,tw,tt,vol};
}
const f1=n=>(Math.round(n*10)/10).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
function tbl(head,body,foot){
 const w=document.createElement('div');w.className='tw';const tb=document.createElement('table');
 const th=document.createElement('thead'),tr=document.createElement('tr');head.forEach(h=>{const e=document.createElement('th');e.textContent=h;tr.append(e)});th.append(tr);tb.append(th);
 const bd=document.createElement('tbody');body.forEach(r=>{const x=document.createElement('tr');r.forEach(c=>{const e=document.createElement('td');e.textContent=c;x.append(e)});bd.append(x)});tb.append(bd);
 if(foot){const tf=document.createElement('tfoot'),x=document.createElement('tr');foot.forEach(c=>{const e=document.createElement('td');e.textContent=c;x.append(e)});tf.append(x);tb.append(tf)}
 w.append(tb);return w;
}
function renderBBS(o){
 const box=$('#bbs');box.textContent='';if(!o.bars||!o.bars.length)return;
 const d=bbsData(o),fx=o.ctx&&o.ctx.type=='floor'?o.ctx:null;
 if(fx&&fx.rows.length){const h0=document.createElement('h3');h0.textContent=t('fl_panels');box.append(h0);box.append(tbl([t('fl_h_p'),t('fl_h_det'),t('fl_area'),t('fl_type')],fx.rows.map(r=>[r.p,r.sz||(r.lx+'×'+r.ly),r.a!=null?f1(r.a):'—',t(r.ty=='ow'?'fl_ow':r.ty=='tw'?'fl_tw':r.ty)])))}
 const h=document.createElement('h3');h.textContent=t('bbs_title')+(o.N>1?` (× ${o.N})`:'');box.append(h);
 box.append(tbl([t('h_mark'),t('h_desc'),t('h_dia'),t('h_no'),t('h_shape'),t('h_len'),t('h_tot'),t('h_wt')],
  d.rows.map(r=>[r.m,t(r.desc,r.dv),'H'+r.d,r.n,t(r.shape),r.len,f1(r.tl),f1(r.w)]),
  ['','','','','','',f1(d.tt),f1(d.tw)]));
 const h2=document.createElement('h3');h2.textContent=t('bbs_sum');box.append(h2);
 box.append(tbl([t('h_dia'),t('h_tot'),t('h_wt'),t('h_stock')],d.sum.map(x=>['H'+x.d,f1(x.tl),f1(x.w),Math.ceil(x.tl/12)]),[t('total'),f1(d.tt),f1(d.tw),'']));
 if(fx&&fx.area>0){const p=document.createElement('div');p.className='note';p.textContent=t('fl_tot',{a:f1(fx.area),w:f1(d.tw),r:f1(d.tw/fx.area)});box.append(p)}
 if(d.vol>0){const p=document.createElement('div');p.className='note';p.textContent=t('ratio',{r:f1(d.tw/d.vol),v:(Math.round(d.vol*1000)/1000)});box.append(p)}
if(o.checks&&o.checks.length){const h3=document.createElement('h3');h3.textContent=t('ck_title');box.append(h3);const u=document.createElement('ul');u.className='ck-l';
  o.checks.forEach(q=>{const li=document.createElement('li');li.textContent=(q.ok?'✓ ':'⚠ ')+t(q.k,q.v);if(!q.ok)li.className='err';u.append(li)});box.append(u);
  const w=document.createElement('div');w.className='note';w.textContent=t('ck_note');box.append(w)}
 const z=o.ctx&&o.ctx.zone;if(z){const zn=document.createElement('div');zn.className='note';zn.textContent=t('zone_note',{l:z.lz,s:z.sz,m:o.ctx.ls,r:t('z_'+z.zr)});box.append(zn);const za=document.createElement('div');za.className='note';za.textContent=t('assume_zone');box.append(za)}
 const n=document.createElement('div');n.className='note';n.textContent=t('assume_'+$('#code').value);box.append(n);if(o.ctx&&o.ctx.type=='floor'){const w=document.createElement('div');w.className='note';w.textContent=t('assume_floor');box.append(w)}if(o.ctx&&o.ctx.type=='joint'){const w=document.createElement('div');w.className='note';w.textContent=t('assume_jt');box.append(w)}if(o.ctx&&o.ctx.type=='cbeam'){const w=document.createElement('div');w.className='note';w.textContent=t('assume_cb');box.append(w)}
}
function csv(o){
 const d=bbsData(o),q=x=>'"'+String(x).replace(/"/g,'""')+'"',L=[];
 L.push([t('h_mark'),t('h_desc'),t('h_dia'),t('h_no'),t('h_shape'),t('h_len'),t('h_tot'),t('h_wt')].map(q).join(','));
 d.rows.forEach(r=>L.push([r.m,t(r.desc,r.dv),'H'+r.d,r.n,t(r.shape),r.len,r.tl.toFixed(2),r.w.toFixed(2)].map(q).join(',')));
 L.push(['','','','','','',d.tt.toFixed(2),d.tw.toFixed(2)].map(q).join(','));
 return '\ufeff'+L.join('\r\n')+'\r\n';
}
/* ---- UI ---- */
function applyLang(){
 document.documentElement.lang=LG;document.documentElement.dir=LG=='ar'?'rtl':'ltr';
 document.querySelectorAll('[data-i18n]').forEach(n=>n.textContent=t(n.dataset.i18n));
 $('#lang').textContent=t('lang');$('#dlnote').textContent=SW?t('note_std'):t('note');
 if(!S.cur&&!S.fileName)$('#st').textContent=t('none');
}
const SW=true;
function typeDefaults(){if(S.type=='floor'){$('#cov').value=25;$('#thk').value=200}
 $('#hook').checked=S.type=='beam'||S.type=='cbeam'||S.type=='footing';$('#thk').value=S.type=='footing'?500:200;$('#crk').value=0;$('#zone').value='none';$('#tieX').value=0;$('#tieY').value=0}
function fields(){
 const box=$('#fields');box.textContent='';
 const cb=S.type=='column'||S.type=='beam';$('#lapL').hidden=S.type!='column';$('#hookL').hidden=S.type=='column'||S.type=='joint'||S.type=='floor';$('#crkL').hidden=S.type!='beam';$('#tieXL').hidden=S.type!='column';$('#tieYL').hidden=!cb;const jtm=S.type=='joint',cbm=S.type=='cbeam',flm=S.type=='floor';$('#floorBox').hidden=!flm;$('#pbar').hidden=!flm;$('#pside').hidden=!flm;['WL','HL'].forEach(i=>$('#'+i).hidden=flm);$('#jkindL').hidden=!jtm;$('#lenL').hidden=!(cb||jtm);$('#thkL').hidden=cb||cbm||jtm;$('#zoneL').hidden=!(cb||cbm);const zm=$('#zone').value=='manual';$('#zlenL').hidden=!(cb||cbm)||!zm;$('#zspL').hidden=!(cb||cbm)||!zm;['spansL','extL'].forEach(i=>$('#'+i).hidden=!cbm);['colBL','colHL'].forEach(i=>$('#'+i).hidden=!(cbm||jtm));$('#zoneL').hidden=!(cb||cbm);const ec=$('#code').value=='ec2';$('#fckL').hidden=!(ec||cbm||jtm||flm);$('#fykL').hidden=!(ec||cbm||jtm||flm);if(ec)$('#lapL').hidden=true;
 if(cb&&!S.lenTouched)$('#len').value=S.type=='column'?3000:4000;
 for(const[k,lb,df]of FD[S.type]){if(V[S.type][k]===undefined)V[S.type][k]=df;
  const l=document.createElement('label'),i=document.createElement('input'),sp=document.createElement('span');sp.textContent=t(lb);l.append(sp,i);i.value=V[S.type][k];i.setAttribute('dir','ltr');i.placeholder='H16@250 C/C';
  i.addEventListener('input',()=>{V[S.type][k]=i.value;draw()});box.append(l)}
}
function chips(){
 const b=$('#types');b.textContent='';
 for(const k of Object.keys(TE)){const x=document.createElement('button');x.className='chip';x.textContent=t(k);x.setAttribute('aria-pressed',k==S.type);
  x.onclick=()=>{if(k=='floor'&&!S.fl){if(S.F){startFloor(S.F,S.fname||'',false);return}}S.type=k;if(k!='cbeam'&&S.view=='joint')S.view='cross';S.auto=false;S.whyKey=['why_manual'];typeDefaults();chips();vchips();fields();draw();setWhy()};b.append(x)}
}
function vchips(){
 const b=$('#views');b.textContent='';
 for(const k of (S.type=='joint'||S.type=='floor'?[]:S.type=='cbeam'?['cross','long','joint']:['cross','long'])){const x=document.createElement('button');x.className='chip';x.textContent=t(k=='long'&&S.type=='cbeam'?'v_elev':'v_'+k);x.setAttribute('aria-pressed',(S.view||'cross')==k);x.onclick=()=>{S.view=k;vchips();draw()};b.append(x)}
}
function setWhy(){const w=S.whyKey;$('#why').textContent=w[0]=='why_auto'?t('why_auto',{t:t(S.type),r:t(w[1])}):w[0]=='why_floor'?t('why_floor',{n:w[1]}):t(w[0])}
function draw(){
 const W=+$('#W').value,H=+$('#H').value;
 if(!(W>=50&&H>=50)){$('#msg').textContent=t('e_dim');$('#msg').className='note err';return}
 let o=build();S.out=o;const vw=(S.type=='joint'||S.type=='floor'||(S.view=='joint'&&S.type!='cbeam'))?'cross':S.view;
 if((vw=='long'||vw=='joint')&&o.ctx){const lv=o.ctx.type=='cbeam'?cbView(o,vw):longView(o);o={...o,...lv};S.out=o}
 const cvE=$('#cv');if(S.type=='floor'){cvE.className='plan';cvE.innerHTML=planSVG(o)}else{cvE.className='';cvE.innerHTML=toSVG(o)}
 $('#msg').textContent=o.M.map(m=>t(m[0],m[1])).join(' · ');$('#msg').className='note'+(o.M.length?' err':'');
 renderBBS(o);
}
function applyCand(re){
 const c=S.cands[+$('#cand').value||0];if(!c)return;
 const sel=$('#unit').value,ext=Math.max(c.w,c.h);S.u=sel=='auto'?(ext<=30?1000:1):+sel;
 S.cur=c;S.ox=c.x0;S.oy=c.y0;$('#W').value=Math.round(c.w*S.u);$('#H').value=Math.round(c.h*S.u);
 if(re){const[ty,w]=classify(c.w*S.u,c.h*S.u);S.type=ty;S.auto=true;S.whyKey=['why_auto',w];typeDefaults();chips();fields();setWhy()}
 draw();
}
function startFloor(F,name,auto){
 const sel=$('#unit').value;let x0=1e18,x1=-1e18,y0=1e18,y1=-1e18;for(const g of F.segs){x0=Math.min(x0,g[0],g[2]);x1=Math.max(x1,g[0],g[2]);y0=Math.min(y0,g[1],g[3]);y1=Math.max(y1,g[1],g[3])}
 const ext=Math.max(x1-x0,y1-y0),u=sel=='auto'?(ext>8000?1:ext>600?10:1000):+sel,n=F.texts.filter(x=>SEED.test(x.s)).length,org=planOrg(F,u);
 const top=Object.keys(F.layers).sort((a,b)=>F.layers[b].len-F.layers[a].len).slice(0,auto?0:2);
 S.fl={F,u,layers:new Set(top),items:[],org,nid:0,sel:null,tool:'select',tmp:[],undo:[],vb:null,name};
 S.ox=org.x0/u;S.oy=org.y0/u;S.u=u;S.type='floor';S.auto=true;S.cur=null;S.view='cross';S.whyKey=n?['why_floor',n]:['why_manual'];
 typeDefaults();chips();vchips();fields();setWhy();$('#st').textContent=t('st_floor',{f:name,s:F.segs.length});
 floorUI();if(auto)setTimeout(()=>floorAnalyse(true),30);else draw();
}
function floorAnalyse(auto){
 const fl=S.fl;if(!fl)return;const st=$('#fst');st.className='note';
 try{if(auto||!fl.layers.size)fl.layers=new Set(floorAuto(fl.F,fl.u));
  fl.grid=null;fl.bgKey=null;fl.res=floorRun(fl.F,{layers:fl.layers,u:fl.u,cell:+$('#fcell').value||40,gap:+$('#fgap').value||80});
  const R=fl.res,bad=R.failed.length,irr=R.regions.filter(r=>r.fill<.85&&!r.excl).length;pushUndo();
  fl.items=fl.items.filter(i=>!i.auto).concat(R.regions.map(r=>regionToItem(r,r.label,r.excl||'',true)));fl.sel=null;
  st.textContent=t('fl_st',{n:R.regions.length,k:irr,f:bad?t('fl_f',{m:bad}):'',ly:[...fl.layers].join(', ')||'—'});if(bad)st.className='note err';
  floorUI();draw();
 }catch(x){console.error(x);st.textContent=t('e_read');st.className='note err'}
}
function planGrid(){const fl=S.fl,cell=+$('#fcell').value||40;let lay=fl.layers;if(!lay.size)lay=new Set(Object.keys(fl.F.layers).sort((a,b)=>fl.F.layers[b].len-fl.F.layers[a].len).slice(0,3));
 const key=[...lay].sort().join()+'|'+fl.u+'|'+cell;if(fl.grid&&fl.gkey==key)return fl.grid;fl.grid=rasterGrid(fl.F,{layers:lay,u:fl.u,cell});fl.gkey=key;return fl.grid}
function snapPt(p,tol){const fl=S.fl,u=fl.u;let best=null,bd=tol;for(const s of fl.F.segs){if(fl.layers.size&&!fl.layers.has(s[4]))continue;for(let k=0;k<4;k+=2){const x=s[k]*u,y=s[k+1]*u,d=Math.hypot(x-p[0],y-p[1]);if(d<bd){bd=d;best=[x,y]}}}return best||p}
const TOOLS=[['select','tl_select'],['region','tl_region'],['rect','tl_rect'],['poly','tl_poly'],['beam','tl_beam'],['column','tl_col'],['void','tl_void']];
function setTool(k){const fl=S.fl;fl.tool=k;fl.tmp=[];$('#phint').textContent=t('h_'+k);renderTools();draw()}
function renderTools(){
 const fl=S.fl,b=$('#ptools');b.textContent='';if(!fl)return;
 const mk=(label,fn,pressed,ghost)=>{const x=document.createElement('button');x.type='button';x.className='chip'+(ghost?' ghostc':'');x.textContent=label;if(pressed!==undefined)x.setAttribute('aria-pressed',pressed);x.onclick=fn;b.append(x)};
 TOOLS.forEach(([k,lb])=>mk(t(lb),()=>setTool(k),fl.tool==k));
 if(fl.tool=='poly')mk(t('a_fin'),finishPoly,false,1);
 mk(t('a_fit'),()=>{planFit();draw()},undefined,1);mk(t('a_undo'),undoPlan,undefined,1);mk(t('a_auto'),()=>floorAnalyse(true),undefined,1);
 mk(t('a_save'),savePlan,undefined,1);mk(t('a_load'),()=>$('#pload').click(),undefined,1);
}
function refreshPlan(){floorList();renderProps();draw()}
function finishPoly(){const fl=S.fl;if(fl.tmp.length<3)return;pushUndo();const rc=minRect(hullOf(fl.tmp.map(p=>[p[0],p[1]])),0);
 const it=regionToItem({...rc,fill:1},itemName('slab'),'',false);fl.items.push(it);fl.sel=it.id;fl.tmp=[];refreshPlan()}
function undoPlan(){const fl=S.fl;if(!fl||!fl.undo.length)return;fl.items=JSON.parse(fl.undo.pop());fl.sel=null;fl.tmp=[];refreshPlan()}
function planTap(ax,ay,upp){
 const fl=S.fl,tool=fl.tool,hint=k=>{$('#phint').textContent=t(k)};
 if(tool=='select'){const it=hitTest(ax,ay);fl.sel=it?it.id:null;refreshPlan();return}
 const p=snapPt([ax,ay],upp*14);let it=null;
 if(tool=='region'||tool=='void'){const G=planGrid();if(!G){hint('m_nolayers');return}const r=fillAt(G,+$('#fgap').value||80,ax,ay);
  if(!r||r.wall){hint('m_wall');return}if(r.leak){hint('m_leak');return}
  pushUndo();it=regionToItem(r,itemName(tool=='void'?'void':'slab'),tool=='void'?'VOID':'',false)}
 else if(tool=='rect'){fl.tmp.push(p);if(fl.tmp.length<2){draw();return}const[a,b]=fl.tmp,dx=Math.abs(b[0]-a[0]),dy=Math.abs(b[1]-a[1]);if(dx<100||dy<100){fl.tmp=[];hint('m_small');draw();return}
  pushUndo();const sh=dx<=dy;it=regionToItem({cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,lx:Math.min(dx,dy),ly:Math.max(dx,dy),ex:sh?[1,0]:[0,1],ey:sh?[0,1]:[1,0],fill:1},itemName('slab'),'',false);fl.tmp=[]}
 else if(tool=='poly'){fl.tmp.push(p);hint('h_poly');draw();return}
 else if(tool=='beam'){fl.tmp.push(p);if(fl.tmp.length<2){draw();return}const[a,b]=fl.tmp;if(Math.hypot(b[0]-a[0],b[1]-a[1])<300){fl.tmp=[];hint('m_small');draw();return}
  pushUndo();it=newItem('beam',{p1:a,p2:b});fl.tmp=[]}
 else if(tool=='column'){pushUndo();it=newItem('column',{cx:p[0],cy:p[1]})}
 if(it){fl.items.push(it);fl.sel=it.id;refreshPlan()}
}
const PF={slab:[['name','pr_name','text'],['lx','pr_lx','number'],['ly','pr_ly','number'],['s','pr_s','text'],['l','pr_l','text']],void:[['name','pr_name','text'],['lx','pr_lx','number'],['ly','pr_ly','number']],
 beam:[['name','pr_name','text'],['b','pr_b','number'],['h','pr_h','number'],['top','pr_top','text'],['bot','pr_bot','text'],['link','pr_link','text']],
 column:[['name','pr_name','text'],['w','pr_w','number'],['d','pr_d','number'],['rot','pr_rot','number'],['main','pr_main','text'],['link','pr_link','text'],['lc','pr_lc','number']]};
function renderProps(){
 const fl=S.fl,box=$('#pprops');box.textContent='';const it=fl&&fl.items.find(i=>i.id==fl.sel);if(!it)return;
 const h=document.createElement('h3');h.textContent=t('k_'+it.kind)+' — '+it.name;box.append(h);
 const row=document.createElement('div');row.className='row';box.append(row);
 for(const[k,lb,ty]of PF[it.kind]){const l=document.createElement('label'),sp=document.createElement('span'),i=document.createElement('input');sp.textContent=t(lb);i.type=ty;if(ty=='number'){i.inputmode='decimal';i.step='any'}
  i.value=it[k]===undefined?'':(ty=='number'?Math.round(it[k]*10)/10:it[k]);if(k=='s'||k=='l')i.placeholder=t('pr_def');i.setAttribute('dir',ty=='text'&&k!='name'?'ltr':'auto');
  i.oninput=()=>{if(ty=='number'){const n=parseFloat(i.value);if(!(n>0)&&k!='rot')return;it[k]=n}else it[k]=i.value;it.auto=false;if(k=='name'){h.textContent=t('k_'+it.kind)+' — '+it.name;floorList()}draw()};
  l.append(sp,i);row.append(l)}
 const bt=document.createElement('button');bt.type='button';bt.className='ghost';bt.textContent=t('a_del');bt.onclick=()=>{pushUndo();fl.items=fl.items.filter(x=>x.id!=it.id);fl.sel=null;refreshPlan()};box.append(bt);
}
function floorList(){
 const fl=S.fl,box=$('#ptable');box.textContent='';if(!fl)return;
 const h=document.createElement('h3');h.textContent=t('fl_items',{n:fl.items.length});box.append(h);
 const wrap=document.createElement('div');wrap.className='plist';
 fl.items.forEach(it=>{const b=document.createElement('button');b.type='button';b.className='prow';b.setAttribute('aria-pressed',it.id==fl.sel);
  const sz=it.kind=='beam'?`${it.b}×${it.h}`:it.kind=='column'?`${it.w}×${it.d}`:`${Math.round(Math.min(it.lx,it.ly))}×${Math.round(Math.max(it.lx,it.ly))}`;
  b.textContent=`${t('k_'+it.kind)} ${it.name} · ${sz}${it.auto&&it.fill<.85?' ⚠':''}`;
  b.onclick=()=>{fl.sel=it.id;planZoomTo(it);refreshPlan()};wrap.append(b)});
 box.append(wrap);
}
function planZoomTo(it){const fl=S.fl,cv=$('#cv'),O=fl.org,H=O.y1-O.y0,cr=itemCorners(it),xs=cr.map(p=>p[0]-O.x0),ys=cr.map(p=>H-(p[1]-O.y0)),cw=cv.clientWidth||700,ch=cv.clientHeight||440;
 const w=Math.max((Math.max(...xs)-Math.min(...xs))*2.2,(Math.max(...ys)-Math.min(...ys))*2.2*cw/ch,1500),h=w*ch/cw,cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;fl.vb=[cx-w/2,cy-h/2,w,h]}
function floorUI(){
 const fl=S.fl;if(!fl)return;const lb=$('#flLayers');lb.textContent='';
 Object.keys(fl.F.layers).sort((a,b)=>fl.F.layers[b].len-fl.F.layers[a].len).slice(0,14).forEach(n=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=`${n} (${fl.F.layers[n].n})`;b.setAttribute('aria-pressed',fl.layers.has(n));
  b.onclick=()=>{fl.layers.has(n)?fl.layers.delete(n):fl.layers.add(n);fl.grid=null;fl.bgKey=null;floorUI();draw()};lb.append(b)});
 if(!$('#phint').textContent)$('#phint').textContent=t('h_'+fl.tool);renderTools();floorList();renderProps();
}
function savePlan(){const fl=S.fl;dl('detro-project.json',JSON.stringify({v:1,name:fl.name,u:fl.u,items:fl.items,vars:V.floor,cov:$('#cov').value,thk:$('#thk').value,bear:$('#bear').value}),'application/json')}
function loadPlan(f){const rd=new FileReader();rd.onload=()=>{try{const j=JSON.parse(rd.result);if(!S.fl||!Array.isArray(j.items))throw 0;pushUndo();S.fl.items=j.items;S.fl.nid=Math.max(0,...j.items.map(i=>i.id||0));if(j.vars)Object.assign(V.floor,j.vars);['cov','thk','bear'].forEach(k=>{if(j[k])$('#'+k).value=j[k]});S.fl.sel=null;fields();refreshPlan()}catch(e){$('#phint').textContent=t('m_badproj')}};rd.readAsText(f)}
/* pointer handling: pan, zoom, pinch, tap */
(function(){const cv=document.querySelector('#cv'),P=new Map();let moved=false,start=null,pd=0;
 const svg=()=>document.querySelector('#planSvg'),pt=(e)=>{const s=svg(),p=s.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(s.getScreenCTM().inverse());return[q.x,q.y]};
 const act=()=>S.type=='floor'&&S.fl&&svg();
 const zoom=(f,sx,sy)=>{const v=S.fl.vb,W=S.fl.org.x1-S.fl.org.x0;if(v[2]*f<W/400||v[2]*f>W*6)return;S.fl.vb=[sx-(sx-v[0])*f,sy-(sy-v[1])*f,v[2]*f,v[3]*f];svg().setAttribute('viewBox',S.fl.vb.join(' '))};
 cv.addEventListener('pointerdown',e=>{if(!act())return;cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size==1){moved=false;start=[e.clientX,e.clientY]}else{moved=true;const a=[...P.values()];pd=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])}});
 cv.addEventListener('pointermove',e=>{if(!act()||!P.has(e.pointerId))return;const prev=P.get(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);const fl=S.fl,upp=fl.vb[2]/cv.clientWidth;
  if(P.size==1){if(!moved&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)moved=true;if(moved){fl.vb[0]-=(e.clientX-prev[0])*upp;fl.vb[1]-=(e.clientY-prev[1])*upp;svg().setAttribute('viewBox',fl.vb.join(' '))}}
  else if(P.size==2){const a=[...P.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pd>0){const mid=pt({clientX:(a[0][0]+a[1][0])/2,clientY:(a[0][1]+a[1][1])/2});zoom(pd/d,mid[0],mid[1])}pd=d}});
 const up=e=>{if(!P.has(e.pointerId))return;const was=P.size;P.delete(e.pointerId);if(!act())return;
  if(was==1&&!moved){const q=pt(e),fl=S.fl,O=fl.org,H=O.y1-O.y0;planTap(q[0]+O.x0,H-q[1]+O.y0,fl.vb[2]/cv.clientWidth)}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{P.delete(e.pointerId)});
 cv.addEventListener('wheel',e=>{if(!act())return;e.preventDefault();const q=pt(e);zoom(e.deltaY>0?1.18:1/1.18,q[0],q[1])},{passive:false});
})();
async function handleFile(f){
 const st=$('#st');st.className='note';S.fileName=f.name;
 try{let r,txt=null;
  if(/\.dwg$/i.test(f.name)){
   const buf=await f.arrayBuffer();let se=null;
   if(getSrv().url){try{txt=await(await srvCall('/dwg-to-dxf',buf)).text();r=parseDXF(txt)}catch(x){se=x;console.error(x)}}
   if(!r){try{r=await parseDWG(buf)}catch(x){console.error(x);st.textContent=se?t('e_srv',{e:se.message}):t('e_dwg');st.className='note err';return}}
  }else{txt=await f.text();r=parseDXF(txt)}
  let F=r.F||null;if(!F&&txt&&txt.length<8e7){try{F=parseFull(txt)}catch(x){console.error(x)}}
  S.F=F;S.fname=f.name;
  if(F&&F.texts.filter(x=>SEED.test(x.s)).length>=3){startFloor(F,f.name,true);return}
  S.fl=null;
  if(!r.cands.length){st.textContent=t('e_nocand');st.className='note err';return}
  S.cands=r.cands;S.txt=r.txt;S.layers=r.layers;
  const cs=$('#cand');cs.textContent='';r.cands.forEach((c,i)=>{const op=document.createElement('option');op.value=i;op.textContent=`${i+1}: ${+c.w.toFixed(1)} × ${+c.h.toFixed(1)}`;cs.append(op)});
  $('#candRow').hidden=r.cands.length<2;st.textContent=t('st_ok',{n:r.n,f:f.name});applyCand(true)
 }catch(x){console.error(x);st.textContent=t('e_read');st.className='note err'}
}
$('#file').addEventListener('change',e=>{const f=e.target.files[0];if(f)handleFile(f)});
$('#cand').addEventListener('change',()=>applyCand(true));
$('#unit').addEventListener('change',()=>{if(S.fl){let a=1e18,b=-1e18,c2=1e18,d=-1e18;for(const q of S.fl.F.segs){a=Math.min(a,q[0],q[2]);b=Math.max(b,q[0],q[2]);c2=Math.min(c2,q[1],q[3]);d=Math.max(d,q[1],q[3])}const ext=Math.max(b-a,d-c2),sel=$('#unit').value;S.fl.u=sel=='auto'?(ext>8000?1:ext>600?10:1000):+sel;floorAnalyse(false)}else if(S.cur)applyCand(true)});
$('#pload').addEventListener('change',e=>{const f=e.target.files[0];if(f)loadPlan(f);e.target.value=''});
$('#fgo').addEventListener('click',()=>floorAnalyse(false));$('#fauto').addEventListener('click',()=>floorAnalyse(true));['bear','allb'].forEach(i=>$('#'+i).addEventListener('input',draw));

['W','H','cov'].forEach(i=>$('#'+i).addEventListener('input',()=>{if(i!='cov'){S.cur=null;S.ox=0;S.oy=0;S.u=1}draw()}));
$('#go').addEventListener('click',draw);
$('#len').addEventListener('input',()=>{S.lenTouched=true;draw()});['lap','qty','crk','tieX','tieY','thk','spans','colB','colH','ext'].forEach(i=>0);['lap','qty','crk','tieX','tieY','thk','spans','colB','colH','ext','jkind'].forEach(i=>$('#'+i).addEventListener('input',draw));$('#code').addEventListener('change',()=>{fields();draw()});$('#jkind').addEventListener('change',draw);$('#zone').addEventListener('change',()=>{fields();draw()});['zlen','zsp'].forEach(i=>$('#'+i).addEventListener('input',draw));['fck','fyk'].forEach(i=>$('#'+i).addEventListener('input',draw));$('#hook').addEventListener('change',draw);
$('#dl4').addEventListener('click',()=>{if(!S.out)draw();save('detro-bbs.csv',()=>csv(S.out))});
$('#lang').addEventListener('click',()=>{LG=LG=='ar'?'en':'ar';try{localStorage.setItem('detro-lang',LG)}catch(e){}applyLang();chips();vchips();fields();setWhy();draw()});
function dl(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type:type||'application/octet-stream'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
async function save(name,data){
 if(!S.out)draw();
 try{dl(name,data())}catch(e){$('#msg').textContent=t('e_save')+((e&&e.message)||'');$('#msg').className='note err'}
}
/* ---- conversion server (DWG) ---- */
const cfg=window.DETRO_CONFIG||{};
function getSrv(){let u='',k='';try{u=localStorage.getItem('detro-srv')||'';k=localStorage.getItem('detro-key')||''}catch(e){}return{url:(u||cfg.server||'').trim().replace(/\/+$/,''),key:k||cfg.apiKey||''}}
async function srvCall(path,body){const s=getSrv();if(!s.url)return null;
 const r=await fetch(s.url+path,{method:'POST',headers:{'Content-Type':'application/octet-stream',...(s.key?{'X-Api-Key':s.key}:{})},body});
 if(!r.ok){let m='';try{m=(await r.json()).error}catch(e){}throw new Error(m||('HTTP '+r.status))}return r}
$('#dl1').addEventListener('click',()=>save('detro-rebar.dxf',()=>toDXF(S.out)));
$('#dl2').addEventListener('click',()=>save('detro-rebar.svg',()=>toSVG(S.out)));
$('#dl3').addEventListener('click',async()=>{
 if(!S.out)draw();const msg=$('#msg'),dxf=toDXF(S.out);
 if(!getSrv().url){dl('detro-rebar.dxf',dxf);msg.textContent=t('n_dwg');msg.className='note';return}
 msg.textContent=t('dwg_wait');msg.className='note';
 try{const r=await srvCall('/dxf-to-dwg',dxf);dl('detro-rebar.dwg',await r.blob());msg.textContent=t('dwg_done')}
 catch(e){dl('detro-rebar.dxf',dxf);msg.textContent=t('dwg_fail',{e:e.message});msg.className='note err'}
});
$('#srv').value=getSrv().url;$('#srvkey').value=getSrv().key;
['srv','srvkey'].forEach(i=>$('#'+i).addEventListener('change',()=>{try{localStorage.setItem('detro-srv',$('#srv').value.trim());localStorage.setItem('detro-key',$('#srvkey').value)}catch(e){}}));
$('#srvtest').addEventListener('click',async()=>{const st=$('#srvst'),u=$('#srv').value.trim().replace(/\/+$/,'');st.className='note';if(!u){st.textContent=t('srv_none');return}
 try{const r=await fetch(u+'/health');const j=await r.json();st.textContent=t('srv_ok',{c:j.converter})}catch(e){st.textContent=t('srv_fail',{e:e.message});st.className='note err'}});
/* ---- PWA: install + service worker + file launch ---- */
let dip=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;if(!standalone)$('#inst').hidden=false});
$('#inst').addEventListener('click',async()=>{if(!dip)return;dip.prompt();await dip.userChoice;dip=null;$('#inst').hidden=true});
addEventListener('appinstalled',()=>{$('#inst').hidden=true});
if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!standalone){const h=$('#ioshint');h.textContent=t('ios');h.hidden=false}
if('serviceWorker' in navigator&&location.protocol!='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
if('launchQueue' in window)launchQueue.setConsumer(async p=>{if(p.files&&p.files.length)handleFile(await p.files[0].getFile())});
S.whyKey=['why_pick'];applyLang();chips();vchips();fields();setWhy();draw();
