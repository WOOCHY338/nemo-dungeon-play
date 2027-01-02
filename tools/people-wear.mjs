// people-wear.mjs — 사이버펑크 옷 짓기. 매끈한 맨몸 도형을 본으로 삼아, 옷이 덮는 곳을 식으로 오려 내고 겉으로 띄워 두께를 준다.
// 옷감은 본보다 느슨하게 펴고(relax), 네온 선과 이음새는 식이 0이 되는 자리를 따라 띠로 오린다. people.mjs가 부른다.
export function tailor({T,V,ID,SL,clamp,smooth,rig,g,body,shift,finish}){
  const keyOf=p=>Math.round(p.x*5e3)+','+Math.round(p.y*5e3)+','+Math.round(p.z*5e3),at=b=>rig[ID[b]];
  // ---------- 본 ----------
  const ids=new Map(),P=[],B=[],F=[];const idOf=i=>{const p=body.pos[i],k=keyOf(p);let j=ids.get(k);if(j===undefined){ids.set(k,j=P.length);P.push(p.clone().add(shift));B.push(body.bone[i]);}return j;};
  for(let f=0;f<body.idx.length;f+=3){const t=[0,1,2].map(k=>idOf(body.idx[f+k]));if(t[0]!==t[1]&&t[1]!==t[2]&&t[0]!==t[2])F.push(t);}
  const near=P.map(()=>new Set());for(const [a,b,c]of F){near[a].add(b).add(c);near[b].add(a).add(c);near[c].add(a).add(b);}
  const normals=X=>{const N=X.map(()=>V());for(const t of F){const [a,b,c]=t.map(i=>X[i]),n=b.clone().sub(a).cross(c.clone().sub(a));for(const i of t)N[i].add(n);}for(const n of N)n.normalize();return N;};
  const N0=normals(P),cache=new Map();
  // 옷감처럼 펴기: 이웃의 가운데로 여러 번 당긴다
  const relax=times=>{if(cache.has(times))return cache.get(times);let X=P.map(p=>p.clone());for(let k=0;k<times;k++)X=X.map((p,i)=>{const c=V();for(const j of near[i])c.add(X[j]);return p.clone().lerp(c.divideScalar(near[i].size),.6);});const r={X,N:normals(X)};cache.set(times,r);return r;};
  // 아래(y0 밑)는 많이, 위(y1 위)는 조금 편다
  const blend=(few,many,y0,y1)=>{const k=[few,many,y0,y1].join();if(cache.has(k))return cache.get(k);const a=relax(few),b=relax(many),X=P.map((p,i)=>b.X[i].clone().lerp(a.X[i],smooth(y0,y1,p.y))),r={X,N:normals(X)};cache.set(k,r);return r;};
  // ---------- 자리 ----------
  const S=at('arm_L'),E=at('forearm_L').x,H=at('hand_L').x,NECK=at('neck').y,CHEST=at('chest').y,WAIST=at('torso').y,HIP=at('leg_L').y,K=at('shin_L').y,A=at('foot_L').y,LX=at('leg_L').x,nz=at('neck').z,armZ=at('forearm_L').z,legZ=at('shin_L').z;
  const isArm=p=>Math.abs(p.x)>S.x+.005&&p.y>HIP+.15,ax=p=>Math.abs(p.x),far=p=>isArm(p)?ax(p)-S.x:0;
  // ---------- 오리기 ----------
  const mix=(a,b,t)=>{const bone={};for(const j in a.bone)bone[j]=(bone[j]??0)+a.bone[j]*(1-t);for(const j in b.bone)bone[j]=(bone[j]??0)+b.bone[j]*t;return {q:a.q.clone().lerp(b.q,t),p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),bone};};
  const split=(list,f)=>list.flatMap(t=>{const d=t.v.map(v=>f(v.q));if(d.every(v=>v<=1e-5)||d.every(v=>v>=-1e-5))return [t];const up=[],low=[];for(let i=0;i<3;i++){const j=(i+1)%3;if(d[i]>=0)up.push(t.v[i]);if(d[i]<=0)low.push(t.v[i]);if(d[i]*d[j]<0){const c=d[i]>0?mix(t.v[i],t.v[j],d[i]/(d[i]-d[j])):mix(t.v[j],t.v[i],d[j]/(d[j]-d[i]));up.push(c);low.push(c);}}return [up,low].flatMap(l=>l.slice(2).map((_,i)=>({...t,v:[l[0],l[i+1],l[i+2]]})));});
  const mid=t=>t.v[0].q.clone().add(t.v[1].q).add(t.v[2].q).divideScalar(3);
  const all=[],high=new Float64Array(P.length); // high: 지금까지 입은 옷의 두께. 위에 입는 옷은 늘 그보다 바깥에 놓는다
  // 옷 한 겹. in: 모두 0보다 큰 곳만 남긴다. off: 띄우는 두께, loose: 펴는 정도, slot: 색 자리, lines: [{f,w,slot,when}], rim: 가장자리 두께, move: 마지막 손질
  const layer=({within=[],off=.006,loose=0,slot,lines=[],rim=0,move=null,min=.005,over=()=>true,cuts=[]})=>{
    const r=Array.isArray(loose)?blend(...loose):relax(loose),offOf=typeof off==='function'?off:()=>off,slotOf=typeof slot==='function'?slot:()=>slot,vs=P.map((q,i)=>{const n=r.N[i],p=r.X[i].clone().addScaledVector(n,offOf(q,n)),d=p.clone().sub(q).dot(N0[i]),low=over(q)?Math.max(min,high[i]?high[i]+Math.min(.007,offOf(q,n)*.5):0):min;if(d<low)p.addScaledVector(N0[i],low-d);return {q:r.X[i],p,n,bone:B[i],i,d:Math.max(d,low)};});
    let list=F.map(t=>({v:t.map(i=>vs[i])}));for(const f of within){list=split(list,f).filter(t=>f(mid(t))>0);}
    for(const f of cuts)list=split(list,f);
    for(const l of lines){const a=q=>l.f(q)-l.w/2,b=q=>l.f(q)+l.w/2;if(l.clip)for(const f of l.clip)list=split(list,f);if(l.when){const keep=[],work=[];for(const t of list)(t.v.some(v=>l.when(v.q))?work:keep).push(t);list=[...keep,...split(split(work,a),b)];}else list=split(split(list,a),b);}
    for(const t of list){const m=mid(t);t.slot=slotOf(m);for(const l of lines)if(Math.abs(l.f(m))<l.w/2&&(!l.when||l.when(m))&&(!l.clip||l.clip.every(f=>f(m)>0)))t.slot=l.slot;}
    if(move)for(const v of new Set(list.flatMap(t=>t.v)))move(v.p,v.q,v.n);
    for(const v of new Set(list.flatMap(t=>t.v)))if(v.i!==undefined)high[v.i]=Math.max(high[v.i],v.d);
    if(rim){const edges=new Map(),k=v=>keyOf(v.q);for(const t of list)for(let i=0;i<3;i++){const a=t.v[i],b=t.v[(i+1)%3],x=k(a),y=k(b);if(x===y)continue;const e=x<y?x+'/'+y:y+'/'+x;edges.has(e)?edges.get(e).n++:edges.set(e,{a,b,n:1,slot:t.slot});}
      const inner=v=>({...v,p:v.p.clone().addScaledVector(v.n,-rim)});for(const e of edges.values())if(e.n===1){const c=inner(e.a),d=inner(e.b);list.push({v:[e.b,e.a,c],slot:e.slot},{v:[e.b,c,d],slot:e.slot});}}
    all.push(...list);return list;
  };
  // 격자 천: 옷깃과 코트 자락처럼 몸을 따르지 않는 곳. at(u,v)→점, bone(점), slot(u,v), 두께만큼 안쪽 면도 만든다
  const sheet=({nu,nv,at:f,bone,slot,thick=.006,inside=slot,rim=slot})=>{const G=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)G.push(f(i/nu,j/nv));const id=(i,j)=>j*(nu+1)+i,N=G.map(()=>V());for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=G[id(i,j)],b=G[id(i+1,j)],c=G[id(i,j+1)],n=b.clone().sub(a).cross(c.clone().sub(a));for(const q of[id(i,j),id(i+1,j),id(i,j+1),id(i+1,j+1)])N[q].add(n);}N.forEach(n=>n.normalize());
    const mk=s=>G.map((p,i)=>{const q=p.clone().addScaledVector(N[i],-s);return {p:q,q,n:N[i],bone:bone(p)};}),O=mk(0),I=mk(thick),quad=(a,b,c,d,s)=>all.push({v:[a,b,c],slot:s},{v:[b,d,c],slot:s});
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u=(i+.5)/nu,v=(j+.5)/nv;quad(O[id(i,j)],O[id(i+1,j)],O[id(i,j+1)],O[id(i+1,j+1)],slot(u,v));quad(I[id(i+1,j)],I[id(i,j)],I[id(i+1,j+1)],I[id(i,j+1)],inside(u,v));}
    for(let i=0;i<nu;i++){const u=(i+.5)/nu;quad(I[id(i,0)],I[id(i+1,0)],O[id(i,0)],O[id(i+1,0)],rim(u,0));quad(O[id(i,nv)],O[id(i+1,nv)],I[id(i,nv)],I[id(i+1,nv)],rim(u,1));}
    for(let j=0;j<nv;j++){const v=(j+.5)/nv;quad(O[id(0,j)],O[id(0,j+1)],I[id(0,j)],I[id(0,j+1)],rim(0,v));quad(I[id(nu,j)],I[id(nu,j+1)],O[id(nu,j)],O[id(nu,j+1)],rim(1,v));}};
  // 네모난 물건(주머니, 버클)을 겉에 붙인다. c: 가운데, s: 크기, n: 바깥 방향
  const block=(c,s,n,slot,bone,bevel=.25)=>{const z=n.clone().normalize(),x=Math.abs(z.y)>.9?V(1,0,0):V(0,1,0).cross(z).normalize(),y=z.clone().cross(x),pt=(a,b,d)=>c.clone().addScaledVector(x,a*s[0]/2).addScaledVector(y,b*s[1]/2).addScaledVector(z,d*s[2]),mk=p=>({p,q:p,n:z,bone}),k=1-bevel*Math.min(1,s[2]/Math.min(s[0],s[1])*2),lo=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>mk(pt(a,b,-.3))),hi=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>mk(pt(a*k,b*k,1)));
    all.push({v:[hi[0],hi[1],hi[2]],slot},{v:[hi[0],hi[2],hi[3]],slot});for(let i=0;i<4;i++){const j=(i+1)%4;all.push({v:[lo[i],lo[j],hi[j]],slot},{v:[lo[i],hi[j],hi[i]],slot});}};
  // 몸 겉의 점: 방향 d로 바깥에서 쏘아 찾는다
  const probe=(x,y,d)=>{let best=null,s=1e9;P.forEach((p,i)=>{if(N0[i].dot(d)<.3||Math.abs(d.x)>.5&&p.x*d.x<.02)return;const e=p.clone().sub(V(x,y,0));const q=Math.abs(e.y)+Math.hypot(e.x-e.clone().dot(d)*d.x,e.z-e.clone().dot(d)*d.z);if(q<s){s=q;best=i;}});return {p:P[best].clone(),n:N0[best].clone()};};

  // ---------- 옷본 ----------
  const side=p=>p.x>0?'L':'R',front=p=>p.z>nz-.01,lean=p=>Math.atan2(p.y-S.y,p.z-armZ);
  const neckHole=(r,drop=.05)=>p=>p.y<NECK-.09?1:Math.hypot(p.x,p.z-nz-.01)*1-r+Math.max(0,(NECK-drop-p.y))*.9;
  // under: 위에 입을 재킷의 모양. 재킷에 가려지는 곳은 짓지 않는다(비쳐 나올 일도 없다)
  const inner=({neck=0,slot=SL.shirt,sleeve=S.x+.02,lines=[],under=null}={})=>layer({within:[...(under?[p=>Math.max(front(p)?(under.zip?-.01:(under.open??.035)+Math.max(0,p.y-CHEST)*(under.wide??.35))+.03-ax(p):-1,(under.hem??WAIST-.03)+.015-p.y,p.y<NECK-.09?-1:.105-Math.hypot(p.x,p.z-nz-.01))]:[]),p=>p.y-(WAIST-.032),p=>NECK+neck-p.y,p=>sleeve-ax(p),neck?()=>1:neckHole(.062,.02)],off:.003,min:.003,loose:g?18:6,slot,lines,rim:.004});
  const skinArm=(from,s='LR',to=2)=>layer({within:[p=>ax(p)-from,p=>to-ax(p),p=>p.y-HIP-.2,...(s==='LR'?[]:[p=>s==='L'?p.x:-p.x])],off:0,slot:SL.skin,min:0});
  const sleeve=(from,to,o={},s='LR')=>layer({within:[p=>ax(p)-from,p=>to-ax(p),p=>p.y-HIP-.2,...(s==='LR'?[]:[p=>s==='L'?p.x:-p.x])],...o});
  const glove=(o={},s='LR')=>{sleeve(H-.032,H+(o.fingers?1:.105),{off:.0035,slot:o.slot??SL.dark,rim:.003,lines:[{f:p=>ax(p)-(H-.018),w:.008,slot:o.band??SL.trim}]},s);if(!o.fingers)skinArm(H+.1,s);};
  // 바지. baggy가 클수록 헐렁하고 발목에서 모인다
  const legX=y=>y>K?LX+(at('shin_L').x-LX)*(HIP-y)/(HIP-K):at('shin_L').x+(at('foot_L').x-at('shin_L').x)*(K-y)/(K-A),outer=p=>ax(p)-legX(p.y)-.012;
  const pants=({baggy=0,line='side',slot=SL.legs,low=.25,knee=true,pockets=0,top=WAIST-.005}={})=>{
    const fold=q=>baggy*(.35+.65*Math.sin((q.y*31+Math.atan2(ax(q)-LX,q.z-legZ)*1.3))*.5)*(smooth(HIP-.1,K-.05,q.y)*0+1)*.009*(1-smooth(HIP-.12,HIP,q.y));
    layer({within:[p=>top-p.y,p=>p.y-low],off:q=>.006+baggy*.024*(1-smooth(HIP-.15,HIP+.02,q.y))*(.55+.45*smooth(low,low+.1,q.y)*(1+.5*(1-smooth(low+.08,K,q.y))))+fold(q),loose:baggy?10:6,rim:.006,cuts:knee?[p=>p.y-K-.095,p=>p.y-K+.055,p=>p.z-legZ]:[],slot:p=>knee&&Math.abs(p.y-K-.02)<.075&&p.z>legZ?SL.dark:slot,
      lines:[...(line==='side'?[{f:p=>p.z-legZ+.004,w:.007,slot:SL.glow,clip:[outer,p=>HIP-.06-p.y,p=>p.y-K-.1]},{f:p=>p.z-legZ+.004,w:.024,slot:SL.dark,clip:[outer,p=>HIP-.03-p.y,p=>p.y-K-.095]}].reverse():[]),{f:p=>p.y-K-.11+Math.max(0,p.z-legZ)*.25,w:.004,slot:SL.dark,when:p=>p.y<HIP-.1},{f:p=>p.y-K+.07,w:.004,slot:SL.dark}]});
    if(pockets)for(const s of[1,-1]){const leg={[ID[s>0?'leg_L':'leg_R']]:1},q=probe(s*.4,HIP-.22,V(s,0,0));block(q.p.clone().add(V(s*(.008+baggy*.011),0,0)),[.12,.15,.022],V(s,0,.0),SL.trim,leg);block(q.p.clone().add(V(s*(.03+baggy*.011),.055,0)),[.125,.04,.006],V(s,0,0),SL.dark,leg);block(q.p.clone().add(V(s*(.033+baggy*.011),.05,0)),[.03,.012,.005],V(s,0,0),SL.glow,leg,0);}
  };
  const belt=(y=WAIST-.02,slot=SL.leather)=>{layer({within:[p=>.024-Math.abs(p.y-y),p=>S.x-ax(p)],off:.017,loose:8,slot,rim:.008});const q=probe(0,y,V(0,0,1));block(q.p.add(V(0,0,.016)),[.062,.05,.012],V(0,0,1),SL.metal,{[ID.root]:.6,[ID.torso]:.4});block(q.p.add(V(0,0,.012)),[.032,.012,.006],V(0,0,1),SL.glow,{[ID.root]:.6,[ID.torso]:.4},0);};
  const boots=({high=.30,slot=SL.boots,plates=true}={})=>{
    layer({within:[p=>high-p.y+(p.z>legZ?.0:-.02)],off:q=>q.y<.03?.032:.026+.008*smooth(high-.05,high,q.y),loose:[6,26,A+.02,A+.13],min:-1,over:q=>q.y>A+.13,cuts:[p=>p.y-.034],slot:p=>p.y<.034?SL.dark:slot,rim:.008,lines:[{f:p=>p.y-.036,w:.007,slot:SL.glow},{f:p=>p.y-high+.03,w:.006,slot:SL.trim},{f:p=>p.y-A-.06,w:.005,slot:SL.dark}],move:(p,q)=>{const t=smooth(at('toe_L').z-.03,at('toe_L').z+.06,p.z);p.z+=t*.03;if(q.y<.11){const c=at('toe_L').x*(p.x>0?1:-1);p.x=c+(p.x-c)*(1+t*.12);}p.y=Math.max(0,p.y-.012*(1-smooth(0,.12,q.y)));}});
    if(plates){layer({within:[p=>p.z-legZ-.022,p=>high+.015-p.y,p=>p.y-A-.085,p=>.05-Math.abs(ax(p)-at('foot_L').x)],off:.031,loose:[6,26,A+.02,A+.13],slot:SL.trim,rim:.01,lines:[{f:p=>p.y-(high+A+.085)/2,w:.006,slot:SL.dark}]});for(const s of[1,-1])for(const y of[A+.035,A+.1]){const b={[ID[s>0?'shin_L':'shin_R']]:1};layer({within:[p=>.011-Math.abs(p.y-y),p=>s*p.x],off:.043,loose:[6,26,A+.02,A+.13],min:-1,over:()=>false,slot:SL.leather,rim:.008});void b;}}
  };
  // 재킷. open: 앞이 벌어진 폭, hem: 밑단 높이, cut: 소매 끝
  const jacket=({hem=WAIST-.03,open=.035,wide=.35,off=.017,loose=g?34:16,to=H-.03,slot=SL.cloth,yoke=true,lines=[],ribs=0,zip=false})=>{
    const gap=p=>front(p)?ax(p)-(zip?-.01:open+Math.max(0,p.y-CHEST)*wide):1,puff=q=>ribs?ribs*Math.abs(Math.sin((isArm(q)?ax(q)*1.0:q.y)*Math.PI/.055)):0;
    layer({within:[p=>p.y-hem,p=>to-ax(p),neckHole(.074,.03),p=>NECK+.012-p.y,gap],off:(q)=>off+puff(q)+(q.y<hem+.05&&!isArm(q)?.004:0)+(isArm(q)?.003:0),loose,rim:.011,cuts:[p=>isArm(p)?1:p.y-hem-.032,p=>ax(p)-to+.03,...(yoke?[p=>isArm(p)?-1:p.y-CHEST-.07+.35*Math.max(0,ax(p)-.05)]:[])],slot:p=>!isArm(p)&&p.y<hem+.032||ax(p)>to-.03?SL.trim:yoke&&!isArm(p)&&p.y>CHEST+.07-.35*Math.max(0,ax(p)-.05)?SL.trim:slot,
      lines:[...lines,{f:p=>p.y-hem-.032,w:.005,slot:SL.glow,when:p=>!isArm(p)},{f:p=>ax(p)-to+.03,w:.005,slot:SL.glow,when:isArm},...(zip?[{f:p=>p.x,w:.02,slot:SL.dark,when:front},{f:p=>p.x,w:.006,slot:SL.glow,when:p=>front(p)&&p.y<NECK-.03}]:[{f:p=>ax(p)-(open+Math.max(0,p.y-CHEST)*wide)-.01,w:.007,slot:SL.glow,when:p=>front(p)&&!isArm(p)}])]});
  };
  const collar=({high=.085,flare=.032,r=.082,gap=.62,slot=SL.trim,inside=SL.dark,lit=true}={})=>sheet({nu:26,nv:5,thick:.008,at:(u,v)=>{const a=Math.PI+(u-.5)*2*(Math.PI-gap),back=.5-.5*Math.cos(a),h=(.62+.38*(1-back)*0+.38*(Math.cos(a-Math.PI)*.5+.5))*high,rr=r+flare*v*v+.004;return V(Math.sin(a)*rr*1.06,NECK-.028+.030*(Math.cos(a-Math.PI)*.5+.5)+h*v,nz+.008+Math.cos(a)*rr*.98);},bone:()=>({[ID.chest]:.7,[ID.neck]:.3}),slot:(u,v)=>lit&&v>.62&&v<.8?SL.glow:slot,inside:()=>inside,rim:()=>slot});
  // 롱코트 자락. 다리를 따라 벌어진다
  const tails=({from=HIP+.03,to=.52,slot=SL.cloth,flare=.10,gap=.34,slit=true})=>{const ring=P.filter(p=>Math.abs(p.y-from)<.02&&ax(p)<S.x+.02),rx=Math.max(...ring.map(ax))+.034,fz=Math.max(...ring.map(p=>p.z))+.03,bz=Math.min(...ring.map(p=>p.z))-.082,cz=(fz+bz)/2,rz=(fz-bz)/2;
    for(const s of slit?[1,-1]:[0]){const a0=s?(s>0?gap:Math.PI+.02):gap,a1=s?(s>0?Math.PI-.02:2*Math.PI-gap):2*Math.PI-gap;
      sheet({nu:s?14:26,nv:9,thick:.008,at:(u,v)=>{const a=a1+(a0-a1)*u,w=v*v*.6+v*.4,fl=1+flare/rx*w*1.1,wave=.010*w*Math.sin(a*7+1);return V(Math.sin(a)*(rx*fl+wave),from+(to-from)*v,cz+Math.cos(a)*(rz+flare*w*1.25+wave)+(Math.cos(a)<0?-.02*w:0));},
        bone:p=>{const d=smooth(from+.02,to-.05,p.y)*.9,l=smooth(-.07,.07,p.x);return {[ID.root]:1-d,[ID.leg_L]:d*l,[ID.leg_R]:d*(1-l)};},slot:(u,v)=>v>.9?SL.trim:v>.84&&v<.9?SL.glow:slot,inside:()=>SL.dark,rim:(u,v)=>SL.trim});}};
  // 갑옷 판: 둥근 네모로 오려 두껍게 띄운다
  const plate=({f,off=.03,slot=SL.metal,rim=.016,lines=[],loose=10})=>layer({within:Array.isArray(f)?f:[f],off,slot,rim,lines,loose});
  const pill=(c,r,k=3)=>p=>1-Math.pow(Math.pow(Math.abs((p.x-c[0])/r[0]),k)+Math.pow(Math.abs((p.y-c[1])/r[1]),k)+Math.pow(Math.abs((p.z-c[2])/r[2]),k),1/k);
  const shoulder=(s,slot=SL.metal,big=1)=>{for(const k of s==='LR'?[1,-1]:[s==='L'?1:-1]){plate({f:[p=>k*p.x-S.x-.005,p=>S.x+.105*big-k*p.x,p=>p.y-S.y+.022],off:.036,slot,lines:[{f:p=>k*p.x-S.x-.075*big,w:.006,slot:SL.glow}]});plate({f:[p=>k*p.x-S.x-.095*big,p=>S.x+.15*big-k*p.x,p=>p.y-S.y+.012],off:.028,slot:SL.dark});}};
  // 기계 팔: 검은 뼈대 위에 쇠 판, 마디마다 빛나는 고리
  const mech=s=>{const k=s==='L'?1:-1,on=p=>k*p.x,from=S.x+.055,arm=p=>p.y-HIP-.2,y=S.y,z=armZ;
    layer({within:[p=>on(p)-from,arm],off:.001,min:0,loose:2,slot:p=>on(p)>H+.07?SL.metal:SL.dark,lines:[{f:p=>on(p)-from-.02,w:.01,slot:SL.glow},{f:p=>on(p)-E+.045,w:.006,slot:SL.metal},{f:p=>on(p)-E,w:.02,slot:SL.metal},{f:p=>on(p)-E-.04,w:.006,slot:SL.glow},{f:p=>on(p)-H+.012,w:.008,slot:SL.glow},{f:p=>on(p)-H-.03,w:.006,slot:SL.metal}]});
    plate({f:[p=>on(p)-from-.035,p=>E-.06-on(p),p=>p.y-y+.018+(p.z-z)*.2],off:.011,rim:.01,loose:3,lines:[{f:p=>p.z-z,w:.004,slot:SL.dark}]});plate({f:[p=>on(p)-from-.05,p=>E-.075-on(p),p=>y-.03-p.y],off:.009,rim:.008,slot:SL.trim,loose:3});
    plate({f:[p=>on(p)-E-.055,p=>H-.035-on(p),p=>p.y-y+.012-(p.z-z)*.3],off:.013,rim:.012,loose:3,lines:[{f:p=>p.z-z-.006-(on(p)-E)*.06,w:.005,slot:SL.glow,when:p=>on(p)>E+.08&&on(p)<H-.06}]});plate({f:[p=>on(p)-E-.07,p=>H-.05-on(p),p=>y-.026-p.y],off:.009,rim:.008,slot:SL.trim,loose:3});};
  const strap=(k=1,slot=SL.leather,off=.034)=>{layer({within:[p=>S.x-.01-ax(p),p=>p.y-WAIST+.02,p=>NECK-.01-p.y,p=>.017-Math.abs(k*p.x*.82+(p.y-CHEST)*.57)],off,loose:16,slot,rim:.008});const q=probe(0,CHEST,V(0,0,1));block(q.p.add(V(0,0,off)),[.05,.04,.012],V(k*.0,0,1),SL.metal,{[ID.chest]:1});};
  const pouch=(x,y,d,slot=SL.trim,s=[.07,.075,.035])=>{const q=probe(x,y,V(0,0,d)),b={[ID.root]:.5,[ID.torso]:.5};block(q.p.add(V(0,0,d*.018)),s,q.n.setY(0).lerp(V(0,0,d),.5),slot,b);};
  const armor=({slot=SL.metal,chest=true,back=true,belly=true}={})=>{
    if(chest)plate({f:[p=>p.z-nz-.005,p=>pill([0,CHEST+.045,nz+.1],[S.x-.012,.115,.3],4)(p),p=>ax(p)-.006],off:.026,slot,loose:18,lines:[{f:p=>p.y-CHEST+.02+ax(p)*.45,w:.006,slot:SL.glow},{f:p=>p.y-CHEST-.095+ax(p)*.15,w:.005,slot:SL.dark}]});
    if(back)plate({f:[p=>nz-.02-p.z,pill([0,CHEST+.04,nz-.1],[S.x-.02,.125,.3],4)],off:.028,slot,loose:18,lines:[{f:p=>ax(p)-.045,w:.005,slot:SL.dark}]});
    if(belly)for(const [i,y]of[CHEST-.095,CHEST-.145].entries())plate({f:[p=>p.z-nz-.01,pill([0,y,nz+.1],[.1-.012*i,.021,.3],4)],off:.02,slot:SL.dark,loose:14,rim:.01});};
  const thigh=(slot=SL.metal)=>{plate({f:[p=>p.z-legZ+.01,p=>pill([p.x>0?LX+.012:-LX-.012,(HIP+K)/2+.01,legZ+.06],[.058,.115,.3],4)(p)],off:.024,slot,lines:[{f:p=>p.y-(HIP+K)/2-.05,w:.005,slot:SL.glow}]});};
  const kneePad=(slot=SL.trim,off=.03)=>plate({f:[p=>p.z-legZ,p=>pill([p.x>0?at('shin_L').x:-at('shin_L').x,K+.012,legZ+.05],[.05,.07,.3],3)(p)],off,slot,lines:[{f:p=>p.y-K-.012,w:.006,slot:SL.dark}]});
  const shin=(slot=SL.metal)=>plate({f:[p=>p.z-legZ+.02,p=>pill([p.x>0?at('foot_L').x:-at('foot_L').x,(K+A)/2-.01,legZ+.04],[.055,.135,.3],4)(p)],off:.026,slot,lines:[{f:p=>ax(p)-at('foot_L').x,w:.005,slot:SL.glow}]});
  const stripe=(y=.0)=>[{f:p=>p.z-armZ+.005-y,w:.007,slot:SL.glow,when:p=>isArm(p)&&p.y>S.y}],bars=(n,from=S.x+.1,gap=.02,w=.009,slot=SL.glow)=>Array.from({length:n},(_,i)=>({f:p=>ax(p)-from-i*gap,w,slot,when:isArm}));

  const WEAR={
    patrol(){pants({baggy:.7,pockets:1});inner({under:{hem:WAIST-.005,open:0,zip:true},neck:.018,slot:SL.shirt});sleeve(S.x+.015,H-.04,{off:.006,loose:4,slot:SL.cloth,rim:.005,lines:bars(2,E+.07,.018,.006)});jacket({hem:WAIST-.005,open:0,zip:true,to:S.x+.012,slot:SL.cloth,off:.016});armor({slot:SL.trim,belly:true});shoulder('LR',SL.trim);mech0('R');belt();pouch(.1,WAIST-.05,1);pouch(-.11,WAIST-.05,1);kneePad();boots();},
    rider(){pants({baggy:0,line:'side'});inner({under:{hem:WAIST+.02,open:.028},slot:SL.shirt});jacket({hem:WAIST+.02,open:.028,lines:[...stripe(),...bars(3,S.x+.1)],slot:SL.cloth});collar({high:.1});glove({});belt();kneePad(SL.cloth,.022);boots({high:.34});},
    scout(){pants({baggy:.9,pockets:1,line:''});inner({under:{hem:WAIST-.02,open:.03},neck:.02,slot:SL.shirt});jacket({hem:WAIST-.02,open:.03,to:S.x+.035,slot:SL.cloth,ribs:.006});collar({high:.075});mech('L');skinArm(S.x+.02,'R',E-.035);sleeve(E-.05,H-.03,{off:.007,slot:SL.trim,rim:.006,loose:4,lines:[{f:p=>ax(p)-E-.1,w:.008,slot:SL.glow}]},'R');glove({},'R');strap(1);belt();boots();},
    hacker(){pants({baggy:.3,line:'side'});inner({under:{hem:HIP+.02,open:.045,wide:.3},neck:.02,slot:SL.shirt,lines:[{f:p=>p.y-CHEST,w:.005,slot:SL.glow}]});jacket({hem:HIP+.02,open:.045,wide:.3,slot:SL.cloth,off:.018,lines:bars(2,E+.06,.03,.006)});tails({to:.60,flare:.09});collar({high:.105,flare:.04});glove({});boots();},
    dj(){pants({baggy:.6,line:'side',pockets:0});inner({under:{hem:WAIST+.045,open:.05,wide:.25},slot:SL.shirt});jacket({hem:WAIST+.045,open:.05,wide:.25,to:E-.02,slot:SL.cloth,off:.02});collar({high:.07,flare:.045});skinArm(E-.035,'LR',H-.02);glove({slot:SL.dark,band:SL.glow});belt(WAIST-.02,SL.dark);pouch(-.1,WAIST-.045,1);boots({slot:SL.trim});},
    fixer(){pants({baggy:1,pockets:1,line:''});inner({under:{hem:WAIST-.01,open:.02,zip:true},neck:0,slot:SL.shirt});jacket({hem:WAIST-.01,open:.02,zip:true,to:S.x+.03,slot:SL.cloth,ribs:.004});collar({high:.055});mech('L');mech('R');shoulder('L',SL.metal);strap(-1);belt();pouch(.1,WAIST-.05,1,SL.leather);pouch(-.1,WAIST-.05,1,SL.leather);kneePad(SL.metal);boots();},
    courier(){pants({baggy:.8,pockets:1});inner({under:{hem:WAIST-.015,open:.02,zip:true},neck:.018,slot:SL.shirt});jacket({hem:WAIST-.015,open:.02,zip:true,slot:SL.cloth,ribs:.011,off:.021,yoke:true});collar({high:.085,flare:.02});glove({});strap(1,SL.dark,.04);{const q=probe(0,CHEST+.02,V(0,0,-1));block(q.p.add(V(0,0,-.03)),[.25,.28,.1],V(0,0,-1),SL.leather,{[ID.chest]:1});block(q.p.add(V(0,.06,-.1)),[.2,.02,.008],V(0,0,-1),SL.glow,{[ID.chest]:1},0);block(q.p.add(V(0,-.11,0)),[.2,.09,.03],V(0,0,-1),SL.trim,{[ID.chest]:1});}belt();boots();},
    pop(){pants({baggy:0,line:'side',knee:false});inner({under:{hem:CHEST-.05,open:.04,wide:.3},neck:.02,slot:SL.shirt,lines:[{f:p=>p.y-CHEST+.06-ax(p)*.3,w:.006,slot:SL.glow}]});jacket({hem:CHEST-.05,open:.04,wide:.3,slot:SL.cloth,off:.024,ribs:.007,lines:[]});collar({high:.09,flare:.045,slot:SL.trim});glove({slot:SL.trim,band:SL.glow});belt(WAIST-.02,SL.trim);layer({within:[p=>K+.13-p.y,p=>p.y-K-.02],off:.011,slot:SL.trim,rim:.006,lines:[{f:p=>p.y-K-.1,w:.006,slot:SL.glow}]});boots({high:.33,slot:SL.trim,plates:false});},
    pilot(){pants({baggy:0,slot:SL.cloth});inner({under:{hem:WAIST+.01,open:0,zip:true},neck:.02,slot:SL.dark});sleeve(S.x+.015,H-.02,{off:.006,loose:4,slot:SL.cloth,rim:.005,lines:[...stripe(),{f:p=>ax(p)-E,w:.05,slot:SL.dark},{f:p=>ax(p)-S.x-.13,w:.006,slot:SL.trim}]});jacket({hem:WAIST+.01,open:0,zip:true,to:S.x+.02,slot:SL.cloth,yoke:false,off:.01,loose:10});collar({high:.045,flare:.008,gap:.25,r:.078});armor({slot:SL.cloth});shoulder('LR',SL.cloth);glove({fingers:true,slot:SL.trim,band:SL.glow});belt(WAIST-.02,SL.trim);thigh(SL.trim);kneePad(SL.trim);boots({high:.33,slot:SL.trim});},
    shadow(){pants({baggy:0,line:''});inner({under:{hem:HIP+.02,open:.04,wide:.28},neck:.02,slot:SL.shirt});jacket({hem:HIP+.02,open:.04,wide:.28,slot:SL.cloth,off:.018,lines:stripe(),to:H-.03});tails({to:.40,flare:.12});collar({high:.12,flare:.03});shoulder('R',SL.trim);glove({slot:SL.metal,band:SL.glow,fingers:true},'R');glove({},'L');belt(WAIST-.02,SL.dark);boots({high:.34});},
    // 강화 갑옷: 갑옷을 산 사람이 입는다
    exo(){pants({baggy:0,slot:SL.legs,line:''});inner({under:{hem:WAIST+.01,open:0,zip:true},neck:.02,slot:SL.dark});sleeve(S.x+.015,H-.02,{off:.005,loose:4,slot:SL.cloth,rim:.005});jacket({hem:WAIST+.01,open:0,zip:true,to:S.x+.02,slot:SL.cloth,yoke:false,off:.01,loose:10});collar({high:.06,flare:.012,gap:.3,slot:SL.metal});armor({});shoulder('LR',SL.metal,1.15);for(const s of[1,-1])plate({f:[p=>s*p.x-E-.03,p=>H-.02-s*p.x,p=>p.y-S.y+.03],off:.026,loose:3,lines:[{f:p=>p.z-armZ,w:.006,slot:SL.glow}]});glove({fingers:true,slot:SL.leather,band:SL.metal});belt(WAIST-.02,SL.leather);thigh();kneePad(SL.metal,.034);shin();boots({plates:false,slot:SL.leather});},
  };
  const mech0=s=>{glove({fingers:true},s);glove({},s==='L'?'R':'L');};
  return {names:Object.keys(WEAR),make(name){all.length=0;high.fill(0);WEAR[name]();const m={p:[],n:[],uv:[],bone:[],slot:[],tri:[]};for(const t of all){const [a,b,c]=t.v.map(v=>v.p);if(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()<1e-14)continue;for(const v of t.v){m.tri.push(m.p.length);m.p.push(v.p.clone());m.n.push(v.n);m.uv.push(null);m.bone.push(v.bone);m.slot.push(t.slot);}}return finish(m);}};
}
