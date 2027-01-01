// hud.js — 화면 위 정보와 장비 창. 게임 상태를 바꾸지 않고 서버가 준 값만 보여 준다.
import { inLight } from '../shared/light-city.js';
import { config,MAX_TIER } from '../shared/balance-config.js';
import { stats } from '../shared/stats.js';
import { WEAPONS,WEAPON_NAMES,LOOT,owns } from '../shared/arms.js';
const $=id=>document.getElementById(id);
export const GEAR_NAMES={...WEAPON_NAMES,head:'투구',chest:'갑옷',hands:'장갑',legs:'바지',feet:'신발'};
// 무기를 고를 때 보는 설명. 도끼는 공격 숫자가 크지만 느리므로 숫자만으로 비교하지 않게 한다.
export const WEAPON_NOTES={sword:'빠르고 한 마리에게 강해요',axe:'느리지만 앞의 여러 마리를 함께 때려요',spear:'멀리까지 닿고 두 마리를 꿰뚫어요',hammer:'아주 느리지만 멀리 밀어내요'};
const ARMOR=['head','chest','hands','legs','feet'];
export const statsOf=(p,gear=p.gear,weapon=p.weapon)=>stats(p.level,[gear[weapon],...ARMOR.map(k=>gear[k])],weapon);
// 한 칸을 올리는 값과 달라지는 능력. 서버 progress.mjs의 upgradeOffer와 같은 표를 읽는다.
export function offerFor(p,slot){
  const tier=p.gear[slot];if(tier>=MAX_TIER)return null;const weapon=WEAPONS.includes(slot),next={...p.gear,[slot]:tier+1};
  const cost=(weapon?config.upgrade.weapon:config.upgrade.armor)[tier],level=config.upgrade.level[tier];
  const effect=weapon?`공격 ${statsOf(p,p.gear,slot).attack.toFixed(1)} → ${statsOf(p,next,slot).attack.toFixed(1)}`:`방어 ${statsOf(p).armor} → ${statsOf(p,next).armor}`;
  return {tier:tier+1,cost,level,effect,ready:p.level>=level&&p.gold>=cost};
}
export const canUpgrade=p=>[p.weapon,...ARMOR].some(slot=>offerFor(p,slot)?.ready);
export const threatOf=diff=>diff>=5?'deadly':diff>=2?'hard':diff<=-4?'easy':'even';

export class Hud{
  constructor({onUpgrade}){this.onUpgrade=onUpgrade;this.gearKey='';this.messageTimer=0;this.potionUntil=0;this.potions=null;}
  message(text,hold=false){clearTimeout(this.messageTimer);$('message').textContent=text;if(text&&!hold)this.messageTimer=setTimeout(()=>{$('message').textContent='';},4000);}
  note(text,good=false){const el=$('inventory-message');el.textContent=text;el.classList.toggle('good',good);}
  reset(){this.gearKey='';this.potions=null;this.potionUntil=0;this.message('');}
  // 모아치기(0~1)와 대시(0~1)가 얼마나 찼는지. 값이 바뀔 때만 화면을 고친다.
  moves(charge,dash){
    const c=Math.round(Math.min(1,charge)*40)/40,d=Math.round(Math.max(0,Math.min(1,dash))*40)/40;
    if(c!==this.charge){this.charge=c;$('move-charge').style.setProperty('--fill',c);$('move-charge').classList.toggle('full',c>=1);const x=$('crosshair');x.style.setProperty('--charge',c);x.style.setProperty('--charge-on',c>.12?1:0);x.classList.toggle('full',c>=1);}
    if(d!==this.dash){this.dash=d;$('move-dash').style.setProperty('--fill',d);$('move-dash').classList.toggle('full',d>=1);}
  }
  dial(hp,xp){const g=$('gauge');g.style.setProperty('--hp',Math.max(0,Math.min(1,hp)).toFixed(3));g.style.setProperty('--xp',xp.toFixed(3));g.classList.toggle('low',hp<.35);}
  draw(self){
    const p=self.progress,ratio=self.hp/p.maxHp;
    $('level').textContent=p.level;this.dial(ratio,p.nextXp?p.xpInLevel/p.nextXp:1);$('hp').max=p.maxHp;$('hp').value=self.hp;$('hp').classList.toggle('low',ratio<.35);$('hp-text').textContent=`${Math.ceil(self.hp)} / ${p.maxHp}`;
    $('xp').max=p.nextXp||1;$('xp').value=p.nextXp?p.xpInLevel:1;$('xp-text').textContent=p.nextXp?`경험치 ${p.xpInLevel} / ${p.nextXp}`:'최고 레벨';$('gold').textContent=p.gold.toLocaleString('ko-KR')+'크레딧';{const c=self.city,t=inLight(self.body.pos)&&self.place.k==='field'||c.buff?[`네온칩 ${p.city.chips}개`,c.buff?`${c.buff.name} ${Math.floor(c.buff.left/60)}:${String(c.buff.left%60).padStart(2,'0')}`:''].filter(Boolean).join(', '):'';if($('chips').textContent!==t)$('chips').textContent=t;}
    const now=performance.now();if(this.potions!==null&&p.potions<this.potions)this.potionUntil=now+config.potion.cooldown*1000;this.potions=p.potions;
    const wait=Math.ceil((this.potionUntil-now)/1000);$('potions').textContent=wait>0?p.potions+'개, '+wait+'초':p.potions+'개';$('potion').classList.toggle('need',ratio<.35&&p.potions>0&&wait<=0&&self.hp>0);
    for(const w of WEAPONS){$(w).hidden=!owns(p.owned,w);$(w).setAttribute('aria-pressed',String(p.weapon===w));}
    $('upgrade-dot').hidden=!(self.safe&&canUpgrade(p));
    if($('inventory').open)this.inventory(self);
  }
  target(m,level){$('target').hidden=!m;if(!m)return;$('target-level').textContent='레벨 '+m.level;$('target-name').textContent=m.name;$('target').dataset.threat=threatOf(m.level-level);$('target-hp').max=m.maxHp;$('target-hp').value=m.hp;}
  inventory(self){
    const p=self.progress,key=JSON.stringify([p.gear,p.owned,p.loot,p.gold,p.level,p.weapon,p.potions,p.kills,self.safe]);if(key===this.gearKey)return;this.gearKey=key;
    const chips=[`레벨 ${p.level}`,`공격 ${p.attack.toFixed(1)}`,`방어 ${p.armor}`,`${p.gold.toLocaleString('ko-KR')}크레딧`,`${p.kills.toLocaleString('ko-KR')}마리 처치`,...LOOT.flatMap((l,i)=>p.loot[i]?[`${l.name} ${p.loot[i]}개`]:[])];
    $('stats').replaceChildren(...chips.map(text=>Object.assign(document.createElement('span'),{textContent:text})));
    $('upgrade-help').textContent=self.safe?'크레딧을 내면 한 등급 올라요. 실패는 없어요.':'장비는 도시 안에서 올릴 수 있어요.';
    const focused=document.activeElement?.dataset?.slot;
    $('gear').replaceChildren(...Object.keys(GEAR_NAMES).filter(k=>!WEAPONS.includes(k)||owns(p.owned,k)).map(slot=>{
      const tier=p.gear[slot],offer=offerFor(p,slot),row=document.createElement('div');row.className='gear-row';
      const name=Object.assign(document.createElement('strong'),{textContent:GEAR_NAMES[slot]}),info=document.createElement('div'),pips=document.createElement('div'),effect=Object.assign(document.createElement('div'),{className:'effect'});
      pips.className='pips';pips.setAttribute('role','img');pips.setAttribute('aria-label',`${MAX_TIER}등급 가운데 ${tier}등급`);for(let i=0;i<MAX_TIER;i++){const pip=document.createElement('i');if(i<tier)pip.className='on';pips.append(pip);}
      effect.textContent=offer?offer.effect:'최고 등급';info.append(pips,effect);if(WEAPON_NOTES[slot])info.append(Object.assign(document.createElement('div'),{className:'weapon-note',textContent:WEAPON_NOTES[slot]}));
      const button=document.createElement('button');button.type='button';button.dataset.slot=slot;
      button.textContent=!offer?'끝까지 올림':p.level<offer.level?`레벨 ${offer.level}부터`:`${offer.cost.toLocaleString('ko-KR')}크레딧`;button.disabled=!offer||!offer.ready||!self.safe;button.setAttribute('aria-label',`${GEAR_NAMES[slot]} 올리기, ${button.textContent}`);
      button.onclick=()=>this.onUpgrade(slot,offer);row.append(name,info,button);return row;}));
    if(focused)$('gear').querySelector(`[data-slot="${focused}"]`)?.focus();
    const room=config.potion.stock-p.potions,count=Math.min(room,Math.floor(p.gold/config.potion.price));$('restock').textContent=room<=0?'회복약이 가득 찼어요':count>0?`회복약 ${count}개를 ${count*config.potion.price}크레딧에 채우기`:`회복약 1개 ${config.potion.price}크레딧`;$('restock').disabled=!self.safe||count<=0;
  }
}
