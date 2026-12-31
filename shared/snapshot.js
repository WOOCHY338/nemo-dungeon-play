const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
// Socket.IO is ordered and reliable. Rejoining starts a new full baseline.
// 바뀐 대상만, 그 안에서도 바뀐 값만 보낸다. 걷는 몬스터는 자리와 방향만 실린다.
const patch=(old,now)=>{if(!old)return now;const out={id:now.id};for(const k in now)if(!equal(old[k],now[k]))out[k]=now[k];return out;};
export function deltaSnapshot(previous,current){
  if(!previous)return {...current,full:true};
  const changes=key=>{const old=new Map(previous[key].map(x=>[x.id,x])),now=new Set(current[key].map(x=>x.id));return {changed:current[key].map(x=>patch(old.get(x.id),x)).filter(x=>Object.keys(x).length>1),removed:previous[key].filter(x=>!now.has(x.id)).map(x=>x.id)};};
  const players=changes('players'),monsters=changes('monsters');
  return {tick:current.tick,count:current.count,self:patch(previous.self,current.self),players:players.changed,monsters:monsters.changed,removedPlayers:players.removed,removedMonsters:monsters.removed};
}
export function mergeSnapshot(previous,next){
  if(next.full||!previous)return next;
  const merge=(key,removed)=>{const map=new Map(previous[key].map(x=>[x.id,x]));for(const id of removed??[])map.delete(id);for(const x of next[key])map.set(x.id,{...map.get(x.id),...x});return [...map.values()];};
  return {...next,self:{...previous.self,...next.self},players:merge('players',next.removedPlayers),monsters:merge('monsters',next.removedMonsters)};
}
