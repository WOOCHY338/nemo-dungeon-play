// audio.js — 전투·성장 소리. 소리 파일 없이 Web Audio로 그때그때 만든다.
// 재료는 다섯 가지다: 신시사이저 음(synth), 레이저처럼 떨어지는 음(zip), 잘게 끊기는 전자음(glitch), 묵직한 저음(thump), 전기 웅웅거림(hum).
// 탈것 소리(engine)만은 계속 이어지므로 부품을 한 번 만들어 두고 높이와 크기를 옮긴다.
// 높고 날카로운 소리는 작게 두고, 밤거리처럼 짧은 메아리를 붙인다(echo).
// 브라우저는 사용자가 누르기 전에는 소리를 막으므로 첫 입력에서 unlock()을 부른다.
const KEY='nd_sound';
export function readVolume(store){try{const v=Number(store?.getItem(KEY)??60);return Number.isFinite(v)?Math.max(0,Math.min(100,v)):60;}catch{return 60;}}
export class GameAudio{
  constructor({store=null,Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){this.store=store;this.Context=Context;this.volume=readVolume(store);this.context=null;this.last=new Map();}
  // 아이폰은 무음 스위치가 켜져 있으면 웹의 소리를 막는다. 음악 앱처럼 다루면(playback) 소리가 난다.
  unlock(){
    if(!this.Context)return;
    try{const s=globalThis.navigator?.audioSession;if(s&&s.type!=='playback')s.type='playback';}catch{}
    try{if(!this.context){this.context=new this.Context();this.out=this.context.createGain();const cap=this.context.createDynamicsCompressor();cap.threshold.value=-6;cap.knee.value=3;cap.ratio.value=20;cap.attack.value=.001;cap.release.value=.12;this.out.connect(cap);cap.connect(this.context.destination);this.build();this.apply();}
      if(this.context.state!=='running')this.context.resume()?.catch?.(()=>{});}catch{this.context=null;}
  }
  // 다른 앱으로 나가면 멈추고 돌아오면 잇는다. 전화 등으로 끊긴 소리(interrupted)도 다음 입력에서 unlock()이 다시 켠다.
  sleep(on){const c=this.context;if(!c)return;try{(on?c.suspend():c.resume())?.catch?.(()=>{});}catch{}}
  setVolume(v){this.volume=Math.max(0,Math.min(100,Number(v)||0));try{this.store?.setItem(KEY,String(this.volume));}catch{}this.apply();}
  apply(){if(this.context)this.out.gain.value=(this.volume/100)**1.6*.8;}
  // 소리가 나가는 길: 여러 소리가 겹쳐도 찢어지지 않게 누르고, 일부는 메아리를 거친다. 메아리는 돌 때마다 어두워진다.
  build(){
    const c=this.context;this.noise=this.makeNoise();this.mix=c.createGain();this.mix.gain.value=DRIVE;this.motors=c.createGain();this.motors.gain.value=DRIVE;this.motors.connect(this.out);const press=c.createDynamicsCompressor(),echo=c.createDelay(.5),dark=c.createBiquadFilter(),again=c.createGain(),wet=c.createGain();press.threshold.value=-14;press.ratio.value=5;press.attack.value=.002;press.release.value=.14;
    echo.delayTime.value=.135;dark.type='lowpass';dark.frequency.value=1900;again.gain.value=.32;wet.gain.value=.2;this.mix.connect(press);this.mix.connect(echo);echo.connect(dark);dark.connect(again);again.connect(echo);dark.connect(wet);wet.connect(press);press.connect(this.out);
  }
  // 신시사이저: 조금 어긋난 두 톱니파를 겹치고 필터를 닫으며 사라진다.
  synth(freq,length,{gain=.14,delay=0,to=freq,open=6,rise=.006,type='sawtooth'}={}){
    const c=this.context,t=c.currentTime+delay,f=c.createBiquadFilter(),g=c.createGain();f.type='lowpass';f.Q.value=4;f.frequency.setValueAtTime(Math.min(9000,freq*open),t);f.frequency.exponentialRampToValueAtTime(Math.max(80,freq*1.2),t+length);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+rise);g.gain.exponentialRampToValueAtTime(.0001,t+length);f.connect(g).connect(this.mix);
    for(const d of[-7,7]){const o=c.createOscillator();o.type=type;o.detune.value=d;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+length);o.connect(f);o.start(t);o.stop(t+length+.02);}
  }
  // 레이저: 높은 음에서 낮은 음으로 빠르게 떨어진다.
  zip(from,to,length,{gain=.12,delay=0,type='triangle'}={}){this.tone(from,to,length,{type,gain,delay});this.tone(from*1.5,to*1.5,length*.6,{gain:gain*.35,delay});}
  // 글리치: 정해진 높이들을 잘게 끊어 낸다.
  glitch(count,gap,{gain=.05,delay=0,freq=900}={}){const steps=[1,1.5,.75,2,1.25,.5];for(let i=0;i<count;i++)this.tone(freq*steps[i%6],freq*steps[i%6],gap*.7,{type:'square',gain,delay:delay+i*gap,rise:.002});}
  // 저음 한 방
  thump({gain=.5,delay=0,freq=90}={}){this.tone(freq*2,freq*.42,.2,{gain,delay});this.hiss(300,.07,{gain:gain*.5,delay,type:'lowpass'});}
  // 전기가 흐르는 웅웅거림
  hum(freq,length,{gain=.12,delay=0,to=freq,rise=.06}={}){this.synth(freq,length,{gain,delay,to,open:9,rise});this.synth(freq*1.5,length,{gain:gain*.4,delay,to:to*1.5,open:5,rise});}
  makeNoise(){const b=this.context.createBuffer(1,this.context.sampleRate*.5,this.context.sampleRate),d=b.getChannelData(0);let x=1;for(let i=0;i<d.length;i++){x=(x*16807)%2147483647;d[i]=x/1073741823.5-1;}return b;}
  // from→to Hz로 미끄러지는 음 하나
  tone(from,to,length,{type='sine',gain=.4,delay=0,rise=.006}={}){
    const c=this.context,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+length);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+rise);g.gain.exponentialRampToValueAtTime(.0001,t+length);o.connect(g).connect(this.mix);o.start(t);o.stop(t+length+.02);
  }
  hiss(freq,length,{gain=.3,delay=0,q=1,type='bandpass',rise=0}={}){
    const c=this.context,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;
    if(rise){g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+rise);}else g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);s.connect(f).connect(g).connect(this.mix);s.start(t);s.stop(t+length);
  }
  // ---------- 탈것의 이어지는 소리 ----------
  // 매 프레임 부른다. kind: '' | 'bike' | 'car' | 'train', speed01: 0~1, boost: 참/거짓. 종류마다 처음 탈 때 한 번만 만들고, 안 쓰면 소리 길에서 떼어 둔다.
  engine(kind='',speed01=0,boost=false){
    const c=this.context;if(!c||c.state!=='running'||(!kind&&!this.motor))return;const now=c.currentTime;if(this.volume<=0)kind='';
    if(kind!==this.motorKind){this.motorKind=kind;this.motorAt=-1;}else if(now-this.motorAt<.05)return; // 1초에 20번이면 넉넉하다
    this.motorAt=now;this.engines??={};let busy=false;
    try{
      if(kind&&!this.engines[kind]&&ENGINES[kind])this.engines[kind]=ENGINES[kind](this,c);
      for(const name in this.engines){const e=this.engines[name];
        if(name===kind){if(!e.on){e.on=true;e.out.connect(this.motors);}const k=Math.max(0,Math.min(1,Number(speed01)||0));this.boosting=(this.boosting??0)+((boost?1:0)-(this.boosting??0))*.25;e.run(k,this.boosting,(p,v,t=.09)=>p.setTargetAtTime(v,now,t));e.quiet=0;busy=true;}
        else if(e.on){if(!e.quiet){e.quiet=now;e.out.gain.setTargetAtTime(0,now,.12);}if(now-e.quiet>1.2){e.on=false;e.out.disconnect();}busy=true;}}
      this.motor=busy;
    }catch{this.motor=false;}
  }
  // 주변을 달리는 차의 이어지는 소리. 매 프레임 부른다. near: {bike|car|truck|train: {k: 가까운 정도 0~1, speed: 0~1, shift: 다가오면 1보다 크고 멀어지면 작다, pan: -1~1}}
  around(near={}){
    const c=this.context;if(!c||c.state!=='running')return;const now=c.currentTime;if(now-(this.nearAt??-1)<.05)return;this.nearAt=now;this.voices??={};
    try{for(const name of['bike','car','truck','train']){
      const n=this.volume>0?near[name]:null;let v=this.voices[name];if(!n&&!v?.on)continue;
      if(!v){const e=ENGINES[name](this,c),gain=this.level(0),pan=c.createStereoPanner?.()??this.level(1);e.out.connect(gain);gain.connect(pan);v=this.voices[name]={e,gain,pan};}
      const to=(p,x,t=.09)=>p.setTargetAtTime(x,now,t);if(n){if(!v.on){v.on=true;v.pan.connect(this.motors);}v.quiet=0;v.e.run(n.speed,0,to,n.shift);to(v.gain.gain,n.k**1.5*(name==='train'?1.2:.95));if(v.pan.pan)to(v.pan.pan,n.pan*.7);}
      else{if(!v.quiet){v.quiet=now;to(v.gain.gain,0,.15);}if(now-v.quiet>1.2){v.on=false;v.pan.disconnect();}}
    }}catch{}
  }
  // 빗소리. k: 세기 0~1. 그치면 연결을 끊어 쉰다.
  rain(k=0){
    const c=this.context;if(!c||c.state!=='running')return;const now=c.currentTime;if(now-(this.rainAt??-1)<.1)return;this.rainAt=now;if(!(this.volume>0))k=0;let r=this.shower;if(k<.02&&!r?.on)return;
    try{
      if(!r){const out=this.level(0),low=this.filter('lowpass',2600,out,.3),high=this.filter('highpass',500,low,.3),drip=this.filter('bandpass',3800,out,1.4);this.loop(this.level(.5,high));this.loop(this.level(.5,drip),1.7,t=>Math.exp(-(t*23%1)*9)*(.3+.7*Math.abs(Math.sin(t*57))));r=this.shower={out};}
      if(k>=.02){if(!r.on){r.on=true;r.out.connect(this.motors);}r.quiet=0;r.out.gain.setTargetAtTime(k*.05,now,.4);}
      else{if(!r.quiet){r.quiet=now;r.out.gain.setTargetAtTime(0,now,.3);}if(now-r.quiet>2){r.on=false;r.out.disconnect();}}
    }catch{}
  }
  // 되풀이되는 재료: 끊임없이 도는 발진기와 2초짜리 바람 소리
  drone(type,freq,to,gain=1){const o=this.context.createOscillator(),g=this.context.createGain();o.type=type;o.frequency.value=freq;g.gain.value=gain;o.connect(g).connect(to);o.start();return {freq:o.frequency,gain:g.gain,node:g};}
  filter(type,freq,to,q=.7){const f=this.context.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;f.connect(to);return f;}
  level(gain,to){const g=this.context.createGain();g.gain.value=gain;if(to)g.connect(to);return g;}
  loop(to,seconds=2,fill=null){
    const c=this.context,n=Math.floor(c.sampleRate*seconds),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let x=7;for(let i=0;i<n;i++){x=(x*16807)%2147483647;d[i]=(x/1073741823.5-1)*(fill?fill(i/c.sampleRate):1);}
    const s=c.createBufferSource();s.buffer=b;s.loop=true;s.connect(to);s.start();return s;
  }
  // 같은 소리가 겹쳐 커지지 않게 짧은 간격 안의 반복은 버린다.
  play(name,...args){
    if(!this.context||this.volume<=0||this.context.state!=='running')return false;
    const now=this.context.currentTime;if(now-(this.last.get(name)??-1)<(GAP[name]??.03))return false;this.last.set(name,now);
    try{SOUNDS[name]?.(this,...args);}catch{return false;}return true;
  }
}
const DRIVE=4.5; // 폰 스피커에서도 들리게 키우는 정도. 큰 소리는 build()의 누르개가 잡아 준다.
const GAP={jump:.1,land:.15,warn:.18,arrow:.1,zap:.12,thud:.08,flame:.15,hurt:.12,xp:.08,switch:.05,ride:.3,unride:.3,board:1,arrive:1,lift:.3,pass:.18,step:.07,chatter:.4,murmur:.8,incoming:3,slide:.5,closing:1};
// 종류마다 부품을 만들고 run(빠르기, 부스트, 옮기기)을 돌려준다. out의 크기는 0에서 시작해 부드럽게 올라간다.
const ENGINES={
  // 으르렁거리는 엔진: 어긋난 톱니파 둘과 저음, 잘게 떠는 크기, 얇은 휘파람. bark는 폰 스피커에서도 들리는 가운데 음이다.
  bike(a){const out=a.level(0),low=a.filter('lowpass',700,out,2),mid=a.level(.5,out),bark=a.filter('bandpass',900,mid,.9),shake=a.level(.8);shake.connect(low);shake.connect(bark);const one=a.drone('sawtooth',62,shake,.4),two=a.drone('square',62.6,shake,.3),sub=a.drone('sine',31,out,.4),growl=a.drone('sine',13,shake.gain,.3),whine=a.drone('triangle',420,out,0);
    return {out,run(k,b,to,shift=1){const f=(62+k*120+b*34)*shift;to(one.freq,f);to(two.freq,f*1.012);to(sub.freq,f/2);to(growl.freq,12+k*26);to(growl.gain,.32-k*.16);to(low.frequency,600+k*1500+b*800);to(bark.frequency,700+k*900+b*400);to(mid.gain,.6+k*.5+b*.3);to(whine.freq,(380+k*900+b*260)*shift,.14);to(whine.gain,.02+k*.045+b*.02);to(out.gain,.07+k*.045+b*.02,.12);}};},
  // 배: 통통거리는 낮은 엔진과 물을 가르는 소리. 잠수정: 웅웅거리는 모터와 느린 물소리
  boat(a){const out=a.level(0),low=a.filter('lowpass',520,out,1.4),shake=a.level(.7,low),one=a.drone('sawtooth',50,shake,.45),two=a.drone('square',75,shake,.2),chug=a.drone('square',8,shake.gain,.35),wash=a.filter('bandpass',1100,out,.45),spray=a.level(.1,wash);a.loop(spray);
    return {out,run(k,b,to,shift=1){const f=(50+k*64+b*18)*shift;to(one.freq,f);to(two.freq,f*1.5);to(chug.freq,7+k*17);to(low.frequency,480+k*900);to(spray.gain,.08+k*.55+b*.25);to(wash.frequency,800+k*900);to(out.gain,.09+k*.05,.12);}};},
  sub(a){const out=a.level(0),low=a.filter('lowpass',420,out,2),one=a.drone('triangle',58,low,.6),two=a.drone('sine',87,low,.35),sway=a.drone('sine',.6,low.frequency,90),wash=a.filter('lowpass',360,out,1),flow=a.level(.3,wash);a.loop(flow);
    return {out,run(k,b,to,shift=1){const f=(58+k*46+b*18)*shift;to(one.freq,f);to(two.freq,f*1.5);to(low.frequency,380+k*360);to(flow.gain,.25+k*.6);to(out.gain,.13+k*.05,.15);}};},
  // 트럭: 느리고 굵게 털털거리는 엔진
  truck(a){const out=a.level(0),low=a.filter('lowpass',650,out,1.5),shake=a.level(.7,low),one=a.drone('sawtooth',44,shake,.5),two=a.drone('square',66,shake,.25),knock=a.drone('square',9,shake.gain,.3),air=a.filter('bandpass',500,out,.5);a.loop(a.level(.35,air));
    return {out,run(k,b,to,shift=1){const f=(44+k*38)*shift;to(one.freq,f);to(two.freq,f*1.51);to(knock.freq,8+k*12);to(low.frequency,550+k*600);to(out.gain,.1+k*.05,.12);}};},
  // 공기를 밀어내는 터빈: 거른 바람 두 겹과 부드러운 음
  car(a){const out=a.level(0),air=a.filter('bandpass',420,out,.6),high=a.level(0,out),rush=a.filter('highpass',1800,high,.5),wind=a.loop(air);wind.connect(rush);const one=a.drone('triangle',140,out,.16),two=a.drone('sine',211,out,.1),sway=a.drone('sine',.7,air.frequency,40);
    return {out,run(k,b,to,shift=1){to(air.frequency,380+k*780+b*420);to(high.gain,.02+k*.07+b*.13);const f=(168+k*190+b*50)*shift;to(one.freq,f,.16);to(two.freq,f*1.505,.16);to(sway.gain,45+k*50);to(out.gain,.12+k*.06+b*.03,.14);}};},
  // 자기 부상: 고요한 화음과 선로 이음매를 지나는 희미한 박자
  train(a){const out=a.level(0),low=a.filter('lowpass',420,out,.7),one=a.drone('triangle',82,low,.5),two=a.drone('sine',123.4,low,.3),top=a.drone('sine',329,out,.02),air=a.filter('lowpass',300,out,.5),hush=a.level(.12,air),beat=a.level(0,a.filter('lowpass',700,out,1.2));a.loop(hush);
    const joints=a.loop(beat,1.2,t=>{let v=0;for(const s of[.1,.24])if(t>s)v+=Math.min(1,(t-s)*250)*Math.exp(-(t-s)*38);return v;});
    return {out,run(k,b,to,shift=1){to(one.freq,78+k*34,.3);to(two.freq,117+k*51,.3);to(top.freq,(300+k*220)*shift,.3);to(top.gain,.05+k*.1,.3);to(air.frequency,500+k*1100,.2);to(hush.gain,.14+k*.4,.2);to(beat.gain,k>.03?.35+k*.35:0,.2);to(joints.playbackRate,.45+k*.95,.3);to(out.gain,.07+k*.04,.2);}};},
};
const chord=(a,notes,length,{gain=.09,delay=0,step=0}={})=>notes.forEach((f,i)=>a.synth(f,length,{gain,delay:delay+i*step,open:7}));
export const SOUNDS={
  // 휘두르기: 무기마다 무게가 다르다. 에너지 날이 공기를 가른다.
  swing:a=>{a.hiss(1300,.17,{gain:.42,q:.7,rise:.05});a.zip(620,240,.15,{gain:.07});},
  cleave:a=>{a.hiss(820,.24,{gain:.42,q:.6,rise:.06});a.synth(150,.2,{gain:.05,to:90,open:4});},
  thrust:a=>{a.hiss(2100,.13,{gain:.4,q:.7,rise:.03});a.zip(880,360,.12,{gain:.09});},
  heave:a=>{a.hiss(560,.32,{gain:.4,q:.6,rise:.1});a.hum(70,.3,{gain:.12,to:48});},
  // 저음, 짧은 파열음, 전자음을 겹친다. 때릴 때마다 높이가 조금씩 흔들려 같은 소리로 들리지 않는다.
  hit:(a,weapon='sword')=>{const [low,ring,power]={sword:[150,620,1],axe:[115,430,1.15],spear:[180,820,.9],hammer:[74,260,1.5]}[weapon]??[150,620,1],k=.92+Math.random()*.16;
    a.tone(low*k*1.7,low*.38,.18,{gain:.78*power});a.hiss(2400*k,.045,{gain:.5,q:.5});a.hiss(1000*k,.11,{gain:.5*power,q:.7});a.tone(ring*1.3*k,ring*.45,.09,{type:'triangle',gain:.3*power});a.hiss(420*k,.13,{gain:.44*power,type:'lowpass'});a.synth(ring*k,.13*power,{gain:.06,to:ring*.5,open:4});},
  // 쓰러뜨리기: 전원이 꺼지듯 음이 내려가고 신호가 끊긴다.
  kill:(a,weapon)=>{SOUNDS.hit(a,weapon);a.tone(118,32,.38,{gain:.65,delay:.03});a.synth(440,.42,{gain:.09,to:55,delay:.05});a.glitch(6,.038,{gain:.03,delay:.12,freq:620});},
  // 새 동작
  charged:a=>{a.thump({gain:.6,freq:70});a.synth(110,.4,{gain:.14,to:50});a.hiss(900,.25,{gain:.2,q:.6});},
  full:a=>{a.tone(660,990,.09,{type:'triangle',gain:.09});a.tone(990,990,.16,{type:'triangle',gain:.08,delay:.09});},
  dash:a=>{a.hiss(1100,.26,{gain:.42,q:.5,rise:.03});a.zip(300,900,.16,{gain:.05});},
  evade:a=>{[880,1319].forEach((f,i)=>a.tone(f,f,.26,{type:'triangle',gain:.11,delay:i*.07}));a.hiss(3000,.2,{gain:.05,rise:.04});},
  daze:a=>{a.thump({gain:.5,freq:62});a.synth(330,.6,{gain:.1,to:82});a.glitch(8,.05,{gain:.03,delay:.1,freq:480});},
  hurt:a=>{a.thump({gain:.5,freq:80});a.synth(196,.2,{gain:.11,to:120,type:'square',open:3});a.hiss(900,.12,{gain:.5});a.tone(520,260,.14,{type:'square',gain:.1});},
  death:a=>{a.synth(330,1.3,{gain:.15,to:41});a.glitch(10,.07,{gain:.035,delay:.2,freq:360});a.thump({gain:.5,delay:1,freq:58});},
  warn:a=>{for(const d of[0,.09])a.tone(740,740,.06,{type:'square',gain:.07,delay:d});},
  // 탈것 사고: 쇠가 우그러지는 소리, 깨지는 유리, 굴러가는 조각
  crash:a=>{a.thump({gain:1,freq:48});a.hiss(300,.7,{gain:.7,type:'lowpass'});a.hiss(2600,.3,{gain:.5,q:.4});a.synth(92,.6,{gain:.2,to:30,type:'square',open:4});for(let i=0;i<9;i++)a.tone(1600+Math.random()*2600,900+Math.random()*900,.1+Math.random()*.14,{type:'triangle',gain:.07,delay:.08+i*.055+Math.random()*.03});for(const d of[.42,.66,.84])a.thump({gain:.35,delay:d,freq:90});a.hiss(1200,1.3,{gain:.1,q:.6,delay:.7,rise:.4});a.synth(262,1.5,{gain:.1,to:41,delay:.5});},
  // 길을 막은 플레이어에게 울리는 경적
  honk:a=>{for(const d of[0,.2])a.synth(349,.15,{gain:.07,delay:d,type:'square',open:5});},
  // 거리와 전철의 소리. k는 가까울수록 1에 가깝다.
  // 옆을 지나가는 차: 바람이 커졌다 작아지고 엔진 음이 낮아진다
  pass:(a,k=1,kind='car')=>{const [from,to,air,power]={bike:[165,92,900,1],car:[262,175,620,.6],truck:[74,46,300,1.5]}[kind]??[262,175,620,.6];a.hiss(air,.85,{gain:.24*k,q:.6,rise:.22});a.synth(from,.75,{gain:.05*k*power,to,open:4,rise:.18});},
  step:(a,k=1)=>{const f=.85+Math.random()*.3;a.hiss(780*f,.07,{gain:.3*k,q:.8,rise:.006});a.tone(190*f,80,.06,{gain:.16*k});;},
  jump:a=>{a.tone(260,470,.13,{type:'triangle',gain:.12});a.hiss(900,.12,{gain:.13,q:.6,rise:.03});},
  land:(a,k=1)=>{a.tone(170,62,.13,{gain:.4*k});a.hiss(620,.1,{gain:.34*k,q:.6});},
  // 말소리: 얼굴마다 높이가 다른 짧은 음 몇 개
  // 자막 글자가 나올 때의 짧은 말소리. 사람마다 높이가 다르다.
  letter:(a,who='')=>{let h=0;for(const c of who)h=(h*31+c.charCodeAt(0))%97;const f=190+h*3.2;a.tone(f*(.94+Math.random()*.12),f*.9,.05,{type:'triangle',gain:.05});},
  chatter:(a,k=1,face=0)=>{const base=190+(face*37)%170;for(let i=0,n=5+Math.random()*3|0;i<n;i++){const f=base*(.88+Math.random()*.36);a.tone(f,f*(.9+Math.random()*.2),.07,{type:'triangle',gain:.1*k,delay:i*.095,rise:.015});}},
  murmur:(a,k=1)=>{for(let i=0;i<7;i++){const f=130+Math.random()*150;a.tone(f,f*(.85+Math.random()*.3),.13,{type:'triangle',gain:.035*k,delay:i*.13+Math.random()*.08,rise:.04});}a.hiss(420,1,{gain:.02*k,q:.7,rise:.4});},
  // 열차: 들어온다는 종, 문이 열리고 닫히는 바람 소리, 문 닫힘 알림
  incoming:a=>{[659,880,1047,880].forEach((f,i)=>a.tone(f,f,.34,{type:'triangle',gain:.07,delay:i*.17}));a.hiss(260,2.4,{gain:.12,q:.5,delay:.7,rise:1.6});a.hum(62,2.2,{gain:.05,to:46,delay:.8,rise:1.2});},
  slide:(a,k=1)=>{a.hiss(1500,.5,{gain:.1*k,q:.5,rise:.05});a.hum(180,.4,{gain:.03*k,to:120});a.thump({gain:.14*k,delay:.42,freq:70});},
  closing:(a,k=1)=>{for(let i=0;i<4;i++)a.tone(i%2?784:988,i%2?784:988,.13,{type:'triangle',gain:.07*k,delay:i*.16});a.hiss(1200,.45,{gain:.09*k,q:.5,delay:.7,rise:.1});a.thump({gain:.16*k,delay:1.15,freq:66});},
  // 단추와 가게
  beat:a=>{a.tone(120,46,.13,{type:'sine',gain:.42});a.hiss(7000,.03,{gain:.06});},
  switch:a=>{a.tone(660,880,.06,{type:'triangle',gain:.16});a.hiss(3000,.02,{gain:.1});},
  buy:a=>{[784,1175,1568].forEach((f,i)=>a.tone(f,f,.16,{type:'triangle',gain:.11,delay:i*.07}));},
  refuse:a=>{for(const d of[0,.12])a.synth(130,.09,{gain:.12,delay:d,type:'square',open:4});},
  upgrade:a=>{a.hum(110,.7,{gain:.1,to:440});a.glitch(6,.06,{gain:.03,delay:.1,freq:880});chord(a,[440,554,659,880],.6,{delay:.62});a.thump({gain:.35,delay:.62});},
  potion:a=>{[392,494,587,784].forEach((f,i)=>a.tone(f,f*1.12,.12,{type:'triangle',gain:.12,delay:i*.065}));},
  // 자랄 때와 찾았을 때
  xp:a=>[988,1319].forEach((f,i)=>a.tone(f,f,.07,{type:'triangle',gain:.06,delay:.08+i*.055})),
  levelup:a=>{[440,554,659,880,1109].forEach((f,i)=>a.synth(f,.35,{gain:.09,delay:i*.075}));chord(a,[440,554,659,880],1,{gain:.075,delay:.42});a.thump({gain:.4,delay:.42});},
  found:a=>{a.hum(110,1.4,{gain:.09});chord(a,[330,494,659,988],1.2,{gain:.08,delay:.1,step:.12});},
  clear:a=>{[[440,554,659],[494,622,740],[554,659,880]].forEach((n,i)=>{chord(a,n,i===2?1.4:.32,{gain:.085,delay:i*.3});a.thump({gain:.38,delay:i*.3});});a.glitch(8,.075,{gain:.02,delay:.62,freq:1100});},
  // 탈것: 빛으로 지어지며 올라가는 음, 거꾸로 꺼지는 음, 기차가 떠날 때와 역에 닿을 때의 종, 승강기
  ride:a=>{a.hum(73,.55,{gain:.06,to:220});a.glitch(9,.04,{gain:.022,freq:740});a.hiss(1600,.45,{gain:.09,q:.7,rise:.3});a.thump({gain:.32,delay:.42,freq:64});chord(a,[440,659],.4,{gain:.035,delay:.42});},
  unride:a=>{a.synth(330,.45,{gain:.08,to:62});a.glitch(6,.045,{gain:.02,delay:.05,freq:520});a.hiss(900,.35,{gain:.08,q:.6,rise:.04});},
  board:a=>{[784,988,1175].forEach((f,i)=>{a.tone(f,f,.5,{type:'triangle',gain:.09,delay:i*.15});a.tone(f*2,f*2,.2,{gain:.018,delay:i*.15});});a.hiss(700,.5,{gain:.1,q:.5,delay:.5,rise:.15});a.thump({gain:.2,delay:.95,freq:74});},
  arrive:a=>{[1047,784,880,587].forEach((f,i)=>{a.tone(f,f,.7,{type:'triangle',gain:.075,delay:i*.2});a.tone(f/2,f/2,.6,{gain:.05,delay:i*.2});});a.hiss(800,.55,{gain:.08,q:.5,delay:.85,rise:.2});},
  lift:a=>{a.hum(98,.8,{gain:.08,to:196,rise:.12});a.tone(1175,1175,.3,{type:'triangle',gain:.07,delay:.55});a.thump({gain:.16,delay:.75,freq:70});},
  // 문과 이동
  door:a=>{a.hum(150,.6,{gain:.14,to:50});a.hiss(900,.5,{gain:.13,q:.6,rise:.1});a.thump({gain:.55,delay:.55,freq:66});},
  travel:a=>{a.hum(82,.9,{gain:.11,to:330});a.hiss(1200,.8,{gain:.14,q:.6,rise:.45});a.glitch(6,.05,{gain:.03,delay:.62,freq:990});},
  // 몬스터의 공격
  roar:a=>{a.hum(98,1,{gain:.24,to:41});a.synth(147,.8,{gain:.1,to:73,type:'square',open:4});a.hiss(700,.8,{gain:.22,q:.5,rise:.14});},
  arrow:a=>{a.zip(1300,280,.13,{gain:.13});a.hiss(1800,.05,{gain:.12});},
  thud:a=>{a.thump({gain:.5,freq:82});a.hiss(700,.09,{gain:.3,q:.6});},
  spore:a=>{a.zip(420,120,.2,{gain:.18});a.hiss(1300,.24,{gain:.1,rise:.04});},
  flame:a=>{a.hiss(480,.55,{gain:.32,q:.5,rise:.06});a.synth(92,.5,{gain:.08,to:60});},
  vines:a=>{a.glitch(7,.04,{gain:.04,freq:300});a.tone(88,170,.25,{type:'triangle',gain:.34});a.hiss(850,.25,{gain:.18,q:.6});},
  ice:a=>{[1319,1568,1976].forEach((f,i)=>a.tone(f,f*.98,.3,{type:'triangle',gain:.06,delay:i*.045}));a.tone(80,40,.35,{gain:.42});a.hiss(3200,.3,{gain:.08,rise:.03});},
  gun:a=>{a.zip(900,140,.16,{gain:.16});a.hiss(1400,.09,{gain:.16});a.synth(70,.16,{gain:.16,type:'sine',open:4});},
  zap:a=>{a.glitch(6,.034,{gain:.06,freq:700});a.synth(110,.26,{gain:.13,type:'square',open:12});},
  splash:a=>{a.hiss(700,.42,{gain:.32,q:.5});a.tone(120,48,.3,{gain:.4});},
  slam:a=>{a.thump({gain:.8,freq:56});a.synth(73,.5,{gain:.16,to:36});a.hiss(200,.35,{gain:.4,type:'lowpass'});},
};
