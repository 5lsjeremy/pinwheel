import { installFloorBuildController } from './floor-build-controller.js'; // PINWHEEL_A5_M3_FLOOR_BUILD_CONTROLLER_V1
import { createFloorPainter } from './floor-tiles-m3.js'; // PINWHEEL_A5_M3_UI_CLEAR_V1
import { installVisualA4 } from './visual-a4.js'; // PINWHEEL_A4_VISUAL_OVERHAUL_V1
import { installEnvironment } from './environment-m2.js'; // PINWHEEL_A3_M2_ENVIRONMENT_V1
import { hydrateAsset } from './asset-gateway.js'; // PINWHEEL_A3_ASSET_GATEWAY_V1
import * as B from '@babylonjs/core/Legacy/legacy';
import './style.css';
const canvas=document.querySelector('#scene');const engine=new B.Engine(canvas,true,{stencil:true});const scene=new B.Scene(engine);scene.clearColor=new B.Color4(.035,.028,.065,1);
const camera=new B.ArcRotateCamera('camera',-Math.PI/4,1.05,27,new B.Vector3(0,0,0),scene);camera.attachControl(canvas,true);camera.lowerRadiusLimit=12;camera.upperRadiusLimit=48;camera.wheelDeltaPercentage=.035;camera.panningSensibility=80;
const ambient=new B.HemisphericLight('ambient',new B.Vector3(0,1,0),scene);ambient.intensity=.8;const key=new B.DirectionalLight('key',new B.Vector3(-.5,-1,.6),scene);key.intensity=1.2;
function mat(name,color,emissive=0){const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.specularColor=new B.Color3(.22,.22,.22);if(emissive)m.emissiveColor=m.diffuseColor.scale(emissive);return m}
const floor=mat('warm concrete','#49434c'),wood=mat('lane wood','#b58255'),dark=mat('charcoal','#27212e'),purple=mat('purple','#552b70'),pink=mat('neon pink','#f24aaf',.4),blue=mat('electric blue','#3dbcf1',.3),gold=mat('gold','#e6ac46',.2),green=mat('felt','#176e50'),cream=mat('cream','#d4bba3');
function box(parent,name,w,h,d,x,y,z,material){const mesh=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.position.set(x,y,z);mesh.material=material;mesh.parent=parent;return mesh}
const ground=B.MeshBuilder.CreateGround('floor',{width:24,height:20},scene);ground.material=floor;ground.position.y=-.08;const grid=B.MeshBuilder.CreateGround('placement surface',{width:24,height:20},scene);grid.position.y=-.06;grid.isVisible=false;
for(let i=-12;i<=12;i+=2){box(null,'floor seam',.018,.012,20,i,-.065,0,dark)}for(let i=-10;i<=10;i+=2){box(null,'floor seam',24,.012,.018,0,-.065,i,dark)}
box(null,'rear wall',24,3,.25,0,1.4,10,dark);box(null,'left wall',.25,3,20,-12,1.4,0,dark);box(null,'rear neon',23,.06,.06,0,2.65,9.83,pink);
installEnvironment(scene);
const defs={Bowling:{w:3,d:7},Arcade:{w:2,d:2},Pool:{w:3,d:2},Snacks:{w:4,d:2},Reception:{w:4,d:2},'Laser tag':{w:5,d:5}};
const objects=[];let selected=null;let placing=null;let overhead=false;let seq=0;
function add(kind,x,z,rot=0){const spec=defs[kind];const root=new B.TransformNode(kind+' '+(++seq),scene);root.position.set(x,0,z);root.rotation.y=rot;const footprint=box(root,'base',spec.w,.16,spec.d,0,.04,0,dark);footprint.metadata={root};
if(kind==='Bowling'){box(root,'lane',2.45,.05,5.8,0,.18,0,wood);for(let i=-1;i<=1;i++)box(root,'lane stripe',.04,.018,5.4,i*.65,.22,0,cream);box(root,'pin deck',2.7,.4,.65,0,.4,2.8,purple);box(root,'ball return',.7,.6,1.2,0,.4,-2.7,dark);box(root,'scoring monitor',1.5,.8,.12,0,1.6,2.8,blue)}
if(kind==='Arcade'){box(root,'cabinet',1.1,2,1,0,1,0,purple);box(root,'screen',.85,.65,.04,0,1.45,-.53,blue);box(root,'controls',1,.18,.55,0,.95,-.68,gold)}
if(kind==='Pool'){box(root,'table',2.7,.2,1.45,0,.95,0,green);for(const x of [-1.15,1.15])for(const z of [-.55,.55])box(root,'leg',.12,.85,.12,x,.47,z,wood);box(root,'rim',2.9,.16,1.65,0,1.05,0,wood)}
if(kind==='Snacks'){box(root,'counter',3.6,1,1.3,0,.55,0,wood);box(root,'display',2.6,.6,.25,0,1.3,.35,gold);box(root,'back wall',3.8,2.3,.15,0,1.2,.9,dark);box(root,'neon',2.4,.14,.12,0,1.9,.77,pink)}
if(kind==='Reception'){box(root,'desk',3.6,1.05,1.1,0,.58,0,cream);box(root,'front panel',3.2,.55,.06,0,.6,-.58,purple);box(root,'light strip',3,.08,.08,0,.96,-.63,pink)}
if(kind==='Laser tag'){box(root,'arena',4.7,.12,4.7,0,.2,0,purple);for(const [x,z] of [[-1.5,-1],[1,1],[-.5,1.5],[1.5,-1.5]]){box(root,'cover',.8,1.4,.8,x,.8,z,dark);box(root,'light',.85,.08,.85,x,1.53,z,blue)}}
root.getChildMeshes().forEach(m=>m.metadata={root});objects.push({root,kind,spec});void hydrateAsset(kind,root,scene);return root}
function pickRoot(mesh){while(mesh){if(mesh.metadata?.root)return mesh.metadata.root;mesh=mesh.parent}return null}
function overlaps(kind,x,z,exclude){const a=defs[kind];if(Math.abs(x)+a.w/2>11.5||Math.abs(z)+a.d/2>9.5)return true;return objects.some(o=>o.root!==exclude&&Math.abs(o.root.position.x-x)<(o.spec.w+a.w)/2+.15&&Math.abs(o.root.position.z-z)<(o.spec.d+a.d)/2+.15)}
function setSelected(root){selected=root;document.querySelector('#selection').textContent=root?`Selected: ${objects.find(o=>o.root===root)?.kind||root.name}`:'Nothing selected'}
const catalog=document.querySelector('#catalog');Object.keys(defs).forEach(kind=>{const b=document.createElement('button');b.textContent=kind;b.addEventListener('click',()=>{placing=kind;setSelected(null);document.querySelectorAll('#catalog button').forEach(x=>x.classList.toggle('active',x===b));document.querySelector('#selection').textContent=`Place: ${kind}`});catalog.appendChild(b)});
// PINWHEEL_A3_M3_CONTROLS_V1
// Camera orbit is exclusively right-drag. Shift+right-drag pans.
// PINWHEEL_A3_M5_RIGHT_DRAG_V1
// Own right-drag rotation; Babylon pointer input is detached to avoid competing panning.
const pointers = camera.inputs.attached.pointers;
if (pointers) camera.inputs.remove(pointers);
canvas.addEventListener('contextmenu', e => e.preventDefault());
let rightDrag = null;
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 2) return;
  rightDrag = { id:e.pointerId, x:e.clientX, y:e.clientY, pan:e.shiftKey };
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!rightDrag || rightDrag.id !== e.pointerId) return;
  const dx=e.clientX-rightDrag.x, dy=e.clientY-rightDrag.y;
  rightDrag.x=e.clientX;rightDrag.y=e.clientY;
  if (rightDrag.pan) {
    const scale=camera.radius*0.0015;
    const right=camera.getDirection(new B.Vector3(1,0,0));
    const forward=camera.getDirection(new B.Vector3(0,0,1));
    camera.target.subtractInPlace(right.scale(dx*scale));
    camera.target.addInPlace(forward.scale(dy*scale));
  } else {
    camera.alpha -= dx*0.006;
    camera.beta = Math.max(0.15,Math.min(Math.PI/2-0.04,camera.beta-dy*0.005));
  }
  e.preventDefault();
});
function endRightDrag(e){if(rightDrag&&e.pointerId===rightDrag.id)rightDrag=null;}
canvas.addEventListener('pointerup',endRightDrag);
canvas.addEventListener('pointercancel',endRightDrag);
// Wheel zoom remains independent of pointer rotation.
canvas.addEventListener('wheel',e=>{
  camera.radius=Math.max(camera.lowerRadiusLimit,Math.min(camera.upperRadiusLimit,camera.radius*(e.deltaY>0?1.07:0.93)));
  e.preventDefault();
},{passive:false});
let drag = null;
let moveValid = false;
const previewMat = new B.StandardMaterial('M3 placement valid',scene);
previewMat.diffuseColor = new B.Color3(.12,.7,.48);
previewMat.alpha = .32;
const blockedMat = new B.StandardMaterial('M3 placement blocked',scene);
blockedMat.diffuseColor = new B.Color3(.95,.15,.25);
blockedMat.alpha = .4;
const outline = B.MeshBuilder.CreateBox('M3 footprint preview',{width:1,height:.035,depth:1},scene);
outline.isPickable=false;
outline.setEnabled(false);
function footprint(item,rotation=item.root.rotation.y) {
  const swapped = Math.abs(Math.round(rotation/(Math.PI/2)))%2===1;
  return {w:swapped?item.spec.d:item.spec.w,d:swapped?item.spec.w:item.spec.d};
}
function blocked(item,x,z,rotation=item.root.rotation.y) {
  const f=footprint(item,rotation);
  if(Math.abs(x)+f.w/2>11.5||Math.abs(z)+f.d/2>9.5)return true;
  return objects.some(o=>o.root!==item.root&&Math.abs(o.root.position.x-x)<(footprint(o).w+f.w)/2+.15&&Math.abs(o.root.position.z-z)<(footprint(o).d+f.d)/2+.15);
}
function preview(item,x,z,valid,rotation=item.root.rotation.y) {
  const f=footprint(item,rotation);
  outline.scaling.set(f.w,1,f.d);
  outline.position.set(x,.035,z);
  outline.material=valid?previewMat:blockedMat;
  outline.setEnabled(true);
}
function floorAtPointer(){
  const ray=scene.createPickingRay(scene.pointerX,scene.pointerY,B.Matrix.Identity(),camera);
  if(Math.abs(ray.direction.y)<.00001)return null;
  const t=(-ray.origin.y)/ray.direction.y;
  if(t<=0)return null;
  const p=ray.origin.add(ray.direction.scale(t));
  return {x:Math.round(p.x),z:Math.round(p.z)};
}
function itemAtPointer(){
  const pick=scene.pick(scene.pointerX,scene.pointerY,m=>m.isPickable!==false&&m!==ground&&m!==grid);
  const root=pick?.hit?pickRoot(pick.pickedMesh):null;
  return objects.find(o=>o.root===root)||null;
}
function clearPlacement(){placing=null;document.querySelectorAll('#catalog button').forEach(x=>x.classList.remove('active'));outline.setEnabled(false)}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const item=placing?null:itemAtPointer();
  if(item){setSelected(item.root);drag={item,origin:item.root.position.clone(),x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)}
});
canvas.addEventListener('pointermove',e=>{
  if(drag){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.moved)return;
    drag.moved=true;
    const p=floorAtPointer();if(!p)return;
    moveValid=!blocked(drag.item,p.x,p.z);
    preview(drag.item,p.x,p.z,moveValid);
    return;
  }
  if(placing){const p=floorAtPointer();if(!p){outline.setEnabled(false);return}
    const spec=defs[placing];const temporary={root:{rotation:{y:0}},spec};
    const invalid=Math.abs(p.x)+spec.w/2>11.5||Math.abs(p.z)+spec.d/2>9.5||objects.some(o=>Math.abs(o.root.position.x-p.x)<(footprint(o).w+spec.w)/2+.15&&Math.abs(o.root.position.z-p.z)<(footprint(o).d+spec.d)/2+.15);
    preview(temporary,p.x,p.z,!invalid);
  }
});
canvas.addEventListener('pointerup',e=>{
  if(e.button!==0)return;
  if(drag){
    if(drag.moved&&moveValid){const p=floorAtPointer();if(p&&!blocked(drag.item,p.x,p.z))drag.item.root.position.set(p.x,0,p.z)}
    drag=null;outline.setEnabled(false);moveValid=false;return;
  }
  if(placing){const p=floorAtPointer();if(!p)return;
    const spec=defs[placing];const invalid=Math.abs(p.x)+spec.w/2>11.5||Math.abs(p.z)+spec.d/2>9.5||objects.some(o=>Math.abs(o.root.position.x-p.x)<(footprint(o).w+spec.w)/2+.15&&Math.abs(o.root.position.z-p.z)<(footprint(o).d+spec.d)/2+.15);
    if(invalid){document.querySelector('#selection').textContent='Blocked: choose a clear area';return}
    setSelected(add(placing,p.x,p.z));clearPlacement();return;
  }
  const item=itemAtPointer();setSelected(item?.root||null);
});
canvas.addEventListener('pointercancel',()=>{drag=null;outline.setEnabled(false)});
function rotateSelected(){if(!selected)return;const item=objects.find(o=>o.root===selected);if(!item)return;
  const next=item.root.rotation.y+Math.PI/2;
  if(blocked(item,item.root.position.x,item.root.position.z,next)){document.querySelector('#selection').textContent='Rotation blocked: insufficient clearance';return}
  item.root.rotation.y=next;
}
document.querySelector('#rotate').onclick=rotateSelected;
document.querySelector('#remove').onclick=()=>{if(!selected)return;const i=objects.findIndex(o=>o.root===selected);if(i<0)return;objects[i].root.dispose();objects.splice(i,1);setSelected(null)};
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
  if(e.key.toLowerCase()==='r'&&!e.repeat)rotateSelected();
  if(e.key==='Escape'){drag=null;clearPlacement();setSelected(null)}
});
document.querySelector('#camera').onclick=()=>{overhead=!overhead;camera.alpha=overhead?-Math.PI/2:-Math.PI/4;camera.beta=overhead?.08:1.05;document.querySelector('#camera').textContent=overhead?'Isometric':'Top-down'};
function reset(){objects.splice(0).forEach(o=>o.root.dispose());add('Bowling',-7,1);add('Bowling',-3,1);add('Arcade',2,4);add('Arcade',5,4);add('Pool',5,-2);add('Snacks',-6,-6);add('Reception',0,-7);setSelected(null)}document.querySelector('#reset').onclick=reset;reset();
// M4 visual pass: lightweight, noninteractive arcade zone follows cabinet positions.
const zoneMaterial = new B.StandardMaterial('M4 arcade floor',scene);
zoneMaterial.diffuseColor = B.Color3.FromHexString('#2b233b');
zoneMaterial.specularColor = new B.Color3(.08,.06,.12);
const zoneTiles = [];
function refreshArcadeZones(){
  zoneTiles.forEach(x=>x.dispose());zoneTiles.length=0;
  const arcades=objects.filter(x=>x.kind==='Arcade');
  for(const a of arcades){
    const tile=B.MeshBuilder.CreateBox('M4 arcade zone',{width:2.35,height:.016,depth:2.35},scene);
    tile.position.set(a.root.position.x,-.047,a.root.position.z);
    tile.material=zoneMaterial;tile.isPickable=false;zoneTiles.push(tile);
  }
}
const originalAdd = add;
// Zone refresh is scheduled after scene mutations rather than replacing simulation rules.
scene.onAfterRenderObservable.addOnce(()=>refreshArcadeZones());
let lastZoneSignature='';
scene.registerBeforeRender(()=>{
  const signature=objects.filter(x=>x.kind==='Arcade').map(x=>`${x.root.uniqueId}:${x.root.position.x}:${x.root.position.z}`).join('|');
  if(signature!==lastZoneSignature){lastZoneSignature=signature;refreshArcadeZones()}
});
installVisualA4(scene,objects);
// A5-M3 scene floor and clearing controls. These only affect the Babylon sandbox.
const floorPainter=createFloorPainter(scene);
// Initial floor tiles are deliberately separate from attraction instances.
floorPainter.paintArea(-11,-9,23,19,'concrete');
function clearPlaced(keepFloor){
  for(const item of objects.splice(0)){item.root.dispose()}
  setSelected(null);
  if(typeof clearPlacement==='function')clearPlacement();
  if(!keepFloor){
    floorPainter.clear();
    // A full visual clear also hides optional presentation modules, not the base picking ground.
    for(const mesh of scene.meshes){
      if(mesh.name.startsWith('A4 ')||mesh.name.startsWith('M4 arcade zone'))mesh.setEnabled(false);
    }
  }
}
const controls=document.querySelector('.top');
if(controls){
  const keep=document.createElement('button');keep.type='button';keep.id='clear-attractions';keep.textContent='Clear items';
  keep.title='Remove placed attractions but retain floor tiles';
  keep.addEventListener('click',()=>{if(confirm('Remove all placed attractions? Floor tiles will remain.'))clearPlaced(true)});
  const all=document.createElement('button');all.type='button';all.id='clear-everything';all.textContent='Clear everything';
  all.title='Remove placed attractions and painted floor tiles';
  all.addEventListener('click',()=>{if(confirm('Remove all placed attractions and floor tiles?'))clearPlaced(false)});
  controls.append(keep,all);
}
installFloorBuildController(scene,canvas,camera,()=>{placing=null;document.querySelectorAll('#catalog button').forEach(b=>b.classList.remove('active'));});
engine.runRenderLoop(()=>scene.render());window.addEventListener('resize',()=>engine.resize());
