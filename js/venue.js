// venue.js — 라이트 시티 건물 안에서 여는 창의 내용. 창 자체는 shop.js가 띄우고, 되는지 안 되는지는 규칙(city-rules.js)이 정한다.
import { venueOf } from '../shared/light-venues.js';
import { IMPLANTS,IMPLANT_COST,IMPLANT_MAX,TREATS,REST,PETS,PAINTS,PAINT_COST,GOLD_PAINT,GAMES,GAME_MAX } from '../shared/city-life.js';
import { play } from './arcade.js';
const chips=n=>`네온칩 ${n}개`,coin=n=>n.toLocaleString('ko-KR')+'크레딧',el=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
const TALK={arcade:['점원 도트','칩을 모아 오면 반려 로봇으로 바꿔 줄게.'],bar:['바텐더 루','전부 탄산이야. 마시면 몇 분 동안 힘이 솟지.'],clinic:['의사 핀','아프지 않아. 한 번 바꾸면 계속 남아.'],ramen:['주인 소라','국물은 하루 종일 끓였어. 든든히 먹고 가.'],garage:['정비사 볼트','어떤 색으로 칠해 줄까? 한 번 산 색은 언제든 다시 써.'],hotel:['지배인 뭉게','푹 자고 나면 배우는 것도 빨라진답니다.']};
const act=(ui,value,msg,sound='buy')=>ui.action('city',value,msg,sound);
const menu=(ui,p,at)=>Object.entries(TREATS).filter(([,t])=>t.at===at).map(([id,t])=>ui.row(t.name,[t.note],ui.button(id,`${coin(t.price)}에 ${at==='bar'?'마시기':'먹기'}`,t.name,p.gold>=t.price,()=>act(ui,{do:'treat',id},`${t.name}, 맛있어요. ${t.note}`,'potion'))));
const ROWS={
  bar:(ui,p)=>menu(ui,p,'bar'),ramen:(ui,p)=>menu(ui,p,'ramen'),
  clinic:(ui,p)=>Object.entries(IMPLANTS).map(([id,m])=>{const n=p.city.implants[id],cost=IMPLANT_COST[n],k=i=>Math.round(m.gain*i*100);return ui.row(`${m.name} ${n}/${IMPLANT_MAX}단계`,[n?`지금 ${m.effect(k(n))}`:m.effect(k(1)),n&&n<IMPLANT_MAX?`다음 단계 ${m.effect(k(n+1))}`:''],ui.button(id,n>=IMPLANT_MAX?'끝까지 올렸어요':`${chips(cost)}로 시술`,`${m.name} 시술`,n<IMPLANT_MAX&&p.city.chips>=cost,()=>act(ui,{do:'implant',id},`${m.name} ${n+1}단계. ${m.effect(k(n+1))}`,'upgrade')));}),
  arcade:(ui,p)=>Object.entries(PETS).map(([id,t])=>{const mine=p.city.pets.includes(id),on=p.city.pet===id;return ui.row(t.name,[on?'지금 따라다니고 있어요':mine?'부르면 옆에서 따라다녀요':'한 번 바꾸면 계속 함께해요'],ui.button(id,on?'쉬게 하기':mine?'부르기':`${chips(t.price)}로 바꾸기`,t.name,mine||p.city.chips>=t.price,()=>act(ui,on?{do:'pet',id:''}:{do:'buy-pet',id},on?`${t.name}은 쉬고 있어요.`.replace('이은','이는').replace('어은','어는'):`${t.name}가 따라와요.`.replace('론가','론이'))));}),
  garage:(ui,p)=>['bike','car'].flatMap(ride=>[el('h3',{textContent:ride==='bike'?'오토바이':'하늘 차'}),el('div',{className:'paints'},...PAINTS.map(([name,hex],i)=>{const mine=p.city.paints[i],on=p.city.paint[ride]===i,shut=i===GOLD_PAINT&&!mine,b=ui.button(ride+i,on?'칠했어요':mine?name:shut?'조각 30개':`${name}, 칩 ${PAINT_COST}`,`${name} 칠하기`,!on&&(mine||!shut&&p.city.chips>=PAINT_COST),()=>act(ui,{do:'paint',id:[ride,i]},`${name} 색으로 칠했어요.`,'upgrade'));b.prepend(el('i',{style:`background:#${hex.toString(16).padStart(6,'0')}`,ariaHidden:'true'}));return b;}))]),
};
// 가게 창
export function counter(spot){const v=venueOf(spot.venue),[keeper,talk]=TALK[v.id];return {name:v.name,keeper,talk,chips:true,key:p=>[p.city,p.gold],rows:ROWS[v.id]};}
// 맡기는 일을 설명하고 물어보는 창
export function offer(spot,{title,text,go,run}){const v=venueOf(spot.venue);return {name:v.name,keeper:title,talk:text,chips:true,key:()=>[],rows:ui=>[(()=>{const b=el('button',{type:'button',className:'primary wide',textContent:go});b.onclick=()=>run(ui);return b;})()]};}
// 오락기와 무대. 점수는 규칙이 칩으로 바꿔 준다.
export function machine(spot,{sound,send}){
  const v=venueOf(spot.venue),g=GAMES[spot.game];let game=null,ui=null;
  const again=el('button',{type:'button',className:'primary wide',textContent:'한 번 더',hidden:true}),box=el('div',{className:'arcade-box'}),start=()=>{game?.stop();again.hidden=true;ui?.note('');game=play(spot.game,{sound,onEnd:score=>{again.hidden=false;again.focus({preventScroll:true});send(spot.game,score,r=>ui?.note(`${score}${g.best}. ${r.pay?`네온칩 ${r.pay}개를 받았어요.`:'조금만 더 하면 칩을 받아요.'}${r.best&&score?' 최고 기록이에요.':''}`));}});box.replaceChildren(game.canvas);};again.onclick=start;
  return {name:g.name,keeper:v.name,talk:`점수에 따라 네온칩을 한 판에 ${GAME_MAX}개까지 줘요.`,plain:true,chips:true,wide:true,key:()=>[],rows:u=>{ui=u;if(!game)start();return [box,again];},stop:()=>{game?.stop();game=null;}};
}
export const REST_TEXT=`${coin(REST.price)}에 자고 나면 체력이 가득 차고, 10분 동안 경험치를 20% 더 얻어요. 밤과 낮도 바뀌어요.`;
