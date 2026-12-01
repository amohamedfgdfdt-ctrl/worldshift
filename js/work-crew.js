// Representative workers, driven by actual workforce allocation, not a second population.
import * as THREE from '../vendor/three.module.min.js';
import { ModelBuilder,hex } from './geometry.js';
import { TYPES } from './buildings.js';
export class WorkCrew {
 constructor(world){
  this.world=world;const b=new ModelBuilder();b.box(.45,.55,.28,0,.65,0,hex(0xdf9f33));b.blob(.16,0,1.4,0,hex(0xd6a17d),{detail:0});b.cyl(.19,.19,.09,0,1.51,0,hex(0xf5c63d),{seg:8});
  for(const x of [-.12,.12])b.box(.15,.65,.16,x,0,0,hex(0x344451));
  b.box(.12,.5,.12,.3,.75,.06,hex(0xdf9f33),{rx:.6});b.box(.55,.09,.12,.3,1.12,.26,hex(0x66686b));
  this.mesh=new THREE.InstancedMesh(b.build(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),24);this.mesh.count=0;this.mesh.frustumCulled=false;world.scene.add(this.mesh);this.m=new THREE.Matrix4();this.p=new THREE.Vector3();this.q=new THREE.Quaternion();this.s=new THREE.Vector3(1,1,1);this.axis=new THREE.Vector3(0,1,0);this.acc=0;this.jobs=[];
 }
 update(dt,sim){
  if(!sim.running)return;this.acc+=dt;
  const W=sim.economy.s.wf;if(!W){this.mesh.count=0;return;}
  if(this.acc>1){this.acc=0;this.jobs.length=0;const left={construction:W.roles.construction.filled+W.contractors,farm:W.roles.farm.filled,factory:W.roles.factory.filled,shop:W.roles.shop.filled,garage:W.roles.transport.filled};
   for(const b of this.world.buildings.buildings.values()){
    const role=(b.state.build??1)<1?'construction':TYPES[b.key]?.kind;
    if(!(left[role]>0))continue;const n=Math.min(2,left[role]);left[role]-=n;
    for(let i=0;i<n&&this.jobs.length<24;i++)this.jobs.push({b,role,i});
   }
  }
  let k=0;for(const j of this.jobs){if(!this.world.buildings.buildings.has(j.b.id))continue;const {b,i,role}=j,t=sim.animTime;
   const x=b.x+(i?1:-1)*Math.min(3,b.w),z=b.z+b.d*1.5+0.7;
   const ground=this.world.field.heightAt(x,z);this.p.set(x,Math.max(ground,b.y)+Math.sin(t*7+i)*.025,z);
   this.q.setFromAxisAngle(this.axis,Math.PI+Math.sin(t*2+i)*(role==='farm'?.35:.12));this.m.compose(this.p,this.q,this.s);this.mesh.setMatrixAt(k++,this.m);
  }
  this.mesh.count=k;if(k)this.mesh.instanceMatrix.needsUpdate=true;
 }
}
