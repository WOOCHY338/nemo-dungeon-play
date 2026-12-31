export const DEFAULT_APPEARANCE=Object.freeze({face:1,color:8});
export const CHARACTER_KEY='nd-character-v1';
export function validAppearance(v){return !!v&&Number.isInteger(v.face)&&v.face>=0&&v.face<20&&Number.isInteger(v.color)&&v.color>=0&&v.color<10;}
export function appearance(v){return validAppearance(v)?{face:v.face,color:v.color}:{...DEFAULT_APPEARANCE};}
export function normalizeName(v){return typeof v==='string'?v.normalize('NFKC').trim().replace(/\s+/gu,' '):'';}
export function validName(v){const name=normalizeName(v);return [...name].length>=1&&[...name].length<=12&&!/[\p{C}<>]/u.test(name);}
export function readCharacter(store){try{const v=JSON.parse(store?.getItem(CHARACTER_KEY)||'null');return v?.version===1&&validName(v.name)&&validAppearance(v.appearance)?{version:1,name:normalizeName(v.name),appearance:appearance(v.appearance)}:null;}catch{return null;}}
export function writeCharacter(store,name,look){if(!validName(name)||!validAppearance(look))throw Error('이름과 외형을 확인해 주세요.');const character={version:1,name:normalizeName(name),appearance:appearance(look)};if(!store)throw Error('캐릭터를 저장하지 못했어요.');store.setItem(CHARACTER_KEY,JSON.stringify(character));return character;}
