// PINWHEEL_A5_M3_RECTANGLE_V2
import * as B from '@babylonjs/core/Legacy/legacy';
export function createFloorPainter(scene){
 const tiles=new Map();const history=[];
 const palettes={concrete:'#4b4652',wood:'#8c6347',arcade:'#322641',carpet:'#41344d'};
 const materials={};for(const [name,hex] of Object.entries(palettes)){const m=new B.StandardMaterial('M3 floor '+name,scene);m.diffuseColor=B.Color3.FromHexString(hex);m.specularColor=new B.Color3(.09,.08,.08);materials[name]=m}
 function put(x,z,style='concrete',record=true){if(!materials[style])throw new Error('Unknown floor style '+style);if(Math.abs(x)>11||Math.abs(z)>9)return;
  const key=x+':'+z;const existing=tiles.get(key);const previous=existing?.style||null;
  if(previous===style)return;
  if(record)history.push({key,previous});
  if(existing){existing.mesh.material=materials[style];existing.style=style;return}
  const mesh=B.MeshBuilder.CreateBox('M3 floor tile',{width:.985,height:.025,depth:.985},scene);mesh.position.set(x,-.042,z);mesh.material=materials[style];mesh.isPickable=false;tiles.set(key,{mesh,style});
 }
 function remove(key){const old=tiles.get(key);if(old){old.mesh.dispose();tiles.delete(key)}}
 function undo(){const item=history.pop();if(!item)return false;const [x,z]=item.key.split(':').map(Number);if(item.previous)put(x,z,item.previous,false);else remove(item.key);return true}
 function clear(){for(const v of tiles.values())v.mesh.dispose();tiles.clear();history.length=0}
 function paintArea(x0,z0,w,d,style){for(let x=x0;x<x0+w;x++)for(let z=z0;z<z0+d;z++)put(x,z,style)}
 function paintRect(x0,z0,x1,z1,style){const minX=Math.max(-11,Math.min(x0,x1)),maxX=Math.min(11,Math.max(x0,x1));const minZ=Math.max(-9,Math.min(z0,z1)),maxZ=Math.min(9,Math.max(z0,z1));for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++)put(x,z,style)}
 return {put,clear,paintArea,paintRect,undo,count:()=>tiles.size};
}