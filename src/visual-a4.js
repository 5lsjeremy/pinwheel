// PINWHEEL_A4_VISUAL_OVERHAUL_V1
import * as B from '@babylonjs/core/Legacy/legacy';
export function installVisualA4(scene, objects) {
 const root=new B.TransformNode('A4 visual only',scene);
 const mats={};
 function mat(id,hex,metal=0,glow=0){const m=new B.PBRMaterial('A4 '+id,scene);m.albedoColor=B.Color3.FromHexString(hex);m.metallic=metal;m.roughness=metal?.34:.75;if(glow)m.emissiveColor=m.albedoColor.scale(glow);mats[id]=m;return m}
 mat('wall','#29232c');mat('walnut','#704a35');mat('oak','#b78051');mat('oaklight','#d6aa76');mat('brass','#b78b55',.65);mat('black','#16161e');mat('steel','#59636c',.65);mat('velvet','#48233f');mat('neonpink','#f63f9c',0,1.1);mat('neonblue','#36c9e6',0,1.1);mat('warm','#ffcc8a',0,.65);mat('green','#195b42');mat('carpet','#252136');mat('screen','#193e74',0,.65);mat('cream','#e3d4b8');mat('red','#9b3545');
 function box(parent,n,w,h,d,x,y,z,m){const o=B.MeshBuilder.CreateBox('A4 '+n,{width:w,height:h,depth:d},scene);o.position.set(x,y,z);o.material=mats[m];o.parent=parent;o.isPickable=false;return o}
 function cyl(parent,n,r,h,x,y,z,m){const o=B.MeshBuilder.CreateCylinder('A4 '+n,{diameter:r*2,height:h,tessellation:12},scene);o.position.set(x,y,z);o.material=mats[m];o.parent=parent;o.isPickable=false;return o}
 // Shared architecture: layered wall materials, floor insets and ceiling beams.
 box(root,'rear wall finish',23.5,2.4,.08,0,1.25,9.87,'wall');
 for(let x=-11.4;x<11.5;x+=1.1){box(root,'walnut pier',.13,2.45,.12,x,1.27,9.72,'walnut');box(root,'brass pier cap',.18,.1,.16,x,2.5,9.7,'brass')}
 // PINWHEEL_A5_M3_V5_BRUSH_CEILING : overhead beams and crossbeams removed for unobstructed construction view.
 // Decorative floor overlays deliberately stay under gameplay equipment.
 for(const [x,z,w,d,m] of [[-6,1,8.5,9,'oak'],[-6,-6,5,3,'carpet'],[0,-7,5,2.7,'carpet'],[5,-2,5,4,'carpet']]){
  box(root,'floor zone',w,.018,d,x,-.052,z,m);
 }
 for(let z=-3.2;z<5.2;z+=.6){box(root,'bowling hardwood seam',8.3,.022,.018,-6,-.039,z,'oaklight')}
 // Modular decoration around reception and food, no simulation behavior.
 for(const [x,z] of [[-6,-6],[0,-7]]){
  box(root,'service backsplash',3.8,1.25,.08,x,1.5,z+1,'walnut');
  box(root,'service brass shelf',3.6,.06,.35,x,1.2,z+.8,'brass');
  for(let i=-1;i<=1;i++){cyl(root,'pendant',.26,.17,x+i*.9,2.3,z,'warm');box(root,'pendant cable',.025,.55,.025,x+i*.9,2.67,z,'black')}
 }
 // Lounge clusters along the open perimeter.
 for(const [x,z] of [[-9,-5],[9,-5],[9,5]]){
  box(root,'lounge rug',2.7,.018,2.2,x,-.045,z,'velvet');
  box(root,'sofa seat',2.05,.38,.75,x,.42,z+.5,'velvet');
  box(root,'sofa back',2.05,.78,.24,x,.76,z+.89,'velvet');
  for(const dx of [-.83,.83])box(root,'sofa arm',.32,.55,.75,x+dx,.63,z+.5,'walnut');
  box(root,'coffee table',1.1,.1,.6,x,.52,z-.45,'oak');
  for(const dx of [-.4,.4])cyl(root,'table leg',.045,.42,x+dx,.27,z-.45,'brass');
 }
 // Attraction-specific display detail attached to movable roots.
 const enhanced=new Set();
 function decorate(o){if(enhanced.has(o.root))return;enhanced.add(o.root);
  const p=o.root;
  if(o.kind==='Bowling'){
   for(let i=-4;i<=4;i++){box(p,'lane approach strip',2.15,.012,.028,0,.27,-2+i*.42,'oaklight')}
   for(const x of [-1.32,1.32])box(p,'gutter rail',.055,.09,6.1,x,.3,0,'steel');
   box(p,'pin-deck accent',2.65,.08,.06,0,.65,3.12,'neonblue');
   box(p,'scoring fascia',1.65,.12,.15,0,2.55,2.75,'black');
  }
  if(o.kind==='Arcade'){
   box(p,'cabinet marquee',1.05,.19,.08,0,2.13,-.38,'neonpink');
   for(let i=0;i<4;i++)box(p,'cabinet pixels',.11,.11,.025,-.3+i*.2,1.5,-.43,i%2?'warm':'neonblue');
   box(p,'cabinet coin plate',.27,.22,.05,0,.48,-.48,'brass');
  }
  if(o.kind==='Pool'){
   for(const x of [-1.2,1.2])for(const z of [-.65,.65])cyl(p,'pocket',.11,.03,x,1.08,z,'black');
   for(const [x,z] of [[-.35,.1],[.15,.1],[.25,-.18]])cyl(p,'pool ball',.075,.075,x,1.13,z,'cream');
  }
  if(o.kind==='Snacks'){
   for(let i=-1;i<=1;i++){box(p,'display case',.6,.42,.35,i*.85,1.27,-.1,'cream');box(p,'menu light',.65,.09,.06,i*.85,1.78,.82,'warm')}
  }
  if(o.kind==='Reception'){box(p,'desk inlay',3.3,.07,.07,0,.83,-.61,'neonpink');for(const x of [-1,1])box(p,'terminal',.38,.45,.12,x,1.27,.1,'screen')}
  if(o.kind==='Laser tag'){for(const [x,z] of [[-1.5,-1.5],[1.5,1.5]]){box(p,'arena glow',.1,.8,.1,x,1,z,'neonblue');box(p,'arena barrier',1.3,.65,.14,x,.45,z,'steel')}}
 }
 let last='';
 scene.registerBeforeRender(()=>{
  const active=new Set(objects.map(o=>o.root));for(const r of enhanced)if(!active.has(r))enhanced.delete(r);
  for(const o of objects)decorate(o);
 });
 return root;
}