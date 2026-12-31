// icons.js — 도구 칸에 그리는 네모 그림. 글자 하나가 한 칸이고 색은 INK를 따른다. 그림 파일 없이 여기서 바로 고칠 수 있다.
const INK={k:'#070817',s:'#e2ecff',d:'#8ea2cc',b:'#26e2ff',c:'#ff3d96',w:'#3c4668',r:'#ff3b66',g:'#7df0c8',p:'#fade34'};
const ART={
 sword:['..........kk','.........ksk','........kssk','.......kssk.','......kssk..','.....kssk...','.kk.kssk....','.kbkdsk.....','..kbdk......','..kwbbk.....','.kwk.kk.....','.kk.........'],
 axe:['....kkkk....','...ksssskk..','..kssddbwk..','..ksddkbwk..','..ksdkkwbk..','..kskkwwk...','...kkkwk....','....kwwk....','...kwwk.....','..kbwk......','.kbbk.......','..kk........'],
 spear:['.........kkk','........kssk','.......ksssk','......kssdk.','.......kdkk.','......kbk...','.....kwk....','....kwk.....','...kwk......','..kwk.......','.kbk........','.kk.........'],
 hammer:['...kkkkk....','..kcccbbk...','.kcccbbddk..','.kccbbdddk..','.kcbbdddk...','..kkkwdk....','....kwwk....','....kwk.....','...kwwk.....','...kwk......','..kbbk......','..kkk.......'],
 potion:['....kkkk....','....kwwk....','....kppk....','....kppk....','...kppppk...','..kpprrppk..','..kprrrrpk..','..krrrrrrk..','..krrprrrk..','..krrrrrrk..','...kbbbbk...','....kkkk....'],
 gear:['....kkkk....','.kk.kbbk.kk.','.kbkkbbkkbk.','..kbbbbbbk..','kkbbbkkbbbkk','kbbbkddkbbbk','kbbbkddkbbbk','kkbbbkkbbbkk','..kbbbbbbk..','.kbkkbbkkbk.','.kk.kbbk.kk.','....kkkk....'],
 bike:['............','.......kkk..','......kbbk..','.kk..kkkbkk.','kcckkddkkk..','.kkdssddck..','.kkkdddkkkk.','kbbbkkkkbbbk','kbkbkddkbkbk','kbbbkkkkbbbk','.kkk....kkk.','............'],
 car:['............','............','....kkkkk...','...kbbkbbk..','..kbbbkbbbk.','kkkkkkkkkkkk','kcddssssddpk','kkkddddddkkk','..kkkkkkkk..','.kbbk..kbbk.','..kk....kk..','............'],
 map:['............','.kkkkkkkkkk.','.kppppcpppk.','.kpggppcppk.','.kpgggpcppk.','.kppgppcppk.','.kpppppcprk.','.kpccccpppk.','.kpcpppggpk.','.krppppggpk.','.kkkkkkkkkk.','............'],
};
export function icon(name){
 const rows=ART[name],cv=document.createElement('canvas');cv.width=cv.height=12;cv.className='icon';cv.setAttribute('aria-hidden','true');const c=cv.getContext('2d');
 rows.forEach((row,y)=>[...row].forEach((k,x)=>{if(INK[k]){c.fillStyle=INK[k];c.fillRect(x,y,1,1);}}));return cv;
}
