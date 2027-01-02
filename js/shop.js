// shop.js — 도시의 가게 창. 무기고에서는 무기를 사고팔고 올리고, 제트 모터스에서는 탈것을 등급별로 사고 고르며, 암시장에서는 부품을 팔고 회복약과 방어구를 산다.
// 값과 되는지 안 되는지는 규칙(solo-game.js)이 정하고 여기서는 보여 주고 부탁만 한다.
import { WEAPONS,WEAPON_NAMES,WEAPON_PRICE,LOOT,sellPrice,lootValue,owns } from '../shared/arms.js';
import { RIDES } from '../shared/vehicles.js';
import { config,MAX_TIER } from '../shared/balance-config.js';
import { stats } from '../shared/stats.js';
import { offerFor,GEAR_NAMES,WEAPON_NOTES } from './hud.js';
import { josa,toward } from './words.js';
const $=id=>document.getElementById(id),won=n=>n.toLocaleString('ko-KR')+'크레딧';
const el=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
const HELLO={smith:'도끼, 창, 망치 다 있어. 쓰던 무기는 들인 돈의 절반을 줄게.',store:'몬스터가 떨어뜨린 부품은 내가 다 사. 회복약은 세 개까지 들고 다닐 수 있어.',rides:'비쌀수록 빨라. 처음이면 일반부터 몰아 봐. 산 탈것은 언제든 다시 골라 탈 수 있어.'};
const RIDE_NOTES={bike:'땅과 물 위를 달려요. V를 눌러 타요.',car:'하늘을 날고, 타는 동안 몬스터에게 맞지 않아요. G를 눌러 타요. 먼바다에서는 포도 쏠 수 있어요.',boat:'물 위를 달리며 바다 몬스터에게 포를 쏴요. 물가에서 B를 눌러 타요.',sub:'물속을 다녀서 위에서 오는 공격을 피하기 쉬워요. 물가에서 N을 눌러 타요.'},RIDE_KEYS={bike:'V를',car:'G를',boat:'물가에서 B를',sub:'물가에서 N을'},KMH=9; // 화면의 속도계와 같은 곱
const TOP=Math.max(...Object.values(RIDES).flatMap(r=>r.grades.map(g=>g.boost)));
export class Shop{
  constructor({action,onClose}){this.action=action;this.shop=null;this.key='';this.sure=null;$('shop').addEventListener('close',()=>{this.shop?.stop?.();this.shop=null;onClose();});$('close-shop').onclick=()=>this.close();}
  get open(){return $('shop').open;}
  close(){if(this.open)$('shop').close();}
  show(shop,self){this.shop=shop;this.key='';this.sure=null;$('shop-title').textContent=shop.name;$('shop-talk').textContent=shop.plain?shop.talk:`${shop.keeper}: “${shop.talk??HELLO[shop.kind]}”`;$('shop').classList.toggle('wide-shop',!!shop.wide);this.note('');$('shop').showModal();this.draw(self);}
  note(text,good=true){const e=$('shop-message');e.textContent=text;e.classList.toggle('good',good);}
  row(name,detail,...buttons){return el('div',{className:'shop-row'},el('div',{},el('strong',{textContent:name}),...detail.filter(Boolean).map(textContent=>el('span',{textContent}))),el('div',{className:'shop-buttons'},...buttons));}
  // 파는 단추는 두 번 눌러야 한다. 올려 둔 무기를 실수로 팔지 않게 한다.
  button(id,text,label,ready,run,confirm=''){
    const b=el('button',{type:'button',textContent:this.sure===id?confirm:text,disabled:!ready});b.dataset.key=id;b.setAttribute('aria-label',`${label}, ${b.textContent}`);if(this.sure===id)b.className='sure';
    b.onclick=()=>{if(confirm&&this.sure!==id){this.sure=id;this.key='';this.note('팔면 올려 둔 등급도 사라져요. 한 번 더 누르면 팔아요.',false);this.draw(this.self);return;}this.sure=null;run();};return b;
  }
  upgrade(p,slot){const o=offerFor(p,slot),name=GEAR_NAMES[slot];return this.button('up-'+slot,!o?'최고 등급':p.level<o.level?`레벨 ${o.level}부터 올리기`:`${won(o.cost)}에 올리기`,`${name} 올리기`,!!o?.ready,()=>this.action('upgrade',slot,`${name} ${o.tier}등급이 됐어요. ${o.effect}`,'upgrade'));}
  draw(self){
    this.self=self;if(!this.shop)return;const p=self.progress,key=JSON.stringify([p.gold,p.gear,p.owned,p.loot,p.potions,p.level,p.weapon,p.rides,p.pick,p.freeRides,this.sure,this.shop.key?.(p)]);if(this.shop.wide&&this.shop===this.drawn){this.purse(p);return;}if(key===this.key)return;this.key=key;
    const focus=document.activeElement?.dataset?.key;this.drawn=this.shop;this.purse(p);$('shop-list').replaceChildren(...(this.shop.rows?this.shop.rows(this,p):this.shop.kind==='smith'?this.weapons(p):this.shop.kind==='rides'?this.rides(p):this.goods(p)));
    if(focus)$('shop-list').querySelector(`[data-key="${focus}"]`)?.focus();
  }
  purse(p){$('shop-gold').textContent=this.shop.chips?`${won(p.gold)}, 칩 ${p.city.chips}개`:'가진 돈 '+won(p.gold);}
  weapons(p){return WEAPONS.map(w=>{
    const name=WEAPON_NAMES[w],mine=owns(p.owned,w),tier=p.gear[w],attack=stats(p.level,[tier,0,0,0,0,0],w).attack.toFixed(1),price=WEAPON_PRICE[w];
    if(!mine)return this.row(name,[WEAPON_NOTES[w],`공격 ${attack}`],this.button('buy-'+w,`${won(price)}에 사기`,name+' 사기',p.gold>=price,()=>this.action('buy',w,`${josa(name,'을','를')} 샀어요. 지금 손에 들고 있어요.`,'buy')));
    const sell=sellPrice(w,tier);
    return this.row(`${name} ${tier}/${MAX_TIER}등급${p.weapon===w?' (들고 있음)':''}`,[WEAPON_NOTES[w],`공격 ${attack}`],this.upgrade(p,w),...(price?[this.button('sell-'+w,`${won(sell)}에 팔기`,name+' 팔기',true,()=>this.action('sell',w,`${josa(name,'을','를')} 팔고 ${won(sell)}을 받았어요.`,'buy'),`한 번 더 눌러 팔기`)]:[]));});}
  // 시험 모드(freeRides)에서는 사지 않아도 탈 수 있어서 값을 보여 주지 않는다.
  rides(p){return Object.entries(RIDES).flatMap(([kind,{name,grades}])=>[el('h3',{textContent:name}),el('p',{className:'help',textContent:RIDE_NOTES[kind]}),...grades.map((g,i)=>{
    const mine=p.freeRides||p.rides[kind].includes(i),on=mine&&p.pick[kind]===i&&(p.freeRides||p.rides[kind].length),speed=Math.round(g.boost*KMH),bar=el('div',{className:'speed-bar'},el('i',{style:`width:${Math.round(g.boost/TOP*100)}%`}));
    const row=this.row(g.name,[`최고 시속 ${speed}km`],this.button(`ride-${kind}-${i}`,on?'지금 타는 탈것':mine?'이걸로 바꾸기':`${won(g.price)}에 사기`,g.name,!on&&(mine||p.gold>=g.price),()=>this.action('buy-ride',[kind,i],mine?`${toward(g.name)} 바꿨어요.`:`${josa(g.name,'을','를')} 샀어요. ${RIDE_KEYS[kind]} 누르면 타요.`,mine?'switch':'buy')));
    row.firstChild.append(bar);row.classList.add('ride-row');row.prepend(el('img',{src:`assets/rides/${kind}-${i}.webp`,alt:'',width:132,height:88}));return row;})]);}
  goods(p){
    const total=lootValue(p.loot),room=config.potion.stock-p.potions,count=Math.min(room,Math.floor(p.gold/config.potion.price)),rows=[el('h3',{textContent:'부품 팔기'})];
    LOOT.forEach((l,i)=>{const n=p.loot[i];if(n)rows.push(this.row(`${l.name} ${n}개`,[`1개 ${won(l.price)}`],this.button('loot-'+i,`${won(n*l.price)}에 모두 팔기`,l.name+' 팔기',true,()=>this.action('sell-loot',i,`${l.name} ${n}개를 팔고 ${won(n*l.price)}을 받았어요.`,'buy'))));});
    if(!total)rows.push(el('p',{className:'help',textContent:'팔 부품이 없어요. 몬스터 열 마리를 잡으면 세 개쯤 떨어져요.'}));else if(p.loot.filter(Boolean).length>1)rows.push(this.row('부품 전부',[],this.button('loot-all',`${won(total)}에 전부 팔기`,'부품 전부 팔기',true,()=>this.action('sell-loot','all',`부품을 모두 팔고 ${won(total)}을 받았어요.`,'buy'))));
    rows.push(el('h3',{textContent:'회복약과 방어구'}),this.row(`회복약 ${p.potions}/${config.potion.stock}개`,[`1개 ${won(config.potion.price)}. 체력의 ${config.potion.heal*100}%를 채워요`],this.button('potion',room<=0?'가득 찼어요':`${Math.max(1,count)}개를 ${won(Math.max(1,count)*config.potion.price)}에 사기`,'회복약 사기',count>0,()=>this.action('restock',undefined,'회복약을 채웠어요.','potion'))));
    for(const slot of['head','chest','hands','legs','feet'])rows.push(this.row(`${GEAR_NAMES[slot]} ${p.gear[slot]}/${MAX_TIER}등급`,[offerFor(p,slot)?.effect],this.upgrade(p,slot)));return rows;
  }
}
