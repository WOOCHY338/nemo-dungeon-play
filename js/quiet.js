// quiet.js — 화면 글자와 표시를 똑같은 값으로 다시 적는 일을 건너뛴다. 값이 그대로여도 다시 적으면 브라우저가 화면 배치를 새로 계산하기 때문이다.
const quiet=(proto,name,same)=>{const d=proto&&Object.getOwnPropertyDescriptor(proto,name);if(d?.set)Object.defineProperty(proto,name,{...d,set(v){if(!same(this,v,d.get))d.set.call(this,v);}});};
if(typeof HTMLElement!=='undefined'){
  quiet(Node.prototype,'textContent',(e,v,get)=>e.nodeType===1&&v!=null&&e.childNodes.length===(v===''?0:1)&&e.childElementCount===0&&get.call(e)===String(v));
  quiet(HTMLElement.prototype,'hidden',(e,v,get)=>typeof v==='boolean'&&get.call(e)===v);
  for(const k of['value','max'])quiet(globalThis.HTMLProgressElement?.prototype,k,(e,v,get)=>e.hasAttribute(k)&&get.call(e)===Number(v));
  for(const k of['value','max','min','low','high','optimum'])quiet(globalThis.HTMLMeterElement?.prototype,k,(e,v,get)=>e.hasAttribute(k)&&get.call(e)===Number(v));
}
