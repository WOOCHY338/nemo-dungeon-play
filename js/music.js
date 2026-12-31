// music.js — 배경음악. 광장과 던전에서 한 곡씩 끊김 없이 반복한다. 효과음과 같은 소리 크기 설정을 따른다.
// 파일은 tools/nemodungeon-music/build.mjs가 [앞 0.2초 + 곡 32초 + 뒤 0.2초]로 만든다. 앞뒤도 반복한 소리라서
// 브라우저마다 mp3 앞의 빈 구간을 다르게 처리해도 loopStart~loopEnd는 늘 이어진다.
import {protectedDistance} from './plaza.js';
export const TRACKS={plaza:new URL('../assets/music/plaza.mp3',import.meta.url),dungeon:new URL('../assets/music/dungeon.mp3',import.meta.url)};
const LENGTH=32,PAD=.2,LEVEL=.9,FADE_IN=.4,FADE_OUT=.6,LINGER=3;
// 광장에서 나갈 때는 들어올 때보다 넉넉히 멀어져야 끈다. 가장자리에서 켜졌다 꺼졌다 하지 않는다.
export function trackFor(state,self,playing=null){
  if(!self||(state!=='play'&&state!=='loading'))return null;
  if(self.place.k==='dungeon')return 'dungeon';
  return protectedDistance(self.body.pos.x,self.body.pos.z)<=(playing==='plaza'?10:2)?'plaza':null;
}
const fetchFile=async url=>{const r=await fetch(url);if(!r.ok)throw Error(r.status);return r.arrayBuffer();};
export class Music{
  constructor(audio,load=fetchFile){this.audio=audio;this.load=load;this.files=new Map();this.voices=new Map();this.name=null;}
  // 0.2초마다 불린다. 지금 나와야 할 곡 이름(없으면 null)을 받는다.
  update(name){
    this.name=name;const c=this.audio.context;if(!c)return;
    for(const [key,v] of this.voices)if(key!==name){
      if(v.until===null){v.until=c.currentTime+LINGER;this.ramp(v,0,FADE_OUT);}
      else if(c.currentTime>=v.until){v.source.stop();v.source.disconnect();v.gain.disconnect();this.voices.delete(key);}
    }
    if(!name)return;
    const v=this.voices.get(name);if(v){if(v.until!==null){v.until=null;this.ramp(v,LEVEL,FADE_IN);}return;}
    if(c.state!=='running'||this.audio.volume<=0)return;
    const file=this.files.get(name);if(file){if(file.buffer)this.start(name,file.buffer);return;}
    const entry={buffer:null};this.files.set(name,entry);
    this.load(TRACKS[name]).then(data=>c.decodeAudioData(data)).then(buffer=>{entry.buffer=buffer;}).catch(()=>{}); // 받지 못하면 음악 없이 논다
  }
  start(name,buffer){
    const c=this.audio.context,source=c.createBufferSource(),gain=c.createGain(),v={source,gain,until:null};
    source.buffer=buffer;source.loop=true;source.loopStart=PAD/2;source.loopEnd=PAD/2+LENGTH;gain.gain.value=0;
    source.connect(gain);gain.connect(this.audio.out);source.start(0,PAD);this.voices.set(name,v);this.ramp(v,LEVEL,FADE_IN);
  }
  ramp(v,level,seconds){const c=this.audio.context;v.gain.gain.cancelScheduledValues(c.currentTime);v.gain.gain.setTargetAtTime(level,c.currentTime,seconds);}
}
