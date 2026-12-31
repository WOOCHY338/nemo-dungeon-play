// link.js — 서버 연결 하나를 맡는다. 연결이 끊기면 저절로 다시 들어가고, 안 되면 끝났다고 알린다.
// 서버는 같은 저장 키의 옛 접속을 새 접속이 이어받게 하므로 자리와 체력이 그대로다(server room.mjs takeOver).
export const RETRY={waits:[300,1000,2000,3000],giveUp:40000,silence:8000,answer:12000};
const FAILED='입장하지 못했어요. 다시 시도해 주세요.',LOST='연결이 끝났어요. 다시 시작할 수 있어요.',REPLACED='다른 창에서 이어서 하고 있어요. 여기서 하려면 다시 시작해 주세요.';
// 잠깐의 문제라 다시 시도하면 풀릴 수 있는 것
const TEMPORARY=['lost','full','closing'];
export class Link{
  // connect(): 새 소켓. hello(): 입장할 때 보낼 내용. onJoin(답, 다시 들어왔는지) · onSnapshot(자료) · onLost() · onEnd(문구, 종류)
  constructor({connect,hello,onJoin,onSnapshot,onLost,onEnd},retry={}){Object.assign(this,{connect,hello,onJoin,onSnapshot,onLost,onEnd});this.retry={...RETRY,...retry};this.socket=null;this.entered=false;this.closed=false;this.lostAt=0;this.tries=0;}
  open(){
    const socket=this.socket=this.connect();let joined=false,over=false,heard=true,quiet=0;
    const end=(text,code)=>{if(over)return;over=true;clearInterval(this.watch);socket.disconnect();if(!this.closed)this.next(text,code);};
    socket.on('connect',()=>socket.timeout(this.retry.answer).emit('join',this.hello(),(error,r)=>{
      if(over)return;if(error||!r?.ok)return end(error?FAILED:r?.error||FAILED,error?'lost':r?.code);
      const again=this.entered;joined=this.entered=true;this.lostAt=0;this.tries=0;
      // 서버는 1초에 20번 자료를 보낸다. 네 번 잇달아 살펴도 온 것이 없으면 소리 없이 끊긴 것이다.
      // 시각이 아니라 횟수로 센다. 화면이 오래 멈췄다 풀린 직후에는 밀린 자료를 받기 전에 이 검사가 먼저 돌 수 있다.
      this.watch=setInterval(()=>{if(heard){heard=false;quiet=0;}else if(++quiet>=4)end(LOST,'lost');},this.retry.silence/4);
      this.onJoin(r,again);
    }));
    socket.on('snapshot',s=>{if(over||!joined)return;heard=true;this.onSnapshot(s);});
    socket.on('replaced',()=>end(REPLACED,'replaced'));
    socket.on('connect_error',()=>end(FAILED,'lost'));
    socket.on('disconnect',()=>end(joined?LOST:FAILED,'lost'));
  }
  next(text,code){
    const now=Date.now();
    if(!this.entered||!TEMPORARY.includes(code)||(this.lostAt&&now-this.lostAt>=this.retry.giveUp)){this.closed=true;this.onEnd(this.entered&&code==='lost'?LOST:text,code);return;}
    if(!this.lostAt){this.lostAt=now;this.onLost();}
    this.timer=setTimeout(()=>{if(!this.closed)this.open();},this.retry.waits[Math.min(this.tries++,this.retry.waits.length-1)]);
  }
  // 스스로 나간다. onEnd는 부르지 않는다.
  close(){this.closed=true;clearTimeout(this.timer);clearInterval(this.watch);this.socket?.disconnect();}
}
