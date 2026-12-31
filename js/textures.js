// textures.js — toon-tiles.js의 그림을 텍스처 배열 하나로 묶고, 땅과 건물 재질이 그 배열을 읽게 한다.
// 꼭짓점 uv: x는 그림의 가로 자리(0~1), y는 층 번호*2+.5+세로 자리다. 층이 배열에 따로 있어서 밉맵이 섞이지 않고 멀리서도 깨끗하다.
import { TILES as NAMES } from './blocks.js';
import { TILES as PAINT,SIZE,Brush } from './toon-tiles.js';
const CLEAR=new Set(['glass','water']); // 알파가 불투명도인 그림
const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});

export function buildAtlas(THREE,createCanvas=make){
  const n=NAMES.length,data=new Uint8Array(SIZE*SIZE*4*n),brush=new Brush(createCanvas),tileIndex={};
  NAMES.forEach((name,i)=>{
    tileIndex[name]=i;brush.start();(PAINT[name]??(b=>b.base('#f0f')))(brush);const at=i*SIZE*SIZE*4,img=brush.c.getImageData(0,0,SIZE,SIZE).data;data.set(img,at);
    if(!CLEAR.has(name)){const glow=brush.g.getImageData(0,0,SIZE,SIZE).data;for(let k=0;k<img.length;k+=4)data[at+k+3]=glow[k];}
  });
  const texture=new THREE.DataArrayTexture(data,SIZE,SIZE,n);texture.format=THREE.RGBAFormat;texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;
  const time={value:0},uniforms={uTiles:{value:texture},uTileTime:time};
  const layer=name=>tileIndex[name].toFixed(1);
  // 물은 천천히 흐르고 전광판은 뚝뚝 끊기며 넘어간다.
  const glsl=`uniform highp sampler2DArray uTiles;uniform float uTileTime;
vec4 nwTile(vec2 uv){float l=floor(uv.y*.5);vec2 q=vec2(uv.x,uv.y-l*2.0-.5),a=dFdx(uv),b=dFdy(uv);
if(l==${layer('water')})q+=vec2(uTileTime*.012+sin(uTileTime*.5+q.y*6.283)*.012,uTileTime*.007);else if(l==${layer('city_green')})q.y-=floor(uTileTime*5.0)*.03125;else if(l==${layer('city_purple')})q.y+=floor(uTileTime*10.0)*.0125;
return textureGrad(uTiles,vec3(q,l),a,b);}`;
  return {texture,uniforms,glsl,tileIndex,tileCount:n,tick:seconds=>{time.value=seconds%1000;}};
}
// 재질이 배열을 읽게 고친다. solid면 알파를 빛으로 쓴다.
export function useTiles(shader,atlas,solid){
  Object.assign(shader.uniforms,atlas.uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTile;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTile=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTile;\n'+atlas.glsl)
    .replace('#include <map_fragment>','vec4 nwTexel=nwTile(vTile);'+(solid?'diffuseColor.rgb*=nwTexel.rgb;':'diffuseColor*=nwTexel;'));
}
