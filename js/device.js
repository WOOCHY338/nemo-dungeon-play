// device.js — 손으로 드는 기기(휴대전화, 태블릿)인가. 화면이 작고 점이 촘촘해서, 눈에 띄지 않는 곳의 일을 줄인다.
// 뒤에서 땅과 건물을 만드는 일꾼(build-worker.js)에는 화면이 없으므로 주소로 알려 준다.
export const HANDHELD=(()=>{try{if(typeof window==='undefined')return /[?&]hand\b/.test(globalThis.location?.search??'');return matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;}catch{return false;}})();
