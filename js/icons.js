// icons.js — 도구 칸에 그리는 만화 그림. 굵은 외곽선 안에 밝은 면과 그늘 두 단으로 칠한다. 그림 파일 없이 여기서 바로 고칠 수 있다. 칸은 48x48이다.
const K='#070817',S='#eef4ff',D='#8ea2cc',B='#26e2ff',C='#ff2e88',W='#46518f',Y='#ffdc1c',O='#ff9a2e',G='#4be8a8';
const pen=c=>{
  // 여러 도형을 한 번에 두른 뒤 채워 외곽선이 바깥에만 남게 한다
  const shape=(d,fill)=>({p:new Path2D(d),fill}),draw=(...list)=>{c.lineJoin=c.lineCap='round';c.strokeStyle=K;c.lineWidth=5;for(const s of list)c.stroke(s.p);for(const s of list){c.fillStyle=s.fill;c.fill(s.p);}},plain=(d,fill)=>{c.fillStyle=fill;c.fill(new Path2D(d));},line=(d,color,w=2)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));};
  return {shape,draw,plain,line};
};
const disc=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0Z`;
const ART={
 sword({shape:s,draw,plain,line}){draw(s('M43 4L40 17L20 37L12 29L32 8Z',S),s('M9 24L25 40L21 43L6 28Z',C),s('M11 34L15 38L8 45L4 41Z',W));plain('M43 4L40 17L20 37L16 33Z',D);line('M38 10L17 31',B,2.6);},
 axe({shape:s,draw,plain,line}){draw(s('M30 9L35 13L13 45L7 41Z',W),s('M20 5Q36 0 44 14Q46 25 39 33Q35 21 19 17Z',S));plain('M33 4Q42 7 44 14Q46 25 39 33Q38 16 33 4Z',D);line('M37 6Q44 15 41 28',C,3);line('M27 20L13 40',B,2);},
 spear({shape:s,draw,plain,line}){draw(s('M31 14L35 18L9 45L4 41Z',W),s('M44 4L41 21L31 23L26 17L28 7Z',S));plain('M44 4L41 21L31 23L29 20Z',D);line('M40 8L31 18',C,2.6);line('M27 22L10 40',Y,2);},
 hammer({shape:s,draw,plain,line}){draw(s('M24 20L29 24L13 45L6 40Z',W),s('M10 10L23 2L43 17L38 31L28 28L8 21Z',O));plain('M43 17L38 31L28 28L33 11Z','#c25a1c');line('M15 9L13 21M36 13L31 28',Y,3);line('M22 27L13 39',B,2);},
 potion({shape:s,draw,plain,line}){draw(s('M18 5H30V17Q41 23 40 33Q39 44 24 44Q9 44 8 33Q7 23 18 17Z','#ffe3ee'),s('M16 3H32V9H16Z',W));plain('M10 28Q17 24 24 28T38 28Q41 42 24 42Q7 42 10 28Z',C);plain('M30 29Q36 26 38 28Q40 41 26 42Q35 38 30 29Z','#b8145e');line('M14 24Q15 20 19 18','#fff',3);plain('M22 31h4v3h3v4h-3v3h-4v-3h-3v-4h3Z','#fff');},
 gear({shape:s,draw,plain}){const t=[...Array(8)].map((_,i)=>{const a=i*Math.PI/4,p=(r,o)=>`${(24+Math.cos(a+o)*r).toFixed(1)} ${(24+Math.sin(a+o)*r).toFixed(1)}`;return `${i?'L':'M'}${p(14,-.3)}L${p(20,-.18)}L${p(20,.18)}L${p(14,.3)}`;}).join('')+'Z';draw(s(t,B));plain('M35 13L38 26L30 38L18 38Q34 34 33 13Z','#1292c4');draw(s(disc(24,24,6),Y));},
 bike({shape:s,draw,plain,line}){draw(s(disc(11,33,9),W),s(disc(38,33,9),W),s('M6 21L15 15L27 18L33 12L38 15L44 29L36 27L30 34L17 34L13 25Z',Y));for(const x of[11,38]){plain(disc(x,33,6),K);line(disc(x,33,5.4),B,2.6);}plain('M17 34L30 34L36 27L20 26Z',C);line('M31 10L38 8',K,4);line('M7 21L12 18',C,3);},
 car({shape:s,draw,plain,line}){draw(s('M3 27Q5 20 14 19Q20 10 29 10Q38 11 41 20Q46 22 45 30Q42 35 34 35H10Q3 34 3 27Z',Y));plain('M17 19Q22 13 28 13Q35 14 37 20Z','#17324e');line('M21 17L25 14',B,2.4);plain('M3 28Q22 33 45 28Q43 35 34 35H10Q4 34 3 28Z',O);line('M4 25L9 24',S,3);line('M42 25H45',C,3);line('M11 41H20M29 41H38',B,3.6);},
 boat({shape:s,draw,plain,line}){draw(s('M3 27H45Q43 39 34 40H13Q5 38 3 27Z',O),s('M15 27V13H33V27Z',S),s('M12 9H36V14H12Z',C));plain('M4 31H44Q42 39 34 40H13Q6 38 4 31Z','#c25a1c');plain('M19 17H24V22H19ZM26 17H30V22H26Z','#17324e');line('M3 45Q8 41 13 45T23 45T33 45T43 45',B,3);},
 sub({shape:s,draw,plain,line}){draw(s('M19 15V7H30V15Z',O),s('M7 28Q7 15 23 15H31Q44 16 45 28Q44 41 31 41H23Q7 41 7 28Z',Y),s('M9 28L2 20V36Z',C));plain('M8 32H45Q43 41 31 41H23Q9 41 8 32Z',O);draw(s(disc(32,26,6),B));line('M29 24Q30 22 32 22','#fff',2.4);draw(s(disc(19,27,3.4),B));line('M30 7H36',K,4);},
 quest({shape:s,draw,plain,line}){draw(s('M8 6H35Q41 6 41 12V42H14Q8 42 8 36Z',S));plain('M35 6Q41 6 41 12V42H33Z',D);draw(s('M24 11H30L29 26H25Z',C),s(disc(27,32,2.8),C));line('M14 14H19M14 21H19M14 28H19',B,3);},
 map({shape:s,draw,plain,line}){draw(s('M4 10L17 5L31 10L44 5V38L31 43L17 38L4 43Z',S));plain('M17 5L31 10V43L17 38Z',D);line('M9 32Q15 22 23 27T38 15',C,3);line('M9 16L14 14M24 14L27 15',G,3);draw(s('M37 21Q30 14 31 10Q32 4 37 4Q43 4 43 10Q43 14 37 21Z',Y));plain(disc(37,10,2.4),K);},
};
export function icon(name){
 const cv=document.createElement('canvas');cv.width=cv.height=96;cv.className='icon';cv.setAttribute('aria-hidden','true');const c=cv.getContext('2d');c.scale(2,2);ART[name](pen(c));return cv;
}
