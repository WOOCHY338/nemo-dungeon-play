// builder.js — 땅과 건물을 만드는 일꾼(build-worker.js)에게 일을 시키고 결과를 받아 두는 곳. 일꾼을 쓸 수 없으면 ready가 false로 남고 게임이 예전처럼 직접 만든다.
import * as T from '../lib/three.module.js';
import { unpack } from './pack.js';
import { HANDHELD } from './device.js';
import { paintAway,showScreens } from './screens.js';
export class Builder{
  constructor(world,seed){
    this.ready=false;this.asked=new Set();this.done=[];this.wanted=new Set();this.tiles=[];this.most=10;this.lanes=new Map();this.painting=false;this.world=world;
    try{const w=this.worker=new Worker(new URL('./build-worker.js'+(HANDHELD?'?hand':''),import.meta.url),{type:'module'});w.onmessage=({data:m})=>{if(m.kind==='ready'){this.ready=true;if(m.draw)paintAway((t,calm)=>{if(!this.ready)return false;if(!this.painting){this.painting=true;this.ask({kind:'screen',t,calm});}return true;});}else if(m.kind==='lanes')this.lanes.set(m.city,m.lanes);else if(m.kind==='screen'){this.painting=false;showScreens(m.image);}else (m.kind==='tile'?this.tiles:this.done).push(m);};w.onerror=w.onmessageerror=()=>this.stop();w.postMessage({kind:'start',seed,tileIndex:world.atlas.tileIndex});}catch{this.stop();}
  }
  ask(m){this.worker.postMessage(m);}
  open(s){return s&&{body:unpack(T,s.body,s.attrs),shade:unpack(T,s.shade,s.attrs),board:unpack(T,s.board,s.attrs),road:unpack(T,s.road,s.attrs),glow:s.glow,detail:s.detail.map(d=>({g:unpack(T,d.g,s.attrs),shade:unpack(T,d.shade,s.attrs)}))};}
  // 일꾼이 멈추면 맡긴 일을 잊고 게임이 직접 만들게 한다.
  stop(){this.worker?.terminate();this.worker=null;this.ready=this.painting=false;this.asked.clear();this.wanted.clear();this.done.length=this.tiles.length=0;this.world._idle=false;}
}
