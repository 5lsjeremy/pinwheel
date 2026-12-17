// PINWHEEL_A5_M3_V5_CONSOLIDATED
import * as B from '@babylonjs/core/Legacy/legacy';
import {createFloorPainter} from './floor-tiles-m3.js';
export function installFloorBuildController(scene,canvas,camera,onActivate){
 const painter=createFloorPainter(scene),catalog=document.querySelector('#catalog');
 if(!catalog)throw new Error('Floor catalog missing');
 const button=document.createElement('button');button.type='button';button.textContent='Floor Tiles';catalog.appendChild(button);
 const panel=document.createElement('div');panel.style.cssText='display:none;grid-column:1/-1;grid-template-columns:1fr 1fr;gap:6px;padding:8px;background:#1b1425;border:1px solid #745b85;border-radius:9px';catalog.appendChild(panel);
 let active=false,mode='brush',style='wood',drag=null,selection=null,editor=null,patternSize=3,pattern=Array(9).fill('wood');
 const colors={concrete:'#4b4652',wood:'#8c6347',arcade:'#322641',carpet:'#41344d'};
 function status(t){const n=document.querySelector('#selection');if(n)n.textContent=t}
 function control(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;panel.appendChild(b);b.addEventListener('click',fn);return b}
 for(const [label,value] of [['Concrete','concrete'],['Wood','wood'],['Arcade','arcade'],['Carpet','carpet']])control(label,()=>{style=value;status('Material: '+label)});
 const modes={};for(const name of ['Brush','Rectangle','Select','Mosaic'])modes[name.toLowerCase()]=control(name,()=>setMode(name.toLowerCase()));
 function setMode(m){mode=m;drag=null;shadow.setEnabled(false);for(const [name,b] of Object.entries(modes))b.classList.toggle('active',name===m);status('Floor mode: '+m)}
 control('Clear selected',()=>{if(!selection)return status('Select tiles first');for(let x=selection.x0;x<=selection.x1;x++)for(let z=selection.z0;z<=selection.z1;z++)if(typeof painter.erase==='function')painter.erase(x,z);selection=null;shadow.setEnabled(false);status('Selected tiles cleared')});
 control('Undo last tile',()=>status(typeof painter.undo==='function'&&painter.undo()?'Last tile restored':'Nothing to undo'));
 control('Clear all',()=>{painter.clear();selection=null;shadow.setEnabled(false);status('All painted tiles cleared')});
 const mosaicBtn=control('Edit mosaic',()=>openEditor());mosaicBtn.style.gridColumn='1/-1';
 const mat=new B.StandardMaterial('V5 selection shadow',scene);mat.diffuseColor=B.Color3.FromHexString('#50e3bc');mat.alpha=.28;
 const shadow=B.MeshBuilder.CreateBox('V5 selection shadow',{width:1,height:.025,depth:1},scene);shadow.material=mat;shadow.isPickable=false;shadow.setEnabled(false);
 function rect(a,b){return {x0:Math.max(-11,Math.min(a.x,b.x)),x1:Math.min(11,Math.max(a.x,b.x)),z0:Math.max(-9,Math.min(a.z,b.z)),z1:Math.min(9,Math.max(a.z,b.z))}}
 function show(r){shadow.scaling.set(Math.max(1,r.x1-r.x0+1),1,Math.max(1,r.z1-r.z0+1));shadow.position.set((r.x0+r.x1)/2,-.018,(r.z0+r.z1)/2);shadow.setEnabled(true)}
 function point(){const ray=scene.createPickingRay(scene.pointerX,scene.pointerY,B.Matrix.Identity(),camera);if(Math.abs(ray.direction.y)<.000001)return null;const t=-ray.origin.y/ray.direction.y;if(t<=0)return null;const p=ray.origin.add(ray.direction.scale(t));return {x:Math.max(-11,Math.min(11,Math.round(p.x))),z:Math.max(-9,Math.min(9,Math.round(p.z)))}}
 function stroke(a,b){let x=a.x,z=a.z;const dx=Math.abs(b.x-x),dz=Math.abs(b.z-z),sx=x<b.x?1:-1,sz=z<b.z?1:-1;let err=dx-dz;
  for(let i=0;i<50;i++){painter.put(x,z,style);if(x===b.x&&z===b.z)break;const e=2*err;if(e>-dz){err-=dz;x+=sx}if(e<dx){err+=dx;z+=sz}}
 }
 function stamp(p){for(let z=0;z<patternSize;z++)for(let x=0;x<patternSize;x++)painter.put(p.x+x,p.z+z,pattern[z*patternSize+x])}
 function stop(){active=false;drag=null;selection=null;shadow.setEnabled(false);panel.style.display='none';button.classList.remove('active');if(editor){editor.remove();editor=null}}
 button.addEventListener('click',()=>{if(active){stop();return}onActivate();active=true;panel.style.display='grid';button.classList.add('active');setMode('brush')});
 canvas.addEventListener('pointerdown',e=>{if(!active||e.button!==0)return;const p=point();if(!p)return;drag={id:e.pointerId,start:p,last:p};canvas.setPointerCapture(e.pointerId);
  if(mode==='brush')painter.put(p.x,p.z,style);if(mode==='mosaic'){stamp(p);drag=null}if(mode==='rectangle'||mode==='select')show(rect(p,p));e.preventDefault();e.stopImmediatePropagation()},true);
 canvas.addEventListener('pointermove',e=>{if(!active||!drag||drag.id!==e.pointerId)return;const p=point();if(!p)return;
  if(mode==='brush')stroke(drag.last,p);if(mode==='rectangle'||mode==='select')show(rect(drag.start,p));drag.last=p;e.preventDefault();e.stopImmediatePropagation()},true);
 canvas.addEventListener('pointerup',e=>{if(!active||e.button!==0)return;if(drag&&drag.id===e.pointerId){const p=point()||drag.last;const r=rect(drag.start,p);
  if(mode==='brush')stroke(drag.last,p);if(mode==='rectangle')painter.paintRect(r.x0,r.z0,r.x1,r.z1,style);if(mode==='select'){selection=r;show(r)}else shadow.setEnabled(false);
  drag=null}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation()},true);
 canvas.addEventListener('pointercancel',()=>{drag=null;if(mode!=='select')shadow.setEnabled(false)},true);
 window.addEventListener('keydown',e=>{if(active&&e.key==='Escape')stop()},true);
 function openEditor(){if(editor){editor.remove();editor=null;return}const w=document.createElement('section');w.style.cssText='position:absolute;right:15px;top:95px;z-index:100;background:#1b1425;color:white;border:1px solid #a77bc0;border-radius:12px;padding:12px;width:260px';
  const title=document.createElement('strong');title.textContent='Mosaic editor';w.appendChild(title);const sizes=document.createElement('select');for(const n of [2,3,4,5]){const o=document.createElement('option');o.value=n;o.textContent=n+' x '+n;sizes.appendChild(o)}sizes.value=String(patternSize);w.appendChild(sizes);
  const grid=document.createElement('div');grid.style.cssText='display:grid;gap:4px;margin:12px 0';w.appendChild(grid);
  function draw(){grid.replaceChildren();grid.style.gridTemplateColumns=`repeat(${patternSize},1fr)`;pattern.forEach((value,i)=>{const cell=document.createElement('button');cell.type='button';cell.setAttribute('aria-label','Mosaic cell '+(i+1));cell.style.cssText='height:35px;border:1px solid #b4a3c6';cell.style.background=colors[value];cell.addEventListener('click',()=>{pattern[i]=style;draw()});grid.appendChild(cell)})}
  sizes.addEventListener('change',()=>{patternSize=Number(sizes.value);pattern=Array(patternSize*patternSize).fill(style);draw()});draw();const done=document.createElement('button');done.textContent='Use pattern';done.addEventListener('click',()=>{setMode('mosaic');w.remove();editor=null});w.appendChild(done);document.querySelector('#app').appendChild(w);editor=w;
 }
 return {painter,stop};
}