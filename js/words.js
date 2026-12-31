// words.js — 앞말의 받침에 맞춰 조사를 붙인다.
export const josa=(word,a,b)=>{const code=word.charCodeAt(word.length-1)-0xac00;return word+(code>=0&&code%28?a:b);};
// '으로/로'는 ㄹ 받침 뒤에서 '로'가 된다.
export const toward=word=>{const last=(word.charCodeAt(word.length-1)-0xac00)%28;return word+(last&&last!==8?'으로':'로');};
