import { releaseDir, standaloneName } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const p=await browser.newPage();
 p.on('pageerror',console.error);
 await p.goto(pathToFileURL(resolve(process.argv[2]??join(releaseDir,standaloneName))).href);
 const result=await p.evaluate(()=>{
  const {character:ch,state}=window.__whale;
  state.exporting=true;
  const meshes=ch.object.children.filter(o=>o.isSkinnedMesh),skirt=meshes.find(o=>o.material.name==='Pleated plaid');
  const wool=meshes.find(o=>o.material.name==='Satin & wool');
  const v=wool.position.clone(),w=v.clone();
  const face=skirt.geometry.attributes;
  const skirtPos=face.position,hem=[];
  const sleeves=[],feet=[],meta=[];
  for(const m of meshes) {
    const {position,skinIndex}=m.geometry.attributes;
    for(let i=0;i<position.count;i++) {
      const name=m.skeleton.bones[skinIndex.getX(i)].name;
      if(name.startsWith('Fore')||name.startsWith('Hand'))sleeves.push([m,i]);
    }
  }
  for(let i=0;i<skirtPos.count;i++) if(skirtPos.getY(i)<1.36)hem.push(i);
  for(const m of meshes) {
    const a=m.geometry.attributes.position;
    for(let i=0;i<a.count;i++) if(a.getY(i)<.185)feet.push([m,i]);
  }
  /** Measure the nearest sleeve vertex to the hem, in pelvis space, and the actual sole height. */
  for(const clip of ch.getAnimationClips()) {
    let minY=Infinity,closest=Infinity,sample,delta=0;
    for(let j=0;j<=100;j++) {
      ch.resetPose();ch.update(0,clip.duration*j/100,{action:clip.name,expression:'neutral'});ch.object.updateMatrixWorld(true);
      for(const [m,i] of feet) {m.getVertexPosition(i,v);minY=Math.min(minY,v.y);}
      const inv=ch.object.getObjectByName('Hips').matrixWorld.clone().invert();
      const edge=hem.map(i=>skirt.getVertexPosition(i,w).applyMatrix4(inv).clone().multiplyScalar(160));
      const bins=new Map();
      for(const e of edge) {
        const cell=Math.floor(e.x/20)*100+Math.floor(e.z/20);
        if(!bins.has(cell))bins.set(cell,[]);
        bins.get(cell).push(e);
      }
      const maxX=Math.max(...edge.map(p=>Math.abs(p.x)));
      for(const [m,i] of sleeves) {
        m.getVertexPosition(i,v).applyMatrix4(inv).multiplyScalar(160);
        if(v.y>31||Math.abs(v.x)>maxX+22)continue;
        const bin=Math.floor(v.x/20)*100+Math.floor(v.z/20);
        for(const shift of [-101,-100,-99,-1,0,1,99,100,101])for(const e of bins.get(bin+shift)??[]) {
          if(Math.abs(v.x-e.x)>20||Math.abs(v.z-e.z)>20)continue;
          const d=v.distanceToSquared(e);
          if(d<closest){closest=d;sample=[j,...v.toArray().map(Math.round),...e.toArray().map(Math.round)];}
        }
      }
      delta=Math.max(delta,maxX);
    }
    meta.push({name:clip.name,minY,nearest:Math.sqrt(closest),sample,maxHemRadius:delta});
  }
  return meta;
 });
 console.log('Foot and cuff sampling:',JSON.stringify(result));
 assert.ok(result.every(v=>v.minY>=0&&v.nearest>1.5));
} finally {await browser.close();}
