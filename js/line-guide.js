// line-guide.js — 화면 위의 노선 띠: 지금 여기, 다음 역, 남은 초. 역 안이나 기차 안에 있을 때만 보인다.
import { LINES,STATIONS,trainAt,waitFor,stationOf } from '../shared/rail.js';
import { PASSES,passing } from '../shared/vehicles.js';
import { stationCell,inHall } from './station-blocks.js';
const time=s=>s<60?`${s}초`:`${Math.floor(s/60)}분 ${s%60}초`;
// 서 있는 역. 승강장이나 역 건물 안이 아니면 null
export function stationAt(p){
 for(const s of STATIONS){const [A,B]=stationCell(s,Math.floor(p.x),Math.floor(p.z));if(Math.abs(p.y-s.platform)<4&&Math.abs(A+.5)<=20&&B>=1&&B<=22||s.ground&&Math.abs(p.y-s.ground)<4&&inHall(s,A,B))return s;}
 return null;
}
// 띠에 쓸 말. 보여 줄 것이 없으면 null. at은 첫 역에서 다음 역까지 얼마나 갔는지(0~1)다.
export function guideOf(body,clock){
 if(body.ride==='train'){
  const t=trainAt(clock,body.train),here=stationOf(t.station||t.from),next=stationOf(t.next),left=Math.ceil(t.left),other=stationOf((t.station?here:next).transfer);
  return {line:t.line,first:here.id,at:t.station?0:1-t.left/t.total,title:t.station?`이번 역 ${here.name}`:`다음 역 ${next.name}`,note:(t.station?`${left}초 뒤 출발`:`${time(left)} 뒤 도착`)+(other?` · ${LINES[other.line].name}으로 갈아타는 역`:'')};
 }
 if(passing(body.ride)&&PASSES[body.train].kind==='lift'){const p=PASSES[body.train];return {line:p.station.line,first:p.station.id,at:0,title:`${p.station.name}역`,note:p.text.replace(/기$/,'는 중')};}
 if(body.ride&&body.ride!=='gate')return null;const s=stationAt(body.pos);if(!s)return null;
 const l=LINES[s.line],to=stationOf(l.stops[(l.stops.indexOf(s.id)+1)%l.stops.length]),wait=Math.ceil(waitFor(clock,s.id));
 return {line:s.line,first:s.id,at:0,title:`지금 여기 ${s.name}역`,note:`${to.name} 방면 · `+(wait?`다음 열차 ${time(wait)}`:'열차가 와 있어요')};
}
export class LineGuide{
 constructor(root){this.root=root;this.key='';root.innerHTML='<div class="line-head"><b></b><strong></strong><span></span></div><div class="line-track"><ol></ol><i aria-hidden="true"></i></div>';[this.name,this.title,this.note]=root.querySelectorAll('b,strong,span');this.list=root.querySelector('ol');this.dot=root.querySelector('i');}
 update(body,clock,hide=false){
  const g=hide?null:guideOf(body,clock);this.root.hidden=!g;if(!g)return;const l=LINES[g.line],n=l.stops.length,key=g.line+'.'+g.first;
  if(key!==this.key){this.key=key;this.root.style.setProperty('--line',l.color);this.name.textContent=l.name;const from=l.stops.indexOf(g.first);
   this.list.replaceChildren(...l.stops.map((_,i)=>{const s=stationOf(l.stops[(from+i)%n]),li=document.createElement('li');li.textContent=s.name;if(s.transfer)li.className='swap';return li;}));}
  if(this.title.textContent!==g.title)this.title.textContent=g.title;if(this.note.textContent!==g.note)this.note.textContent=g.note;this.dot.style.left=((.5+Math.max(0,Math.min(1,g.at)))/n*100).toFixed(2)+'%';
 }
}
