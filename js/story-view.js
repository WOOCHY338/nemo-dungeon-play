// story-view.js — 이야기 화면: 위아래 검은 띠와 자막. 글을 한 컷씩 넘기고, 뒤의 연기와 카메라는 cinema.js가 맡는다. 언제 무엇을 보여 줄지는 main.js가 정한다.
import { reducedMotion } from './effects.js';
const $=id=>document.getElementById(id);
const WAIT=350; // 창이 열리거나 고르는 단추가 나온 바로 뒤의 누름은 무시한다. 싸우던 손이 장면을 넘기지 않게 한다.
const LETTER=34,READ=n=>3200+n*115; // 글자 하나가 나오는 시간과, 다 나온 뒤 저절로 넘어가기까지 읽을 시간(밀리초)
export class StoryView{
  constructor({cinema,onDone,onChoose,onClose,onLetter}={}){
    Object.assign(this,{cinema,onDone,onChoose,onClose,onLetter});this.dialog=$('story');this.scene=null;this.page=0;this.since=0;
    // 고른 바로 뒤에 다음 장면을 열면 앞 창의 close 신호가 늦게 온다. 그때는 창이 열려 있으므로 닫힌 것으로 치지 않는다.
    this.dialog.addEventListener('close',()=>{if(this.open)return;this.cinema?.stop();this.onClose?.();});
    $('story-next').onclick=e=>{e.stopPropagation();this.next(e);};$('story-skip').onclick=e=>{e.stopPropagation();this.skip(e);};
    this.dialog.addEventListener('click',e=>{if(!e.target.closest('button'))this.next(e);});
    this.dialog.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;
      if(e.repeat)return e.preventDefault(); // 누르고 있어도 한 쪽만 넘어간다
      if(e.target.closest('button'))return;e.preventDefault();this.next(e);});
  }
  get open(){return this.dialog.open;}
  show(scene,name='',look=null){
    this.scene=scene;this.name=name;this.page=0;$('story-part').textContent=scene.part;$('story-title').textContent=scene.title;if(!this.open)this.dialog.showModal();
    $('story-choices').replaceChildren(...(scene.choices??[]).map(({id,label})=>{const b=Object.assign(document.createElement('button'),{type:'button',textContent:label});b.onclick=e=>{e.stopPropagation();if(!this.early(e))this.finish(()=>this.onChoose?.(id));};return b;}));
    const card=$('story-card');card.style.animation='none';void card.offsetWidth;card.style.animation='';this.dialog.classList.toggle('flat',!this.cinema?.play(scene.art,look,scene.ally));this.turn();
  }
  close(){this.cinema?.stop();if(this.open)this.dialog.close();}
  early(e){return !!e?.isTrusted&&performance.now()-this.since<WAIT;}
  get last(){return this.page===this.scene.pages.length-1;}
  next(e){
    if(!this.scene||!this.open||(this.page===0||e?.detail>1)&&this.early(e))return;
    if(this.shown<this.text.length){this.shown=this.text.length;this.write();return;} // 먼저 글을 다 보여 준다
    if(!this.last){this.page++;this.turn();}else if(!this.scene.choices){const scene=this.scene;this.finish(()=>this.onDone?.(scene));}
  }
  // 건너뛰기: 고를 것이 있으면 고르는 컷으로, 없으면 본 것으로 치고 닫는다.
  skip(e){if(!this.scene||!this.open||this.early(e))return;if(this.scene.choices){if(this.last)return;this.page=this.scene.pages.length-1;this.turn();return;}const scene=this.scene;this.finish(()=>this.onDone?.(scene));}
  // 먼저 닫고 나서 알린다. 알림을 받은 쪽이 곧바로 다음 장면을 열 수 있다.
  finish(tell){if(!this.scene||!this.open)return;this.scene=null;this.close();tell();}
  turn(){
    const {pages,choices}=this.scene,{who,text}=pages[this.page],pick=this.last&&!!choices;this.since=performance.now();$('story-card').hidden=this.page>0;if(this.cinema?.playing)this.cinema.turn(this.page);
    this.text=[...text.replaceAll('{name}',this.name)];this.shown=reducedMotion()?this.text.length:0;this.wait=0;this.lead=this.page===0&&!reducedMotion()?1500:250;
    $('story-who').textContent=who==='나'&&this.name?this.name:who;$('story-who').hidden=!who;$('story-text').classList.toggle('told',!who);$('story-full').textContent=(who?$('story-who').textContent+': ':'')+this.text.join('');
    $('story-page').replaceChildren(...pages.map((_,i)=>{const b=document.createElement('i');if(i<=this.page)b.className='on';return b;}));$('story-next').hidden=pick;$('story-skip').hidden=this.last;$('story-choices').hidden=!pick;$('story-next').textContent=this.last?'계속하기':'다음';
    // 고르는 쪽에서는 창 자체에 초점을 둔다. 엔터를 이어 누르다 잘못 고르지 않는다.
    (pick?this.dialog:$('story-next')).focus();this.write();if(this.cinema)this.cinema.low=this.dialog.querySelector('.story-words').offsetHeight/innerHeight;
  }
  // 아직 안 나온 글자도 자리는 차지하게 해서 줄이 흔들리지 않는다
  write(){const n=Math.floor(this.shown),t=$('story-text');t.replaceChildren(this.text.slice(0,n).join(''));if(n<this.text.length){const rest=document.createElement('span');rest.textContent=this.text.slice(n).join('');t.append(rest);}}
  // 매 프레임. 글자를 하나씩 보여 주고, 다 읽을 시간이 지나면 다음 컷으로 넘어간다. 마지막 컷과 움직임을 줄인 화면에서는 기다린다.
  update(dt){
    if(!this.scene||!this.open)return;const ms=dt*1000;if(this.lead>0){this.lead-=ms;return;}
    if(this.shown<this.text.length){const n=Math.floor(this.shown);this.shown=Math.min(this.text.length,this.shown+ms/LETTER);if(Math.floor(this.shown)!==n){this.write();if(!$('story-who').hidden&&Math.floor(this.shown)%3===0&&this.text[n]!==' ')this.onLetter?.($('story-who').textContent);}return;}
    if(reducedMotion()||this.last)return;this.wait+=ms;if(this.wait>READ(this.text.length)){this.page++;this.turn();}
  }
}
