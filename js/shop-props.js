// Scanned CC0 props, loaded on demand only when a shop/garage exists.
// Shared geometry/materials and instancing. No per-frame clone or model load.
import * as THREE from '../vendor/three.module.min.js';
const LAYOUT={
 shop_grocery:[['wooden_crate_01',-2.9,0,4.1,1],['food_apple_01',-2.9,0.9,4.1,0.35],['lemon',-1.4,0.9,4.1,0.3]],
 shop_cafe:[['WoodenTable_01',-2.4,0,4.3,1.1],['jug_01',-2.4,0.9,4.3,0.35]],
 shop_feed:[['cement_bag',2.6,0,4.2,1],['wooden_bucket_01',-3,0,4.1,0.7]],
 shop_spice:[['wicker_basket_02',-2.5,0,4.2,0.9],['brass_pot_01',-1,0,4.2,0.7],['wooden_bowl_02',1,0.6,4.2,0.6]],
 garage:[['rollershutter_door',0,0,3.7,3],['barrel_03',5,0,3.9,1.1]]
};
export class ShopProps{
 constructor(world){this.world=world;this.cache=new Map();this.pending=new Set();this.failed={};this.group=new THREE.Group();this.group.name='scanned-shop-props';world.scene.add(this.group);this.acc=0;}
 async load(id){
  if(this.cache.has(id)||this.pending.has(id)||this.failed[id])return;
  this.pending.add(id);
  try{
   const {GLTFLoader}=await import('../vendor/jsm/loaders/GLTFLoader.js');
   const g=await new GLTFLoader().loadAsync(new URL('../assets/models/props/'+id+'.glb',import.meta.url).href);
   const box=new THREE.Box3().setFromObject(g.scene),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
   const scale=1/Math.max(size.x,size.y,size.z,0.0001);
   const normalize=new THREE.Matrix4().makeScale(scale,scale,scale).multiply(new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z));
   g.scene.updateMatrixWorld(true);const parts=[];
   g.scene.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(normalize.clone().multiply(o.matrixWorld));const m=new THREE.InstancedMesh(geo,o.material,48);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=false;this.group.add(m);parts.push(m);});
   this.cache.set(id,parts);
  }catch(e){this.failed[id]=String(e);console.warn('Shop prop unavailable',id,e);}
  finally{this.pending.delete(id);}
 }
 update(dt){
  this.acc+=dt;if(this.acc<1)return;this.acc=0;
  const low=this.world.gfx.foliageQuality===0,max=low?6:12;
  const buildings=[...this.world.buildings.buildings.values()].filter(b=>LAYOUT[b.key]&&(b.state.build??1)>=1).sort((a,b)=>{const t=this.world.rig.cur.target;return (a.x-t.x)**2+(a.z-t.z)**2-((b.x-t.x)**2+(b.z-t.z)**2);}).slice(0,max);
  for(const parts of this.cache.values())for(const m of parts)m.count=0;
  const counts=new Map(),mat=new THREE.Matrix4(),pos=new THREE.Vector3(),quat=new THREE.Quaternion(),scale=new THREE.Vector3();
  for(const b of buildings){
   const angle=b.rot*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle);quat.setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
   for(const [id,x,y,z,size] of LAYOUT[b.key].slice(0,low?1:3)){
    if(!this.cache.has(id)){this.load(id);continue;}
    const n=counts.get(id)||0;if(n>=48)continue;
    pos.set(b.x+x*cs+z*sn,b.y+y+0.3,b.z-x*sn+z*cs);scale.setScalar(size);mat.compose(pos,quat,scale);
    for(const m of this.cache.get(id)){m.setMatrixAt(n,mat);m.count=n+1;m.instanceMatrix.needsUpdate=true;}counts.set(id,n+1);
   }
  }
 }
}
