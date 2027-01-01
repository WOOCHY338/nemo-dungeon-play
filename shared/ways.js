// ways.js — 길 하나를 만들고 재는 도구. 큰길(roads.js), 하늘 고속도로(highway.js), 라이트 시티의 거리(light-city.js)가 같이 쓴다.
// 꺾이는 자리를 둥글게 편 점들로 바꾼다. 굽은 곳은 2칸마다 점을 찍는다.
export function curve(corners,closed=false){
 const out=[],n=corners.length,put=(x,z)=>{const l=out[out.length-1];if(!l||Math.hypot(l.x-x,l.z-z)>.01)out.push({x,z});};
 for(let i=0;i<n;i++){
  const [x,z,r]=corners[i];if(!closed&&(i===0||i===n-1)){put(x,z);continue;}
  const a=corners[(i+n-1)%n],b=corners[(i+1)%n],la=Math.hypot(x-a[0],z-a[1]),lb=Math.hypot(b[0]-x,b[1]-z),ax=(x-a[0])/la,az=(z-a[1])/la,bx=(b[0]-x)/lb,bz=(b[1]-z)/lb;
  const turn=Math.atan2(ax*bz-az*bx,ax*bx+az*bz),t=r*Math.tan(Math.abs(turn)/2);if(Math.abs(turn)<.01){put(x,z);continue;}
  const s=Math.sign(turn),cx=x-ax*t-az*r*s,cz=z-az*t+ax*r*s,from=Math.atan2(z-az*t-cz,x-ax*t-cx),k=Math.max(2,Math.ceil(Math.abs(turn)*r/2));
  for(let j=0;j<=k;j++)put(cx+Math.cos(from+turn*j/k)*r,cz+Math.sin(from+turn*j/k)*r);
 }
 if(closed){const a=out[0],b=out[out.length-1];if(Math.hypot(a.x-b.x,a.z-b.z)<.01)out.pop();out.push({...a});}return out;
}
// 길 하나. height는 바닥 블록의 높이라서 서는 높이는 +1이고, smooth는 같은 높이를 계단 없이 이은 것이다.
export function makeWay({corners,steps,half,closed=false,...rest}){
 const points=curve(corners,closed),at=[0];for(let i=1;i<points.length;i++)at.push(at[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
 const length=at[at.length-1],n=Math.ceil(length*2)+2,raw=new Float32Array(n);let y=steps[0];for(let i=0,k=1;i<n;i++){while(k<steps.length&&Math.abs(steps[k])<=i/2){y+=Math.sign(steps[k]);k++;}raw[i]=y;}
 // 계단을 앞뒤로 고르게 펴서 매끈한 비탈로 만든다. 길의 끝은 이어지는 도시나 다른 길의 높이를 지켜야 하므로 펴는 폭을 줄인다.
 const last=Math.floor(length*2),pick=(l,i)=>l[closed?((i%last)+last)%last:Math.max(0,Math.min(last,i))],flat=(l,r)=>l.map((_,i)=>{const q=closed?r:Math.max(0,Math.min(r,i,last-i));let sum=0;for(let k=-q;k<=q;k++)sum+=pick(l,i+k)*(Math.abs(k)===q&&q?.5:1);return sum/(q*2||1);}),slope=flat(flat(raw,8),3);
 const smooth=s=>{const i=Math.max(0,Math.min(last,s*2)),a=Math.floor(i),k=i-a;return slope[a]+(slope[Math.min(last,a+1)]-slope[a])*k;};
 // 부딪히는 블록은 늘 비탈보다 낮거나 같다. 그래야 위에 덮은 매끈한 노면을 뚫고 나오지 않는다.
 const heights=new Int16Array(Math.ceil(length)+2);for(let s=0;s<heights.length;s++){let low=Infinity;for(let q=-3;q<=3;q++)low=Math.min(low,pick(slope,s*2+q));heights[s]=Math.floor(low+.02);}
 return Object.freeze({...rest,half,closed,points,at,length,smooth,height:s=>heights[Math.max(0,Math.min(heights.length-1,Math.round(s)))]});
}
// 길 위 s 자리. y는 서는 높이. out을 주면 새 객체를 만들지 않는다.
export function alongWay(w,s,out={x:0,y:0,z:0,yaw:0}){
 s=w.closed?((s%w.length)+w.length)%w.length:Math.max(0,Math.min(w.length,s));let a=0,b=w.at.length-1;while(b-a>1){const m=(a+b)>>1;if(w.at[m]<=s)a=m;else b=m;}
 const p=w.points[a],q=w.points[b],k=(s-w.at[a])/(w.at[b]-w.at[a]);out.x=p.x+(q.x-p.x)*k;out.z=p.z+(q.z-p.z)*k;out.y=w.height(s)+1;out.yaw=Math.atan2(p.x-q.x,p.z-q.z);return out;
}
// 여러 길에서 가까운 자리를 빨리 찾는 표. far칸보다 멀면 못 찾을 수 있다.
const BIN=32;
export class Net{
 constructor(ways,far){this.ways=ways;this.bins=new Map();ways.forEach((w,n)=>{for(let i=1;i<w.points.length;i++){const a=w.points[i-1],b=w.points[i],seg={n,x:a.x,z:a.z,ex:b.x-a.x,ez:b.z-a.z,len:w.at[i]-w.at[i-1],s:w.at[i-1]};
  for(let x=Math.floor((Math.min(a.x,b.x)-far)/BIN);x<=Math.floor((Math.max(a.x,b.x)+far)/BIN);x++)for(let z=Math.floor((Math.min(a.z,b.z)-far)/BIN);z<=Math.floor((Math.max(a.z,b.z)+far)/BIN);z++){const k=x*4096+z,l=this.bins.get(k);if(l)l.push(seg);else this.bins.set(k,[seg]);}}});}
 near(x,z){return this.bins.get(Math.floor(x/BIN)*4096+Math.floor(z/BIN))??[];}
 distance(x,z){let best=Infinity;for(const g of this.near(x,z)){const u=Math.max(0,Math.min(1,((x-g.x)*g.ex+(z-g.z)*g.ez)/(g.len*g.len))),dx=x-g.x-g.ex*u,dz=z-g.z-g.ez*u;if(dx*dx+dz*dz<best*best*1.0001)best=Math.min(best,Math.hypot(dx,dz));}return best;}
 // 길마다 가장 가까운 자리 {way, d: 가운데까지, s: 길을 따라 잰 거리, v: 오른쪽이 +, y: 바닥 높이}. reach보다 먼 길은 뺀다.
 hits(x,z,reach=Infinity){
  const out=[],over=reach*reach*1.0001; // 먼 길은 곱셈만으로 먼저 거른다
  for(const g of this.near(x,z)){const u=Math.max(0,Math.min(1,((x-g.x)*g.ex+(z-g.z)*g.ez)/(g.len*g.len))),dx=x-g.x-g.ex*u,dz=z-g.z-g.ez*u;if(dx*dx+dz*dz>over)continue;const d=Math.hypot(dx,dz);if(d>reach)continue;
   let h=out.find(o=>o.n===g.n);if(!h)out.push(h={n:g.n,way:this.ways[g.n],d:Infinity});if(d<h.d){h.d=d;h.s=g.s+u*g.len;h.v=(g.ex*dz-g.ez*dx)/g.len;}}
  for(const h of out)h.y=h.way.height(h.s);return out.sort((a,b)=>a.d-b.d);
 }
}
