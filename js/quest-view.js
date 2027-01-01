// quest-view.js — 길라잡이: 화면의 할 일 카드, 할 일 창(큰 이야기와 부탁), 갈 곳에 서는 빛기둥. 무엇을 할지는 shared/quests.js가 정한다.
import * as T from '../lib/three.module.js';
import { FAVORS,favorOf,favorCount,favorDone,favorOpen,favorTarget,mainQuest } from '../shared/quests.js';
import { SCENES,SCENES2,zeroJoined } from '../shared/story.js';
import { reducedMotion } from './effects.js';
const $=id=>document.getElementById(id),PIN='nd-pin-v1',el=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
export class QuestView{
  constructor({scene,action,onClose,onMap}){
    Object.assign(this,{action,onMap});this.key='';this.pin='';try{this.pin=localStorage.getItem(PIN)??'';}catch{}
    $('quests').addEventListener('close',onClose);$('close-quests').onclick=()=>this.close();
    const g=new T.CylinderGeometry(1,1,1,20,1,true).translate(0,.5,0);
    this.beam=new T.Mesh(g,new T.ShaderMaterial({uniforms:{uTime:{value:0},uFade:{value:1}},vertexShader:'varying vec2 vUv;varying float vF;void main(){vUv=uv;vec3 n=normalize(normalMatrix*normal),e=normalize((modelViewMatrix*vec4(position,1.0)).xyz);vF=abs(dot(n,e));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 vUv;varying float vF;uniform float uTime,uFade;void main(){float a=pow(1.0-vUv.y,2.2),line=.7+.3*smoothstep(.3,.5,abs(fract(vUv.y*16.0-uTime*.7)-.5));gl_FragColor=vec4(1.0,.74,.16,a*line*.6*vF*vF*uFade);\n#include <colorspace_fragment>\n}',transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));
    this.ring=new T.Mesh(new T.RingGeometry(1.5,1.85,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffc62e,transparent:true,opacity:.8,depthWrite:false,toneMapped:false,fog:false}));this.beam.frustumCulled=false;this.beam.renderOrder=5;this.beam.visible=this.ring.visible=false;scene.add(this.beam,this.ring);
  }
  get open(){return $('quests').open;}
  close(){if(this.open)$('quests').close();}
  show(self){this.key='';$('quests').showModal();this.draw(self);}
  // 길을 알려 달라고 고른 부탁. 다 했거나 아직 못 맡으면 없는 것과 같다.
  pinned(p){const f=favorOf(this.pin);return f&&favorOpen(f,p)&&!favorDone(f,p)?f:null;}
  choose(id){this.pin=id;try{localStorage.setItem(PIN,id);}catch{}this.key='';}
  // 화면 오른쪽 위 카드의 글
  card(goal,distance){
    $('objective-title').textContent=goal.title??'';$('objective-title').hidden=!goal.title;
    $('objective-text').textContent=goal.text+(distance===null?'':` (${distance>=1000?(distance/1000).toFixed(1)+'km':Math.round(distance)+'m'})`);
  }
  // 갈 곳의 빛기둥. 아주 가까우면 흐려져서 앞을 가리지 않는다.
  point(target,eye,time){
    const on=!!target&&Number.isFinite(target.y);this.beam.visible=this.ring.visible=on;if(!on)return;const d=Math.hypot(target.x-eye.x,target.z-eye.z),t=reducedMotion()?0:time,u=this.beam.material.uniforms;
    u.uTime.value=t;u.uFade.value=Math.max(0,Math.min(1,(d-9)/14));const wide=.55+Math.min(2.4,d*.012);this.beam.position.set(target.x,target.y,target.z);this.beam.scale.set(wide,90,wide);
    this.ring.position.set(target.x,target.y+.12,target.z);this.ring.scale.setScalar(1+.14*Math.sin(t*3));this.ring.visible=d<60;
  }
  draw(self){
    if(!this.open)return;const p=self.progress,q=mainQuest(p,self.body.pos,self.place.region),pin=this.pinned(p),key=JSON.stringify([q.title,q.text,q.done,p.favors,p.found,p.partner,pin?.id,zeroJoined(p)]);if(key===this.key)return;this.key=key;
    const bar=(n,all)=>el('div',{className:'quest-bar'},el('i',{style:`width:${Math.round(n/all*100)}%`})),focus=document.activeElement?.dataset?.key;
    const tell=(id,text,press,ready=true)=>{const b=el('button',{type:'button',textContent:text,disabled:!ready,onclick:press});b.dataset.key=id;return b;};
    const main=el('section',{className:'quest-main'},el('span',{className:'quest-part',textContent:q.part}),el('strong',{textContent:q.title}),el('p',{textContent:q.text}),...(q.note?[el('p',{className:'help',textContent:q.note})]:[]),bar(q.done,q.all),
      el('div',{className:'quest-buttons'},el('span',{textContent:`${q.done}/${q.all}`}),...(pin?[tell('main','이야기 길 찾기',()=>{this.choose('');this.draw(self);})]:[]),tell('map','지도에서 보기',()=>{this.close();this.onMap();})));
    const open=FAVORS.filter(f=>favorOpen(f,p)),live=open.filter(f=>!favorDone(f,p)),done=FAVORS.filter(f=>favorDone(f,p)).length;
    const rows=live.map(f=>{const n=favorCount(f,p),on=pin===f;return el('div',{className:'quest-row'+(on?' on':'')},el('div',{},el('strong',{textContent:f.title}),el('span',{textContent:`${f.who}: “${f.text}”`}),el('span',{textContent:`${n}/${f.need}, 보답 ${f.reward.gold.toLocaleString('ko-KR')}크레딧과 경험치 ${f.reward.xp}`}),bar(n,f.need)),tell(f.id,on?'그만 찾기':'길 찾기',()=>{this.choose(on?'':f.id);this.draw(self);}));});
    const list=[main,el('h3',{textContent:'부탁'}),el('p',{className:'help',textContent:`마을을 찾으면 부탁이 생기고, 다 하면 그 자리에서 보답을 받아요. 지금까지 ${done}개를 들어줬어요.`}),...(rows.length?rows:[el('p',{textContent:open.length===FAVORS.length?'부탁을 모두 들어줬어요.':'맡은 부탁이 없어요. 새 마을을 찾아보세요.'})])];
    if(zeroJoined(p))list.push(el('h3',{textContent:'동료'}),el('div',{className:'quest-row'},el('div',{},el('strong',{textContent:'제로'}),el('span',{textContent:p.partner?'함께 다니며 싸워요':'숙소에서 쉬고 있어요'})),tell('partner',p.partner?'쉬게 하기':'같이 가기',()=>this.action('partner',!p.partner))));
    $('quest-list').replaceChildren(...list);if(focus)$('quest-list').querySelector(`[data-key="${focus}"]`)?.focus();
  }
}
// 부탁의 길잡이를 카드에 맞춘 모양으로 바꾼다
export const favorGoal=(f,p,pos)=>({title:f.title,text:`${f.text} ${favorCount(f,p)}/${f.need}`,target:favorTarget(f,p,pos)??undefined});
