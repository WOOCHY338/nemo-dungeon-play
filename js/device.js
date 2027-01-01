// device.js — 손으로 드는 기기(휴대전화, 태블릿)인가. 화면이 작고 점이 촘촘해서, 눈에 띄지 않는 곳의 일을 줄인다.
export const HANDHELD=(()=>{try{return matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;}catch{return false;}})();
