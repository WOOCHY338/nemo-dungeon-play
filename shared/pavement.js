// pavement.js — 매끈한 노면의 높이. 부딪히는 블록은 한 칸씩 계단이지만 화면의 길(js/road-mesh.js)과 그 위의 탈것, 사람은 이 높이를 따른다.
import { roadHits,VERGE } from './roads.js';
import { highwayHits } from './highway.js';
export const edgeOf=way=>way.half>5||way.town?way.half:VERGE; // 노면 끝까지의 거리. 고속도로에는 갓길이 없다
// (x,z)에서 높이 y와 가까운 노면 {h: 서는 높이, out: 노면 밖으로 나간 거리(안이면 0보다 작다)}. 길이 만나는 곳은 가까운 길일수록 크게 섞는다. 없으면 null
export function paved(x,z,y,reach=2){
 let sum=0,all=0,out=Infinity;for(const list of[roadHits(x,z,VERGE+1),highwayHits(x,z,7.5)])for(const o of list){const h=o.way.smooth(o.s)+1;if(Math.abs(h-y)>reach)continue;const e=edgeOf(o.way),w=Math.max(1e-4,1-o.d/(e+.6))**2;sum+=h*w;all+=w;out=Math.min(out,o.d-e);}
 return all?{h:sum/all,out}:null;
}
// 블록 위의 높이 y를 노면 위로 올린다. 뛰어올라 노면보다 높으면 그대로다.
export function lift(x,y,z){const p=paved(x,z,y+.6,1.5);if(!p||p.out>1||y>=p.h||p.h-y>2)return y;return y+(p.h-y)*(1-Math.max(0,p.out));}
// 길이 만나는 칸의 바닥 블록 높이. 두 높이가 섞인 노면보다 위로 올라오지 않게 낮춘다.
export function bed(x,z,y){
 if([...roadHits(x,z,VERGE+1),...highwayHits(x,z,7.5)].filter(o=>Math.abs(o.y-y)<3).length<2)return y;
 for(const [a,b]of[[0,0],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]]){const p=paved(x+a,z+b,y+1);if(p&&p.h<y+3&&p.h>y-2)y=Math.min(y,Math.floor(p.h+.03)-1);}return y;
}
