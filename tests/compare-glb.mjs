import { releaseDir, standaloneName, validationDir, modelName } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const glb=await readFile(join(validationDir,modelName));
const headerLength=glb.readUInt32LE(12);
const model=JSON.parse(glb.toString('utf8',20,20+headerLength));
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const p=await browser.newPage();
 await p.goto(pathToFileURL(join(releaseDir,standaloneName)).href);
 await p.waitForFunction(()=>window.__whale?.ready,null,{timeout:10000});
 const snapshots=await p.evaluate(()=>{
  const {character,renderer,scene,camera,controls,state}=window.__whale;
  state.exporting=true;character.resetPose();
  camera.position.setFromSphericalCoords(10,Math.PI/2-.91,.3).add(controls.target);camera.lookAt(controls.target);renderer.render(scene,camera);
  return Object.fromEntries(character.object.children.filter(o=>o.isMesh).map(o=>[o.material.name,Array.from(o.geometry.attributes.position.array)]));
 });
 let vertices=0;
 for(const mesh of model.meshes) {
  for(const primitive of mesh.primitives) {
   const name=model.materials[primitive.material].name,values=snapshots[name];
   const a=model.accessors[primitive.attributes.POSITION],view=model.bufferViews[a.bufferView];
   const start=28+headerLength+(view.byteOffset??0)+(a.byteOffset??0),stride=view.byteStride??12;
   assert.equal(a.componentType,5126);assert.equal(a.type,'VEC3');assert.equal(a.count*3,values.length);
   for(let i=0;i<a.count;i++)for(let axis=0;axis<3;axis++) {
    const v=glb.readFloatLE(start+i*stride+axis*4);
    if(values[i*3+axis]!==v)throw Error('Different '+name+' vertex '+i);
   }
   vertices+=a.count;console.log(name,a.count,'identical');
  }
 }
 assert.equal(model.meshes.length,Object.keys(snapshots).length);
 console.log('Compared all',vertices,'vertices between the GLB and web scene after overhead orbit.');
} finally { await browser.close(); }
