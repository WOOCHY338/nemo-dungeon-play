// sign-kit.js — 간판 한 장을 그리는 도구. 색, 높이, 불빛을 따로 그린 다음 빛을 계산해 한 장으로 굽는다.
// 높이에서 모서리의 빛과 그늘이, 불빛 그림에서 둘레로 번지는 빛이 나온다. 마지막에 먼지, 빗물 자국, 긁힘을 얹는다.
export const rnd=seed=>()=>(seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff)/0x7fffffff;
const layer=(w,h,fill)=>{const c=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});if(fill){c.fillStyle=fill;c.fillRect(0,0,w,h);}c.textAlign='center';c.textBaseline='middle';c.lineJoin=c.lineCap='round';return c;};
const grey=k=>{k=Math.round(Math.max(0,Math.min(1,k))*255);return `rgb(${k},${k},${k})`;};
export const mix=(a,b,k)=>{const p=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),A=p(a),B=p(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('');};
export class Sign{
  constructor(w,h,seed=1){Object.assign(this,{w,h,seed});this.a=layer(w,h,'#14161c');this.z=layer(w,h,'#000');this.e=layer(w,h,'#000');this.grime=1;}
  // 세 겹에 같은 모양을 그린다. o: {c 색, z 높이, e 불빛}
  on(o,f){for(const [k,c]of[['a',this.a],['z',this.z],['e',this.e]]){const v=k==='a'?o.c:k==='z'?o.z:o.e;if(v==null)continue;c.save();const s=k==='z'?grey(v):v;c.fillStyle=c.strokeStyle=s;f(c,k);c.restore();}return this;}
  rect(x,y,w,h,r,o){return this.on(o,c=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fill();});}
  ring(x,y,w,h,r,t,o){return this.on(o,c=>{c.lineWidth=t;c.beginPath();c.roundRect(x,y,w,h,r);c.stroke();});}
  disc(x,y,r,o){return this.on(o,c=>{c.beginPath();c.arc(x,y,r,0,7);c.fill();});}
  font(c,font,size,o={}){c.font=`${size}px "${font}"`;c.letterSpacing=(o.gap??0)+'px';}
  // 너비에 맞는 글자 크기
  fit(s,font,size,max,o={}){this.font(this.a,font,size,o);const w=this.a.measureText(s).width;return w>max?size*max/w:size;}
  put(c,s,x,y,o,f){c.translate(x,y);if(o.slant)c.transform(1,0,-o.slant,1,0,0);if(o.turn)c.rotate(o.turn);if(o.sx)c.scale(o.sx,1);f(c,s);}
  text(s,x,y,font,size,o){return this.on(o,c=>{this.font(c,font,size,o);this.put(c,s,x,y,o,()=>{if(o.line){c.lineWidth=o.line;c.strokeText(s,0,0);}if(!o.hollow)c.fillText(s,0,0);});});}
  // 네온관: 벽에서 떠 있는 유리관. 가운데는 거의 희고 가장자리는 색이 짙다.
  tube(color,t,f,o={}){
    this.on({c:'#0a0b10',z:.5},c=>{c.lineWidth=t*1.1;f(c);});
    this.on({e:mix(color,'#000000',o.off?.82:.06)},c=>{c.lineWidth=t;f(c);});if(!o.off)this.on({e:mix(color,'#ffffff',.72)},c=>{c.lineWidth=t*.42;f(c);});
    return this;
  }
  neon(s,x,y,font,size,color,t=5,o={}){const f=c=>{this.font(c,font,size,o);this.put(c,s,x,y,o,()=>c.strokeText(s,0,0));};return this.tube(color,t,f,o);}
  // 가는 글꼴은 글자 줄기가 그대로 관이 된다
  script(s,x,y,font,size,color,t=3,o={}){const f=w=>c=>{this.font(c,font,size,o);this.put(c,s,x,y,o,()=>{if(w>0){c.lineWidth=w;c.strokeText(s,0,0);}c.fillText(s,0,0);});};this.on({c:'#0a0b10',z:.5},f(t+2));this.on({e:mix(color,'#000000',.04)},f(t));return this.on({e:mix(color,'#ffffff',.7)},c=>{c.globalAlpha=.9;f(0)(c);});}
  // 입체 글자: 옆면이 보이게 깊이만큼 겹쳐 그리고 앞판에 불을 켠다
  channel(s,x,y,font,size,face,o={}){
    const d=o.deep??9,side=o.side??'#1b1d26';for(let i=d;i>0;i--)this.text(s,x+i*.55,y+i,font,size,{...o,c:mix(side,'#000000',.35*i/d),z:.35+.25*(1-i/d),line:o.rim??5,e:'#000000'});
    this.text(s,x,y,font,size,{...o,c:o.trim??'#aeb4c2',z:.86,line:o.rim??5,e:'#000000'});
    return this.text(s,x,y,font,size,{...o,c:mix(face,'#000000',.3),z:.8,line:0,e:o.dark?null:mix(face,'#ffffff',o.hot??.18)});
  }
  // 속에 등이 든 아크릴 판. 형광등 자리가 조금 더 밝다.
  box(x,y,w,h,r,color,o={}){
    this.rect(x-7,y-7,w+14,h+14,r+6,{c:o.frame??'#6d7380',z:.5,e:'#000000'}).rect(x,y,w,h,r,{c:mix(color,'#000000',.5),z:.42});
    this.e.save();this.e.beginPath();this.e.roundRect(x,y,w,h,r);this.e.clip();this.e.fillStyle=mix(color,'#000000',o.dim??.18);this.e.fillRect(x,y,w,h);const n=o.lamps??3,tall=h>w;for(let i=0;i<n;i++){const u=(i+.5)/n,g=tall?this.e.createLinearGradient(x+w*(u-.5/n),0,x+w*(u+.5/n),0):this.e.createLinearGradient(0,y+h*(u-.5/n),0,y+h*(u+.5/n)),l=mix(color,'#ffffff',.16);g.addColorStop(0,l+'00');g.addColorStop(.5,l+'b0');g.addColorStop(1,l+'00');this.e.fillStyle=g;this.e.fillRect(x,y,w,h);}this.e.restore();return this;
  }
  // 아크릴에 인쇄한 그림. 뒤의 불빛이 비친다.
  print(f){for(const c of[this.a,this.e]){c.save();f(c);c.restore();}return this;}
  bolts(pad=16,r=4){for(const x of[pad,this.w-pad])for(const y of[pad,this.h-pad])this.disc(x,y,r,{c:'#8a8f9c',z:.9}).disc(x,y,r*.4,{c:'#2c2f38',z:.6});return this;}
  // 작은 전구 줄
  bulbs(x0,y0,x1,y1,n,color,r=4){for(let i=0;i<n;i++){const k=n>1?i/(n-1):0,x=x0+(x1-x0)*k,y=y0+(y1-y0)*k;this.disc(x,y,r*1.5,{c:'#2a2c36',z:.6}).disc(x,y,r,{c:color,z:.9,e:i%7===5?mix(color,'#000000',.75):mix(color,'#ffffff',.45)});}return this;}
  planks(color,n,o={}){const r=rnd(this.seed*7+3),up=this.h>this.w,S=up?this.w:this.h,L=up?this.h:this.w;for(let i=0;i<n;i++){const t=S/n,c=mix(color,'#000000',r()*.28);this.rect(up?i*t:0,up?0:i*t,up?t-2:L,up?L:t-2,2,{c,z:.3+r()*.04});for(let k=0;k<46;k++){const q=i*t+r()*t,l=L*(.1+r()*.5),s=r()*(L-l);this.on({c:mix(c,r()<.5?'#000000':'#ffffff',.1+.16*r())},x=>{x.globalAlpha=.5;up?x.fillRect(q,s,1+r(),l):x.fillRect(s,q,l,1+r());});}}return this;}
  // 빛을 계산해 굽는다
  bake(){
    const {w,h}=this,N=w*h,read=(c,blur)=>{let s=c;if(blur){s=layer(w,h);s.filter=`blur(${blur}px)`;s.drawImage(c.canvas,0,0);}return s.getImageData(0,0,w,h).data;};
    const A=read(this.a),Z=read(this.z,1.3),Z2=read(this.z,11),E=read(this.e,.6),E1=read(this.e,9),E2=read(this.e,30),E3=read(this.e,80),out=new ImageData(w,h),o=out.data,r=rnd(this.seed*97+11);
    // 얼룩 무늬: 크기가 다른 점 그림을 겹친 것과 아래로 길게 늘인 것
    const noise=(cw,ch)=>{const s=layer(cw,ch),d=s.createImageData(cw,ch);for(let i=0;i<cw*ch*4;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=r()*255;d.data[i+3]=255;}s.putImageData(d,0,0);const t=layer(w,h);t.imageSmoothingQuality='high';t.drawImage(s.canvas,0,0,w,h);return t.getImageData(0,0,w,h).data;};
    const n1=noise(Math.ceil(w/70),Math.ceil(h/70)),n2=noise(Math.ceil(w/17),Math.ceil(h/17)),n3=noise(Math.ceil(w/3),Math.ceil(h/3)),st=noise(Math.ceil(w/7),Math.max(2,Math.ceil(h/190)));
    const lin=v=>(v/255)**2.2,L=[-.42,-.72,.55];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,l=(y*w+Math.max(0,x-1))*4,q=(y*w+Math.min(w-1,x+1))*4,u=(Math.max(0,y-1)*w+x)*4,d=(Math.min(h-1,y+1)*w+x)*4;
      let nx=(Z[l]-Z[q])*.055,ny=(Z[u]-Z[d])*.055,nz=1;const m=1/Math.hypot(nx,ny,1);nx*=m;ny*=m;nz*=m;const cave=Math.max(0,Z2[i]-Z[i])/255,ridge=Math.max(0,Z[i]-Z2[i])/255;
      const big=n1[i]/255,mid=n2[i]/255,fine=n3[i]/255,run=st[i]/255,g=this.grime,key=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]),spec=Math.max(0,nx*-.25+ny*-.45+nz*.86)**38;
      let dirt=1-g*(.34*Math.max(0,big*.5+mid*.5-.42)*2+.3*Math.max(0,run-.55)*2*(y/h)+.14*(fine-.5)+cave*1.5);dirt=Math.max(.25,dirt);const rust=g*Math.max(0,big*.4+mid*.35+run*.35-.68)*2.2,wear=g*ridge*Math.max(0,mid+fine*.5-.95)*1.2;
      const lit=(.15+.5*key)*(1-.8*Math.min(1,cave*1.7)),soil=1-g*.16*Math.max(0,big+mid*.5-.7);
      const lum=lin(Math.max(E[i],E[i+1],E[i+2]));for(let k=0;k<3;k++){const a=Math.min(1,lin(A[i+k])*(1-rust)+[.16,.06,.025][k]*rust+wear*.25),e=lin(E[i+k]),s=lin(E1[i+k])*.55+lin(E2[i+k])*.9+lin(E3[i+k])*1.2;
        const dark=(1-Math.min(1,lum*2.4)),v=a*dirt*(lit*[.86,.92,1.1][k]+s*1.5)*(.25+.75*dark)+spec*.05*dirt+e*.84*soil+(lin(E1[i+k])*.16+lin(E2[i+k])*.13)*dark;o[i+k]=255*Math.min(1,v)**(1/2.2);}o[i+3]=255;}
    const c=layer(w,h);c.putImageData(out,0,0);return c.canvas;
  }
}
