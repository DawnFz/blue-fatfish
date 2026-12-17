import * as T from 'three';
import { Atelier, ease, world } from './atelier.js';
import { addHead } from './head.js';
import { addOutfit } from './outfit.js';
import { facePaint } from './paint.js';

import { choreograph, duration, pace } from './motion.js';
import { addHemJoints } from './hem.js';
import { addTailJoints } from './tail.js';
import { addHairJoints } from './hair.js';

/** Author the hierarchy with absolute drawing-space pivots, then convert to local TRS. */
function armature() {
  const object=new T.Group(); object.name='BlueWhale';
  const bones=[],index={},rest=[],byName={};
  /** Put a joint at its bind point relative to the parent's bind point. */
  function joint(name,parent,p) {
    const bone=new T.Bone(); bone.name=name;
    bone.position.copy(world(p));
    const anchor=byName[parent]??object;
    bone.position.sub(anchor.getWorldPosition(new T.Vector3()));
    anchor.add(bone); byName[name]=bone; index[name]=bones.length;
    rest.push(bone.position.clone()); bones.push(bone);
  }
  joint('Root',null,[0,926,0]); joint('Hips','Root',[0,749,0]);
  joint('Chest','Hips',[0,704,0]); joint('Neck','Chest',[0,555,6]);
  joint('Head','Neck',[0,524,12]);
  joint('Curl','Head',[-38,201,87]); joint('Hair','Head',[0,454,-104]);
  joint('HairEnd','Hair',[0,585,-137]); joint('Skirt','Hips',[0,713,0]);
  addHemJoints(joint);
  joint('Bag','Chest',[-43,563,86]);
  addTailJoints(joint);
  joint('TailVent','Skirt',[0,713,4]);
  for(const s of [-1,1]) {
    const side=s<0?'R':'L';
    joint('Upper'+side,'Chest',[s*80,579,3]); joint('Fore'+side,'Upper'+side,[s*132,657,14]);
    joint('Hand'+side,'Fore'+side,[s*173,758,28]); joint('Thigh'+side,'Hips',[s*44,757,0]);
    joint('Shin'+side,'Thigh'+side,[s*44,812,0]); joint('Foot'+side,'Shin'+side,[s*44,884,0]);
  }
  addHairJoints(joint);
  object.updateMatrixWorld(true);
  return {object,index,bones,rest,byName,skeleton:new T.Skeleton(bones)};
}
/** Snapshot local transforms for cross-fade or offline sampling. */
function pose(rig) {
  return rig.bones.map(bone=>({q:bone.quaternion.clone(),p:bone.position.clone()}));
}
/** Bake the same choreography to ordinary glTF joint channels without an external engine. */
function bakeClips() {
  const rig=armature();
  return Object.entries(duration).map(([name,length])=>{
    const steps=Math.ceil(length*(name==='hop'?120:60)), times=Array.from({length:steps+1},(_,i)=>length*i/steps);
    const samples=times.map(t=>{choreograph(rig,name,t);return pose(rig);});
    const tracks=[];
    rig.bones.forEach((b,i)=>{
      const quats=samples.map(p=>p[i].q);
      // Match adjacent quaternion signs even when the spin crosses 360°.
      for(let j=1;j<quats.length;j++) if(quats[j].dot(quats[j-1])<0) {
        const q=quats[j];q.set(-q.x,-q.y,-q.z,-q.w);
      }
      if(quats.some(q=>1-Math.abs(q.w)>1e-8)) tracks.push(new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,quats.flatMap(q=>q.toArray())));
      if(samples.some(p=>!p[i].p.equals(rig.rest[i]))) tracks.push(new T.VectorKeyframeTrack(b.name+'.position',times,samples.flatMap(p=>p[i].p.toArray())));
    });
    return new T.AnimationClip(name,length,tracks);
  });
}
/** Create a fully local, skinned character. No asynchronous texture requests. */
export function createCharacter() {
  const rig=armature(),face=facePaint(),builder=new Atelier(rig);
  addHead(builder,face); addOutfit(builder); builder.finish();
  const {object,bones,rest}=rig, meshes=object.children.filter(o=>o.isMesh);
  const stats={bones:bones.length,meshes:meshes.length,triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)};
  let previous='',from=null,started=0,local=0,clips;
  /** Put every joint back at the authored rest transform for standard skin export. */
  function resetPose({keepPlayback=false}={}) {
    bones.forEach((b,i)=>{b.position.copy(rest[i]); b.quaternion.identity();});
    object.updateMatrixWorld(true); face.update('neutral');
    if(!keepPlayback) {previous=''; from=null;}
  }
  /** Blend action changes on SO(3), not through interpolated Euler angles. */
  function update(delta,elapsed,{action='idle',expression='neutral',blinkTime=elapsed}={}) {
    if(!Object.hasOwn(duration,action)) action='idle';
    if(action!==previous) {
      from=previous&&delta>0?pose(rig):null;
      local=previous?elapsed:0; previous=action; started=elapsed;
    }
    choreograph(rig,action,elapsed-local);
    if(from) {
      const f=1-ease((elapsed-started)*pace/.155);
      bones.forEach((b,i)=>{b.quaternion.slerp(from[i].q,f);b.position.lerp(from[i].p,f);});
      if(f===0) from=null;
    }
    const blink=1-ease(Math.abs((blinkTime%4.77)-3.36)/.12);
    face.update(expression,blink);
  }
  return {object,update,resetPose,faceMaterial:face.material,setExpression:face.update,getStats:()=>({...stats}),getAnimationClips:()=>clips??=bakeClips()};
}
