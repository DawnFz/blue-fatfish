import { releaseDir, standaloneName } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[];
try {
 const p=await browser.newPage();
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800));});
 await p.goto(pathToFileURL(join(releaseDir,standaloneName)).href);
 await p.waitForFunction(()=>window.__whale?.ready,null,{timeout:10000});
 const result=await p.evaluate(()=>{
   const {character:ch,scene,renderer,controls,camera,state}=window.__whale;
   state.exporting=true;renderer.setPixelRatio(1);renderer.setSize(236,156,false);
   const face=ch.object.getObjectByName('Porcelain'),contour=ch.object.getObjectByName('Ink');
   const buffers=[face,contour].map(o=>o.geometry.attributes.position.array.slice());
   const point=controls.target.clone(),stats=[];
   for(const [name,time] of [['idle',0],['bow',.82],['hop',.59]]) {
     ch.resetPose();ch.update(0,time,{action:name,expression:'neutral',blinkTime:0});ch.object.updateMatrixWorld(true);
     const n=face.geometry.attributes.position.count;
     const pos=Array.from({length:n},(_,i)=>face.getVertexPosition(i,point).clone());
     let max=0,frames=0;
     for(const pitch of [0,.075,.22,.46,.74,.9])for(let i=-9;i<=9;i++) {
       camera.position.setFromSphericalCoords(10,Math.PI/2-pitch,i*Math.PI/18).add(controls.target);
       camera.lookAt(controls.target);renderer.render(scene,camera);frames++;
       for(const [j,obj] of [face,contour].entries()) {
         const a=obj.geometry.attributes.position.array;
         for(let k=0;k<a.length;k++)if(a[k]!==buffers[j][k])throw Error('Vertex buffer changed');
       }
       for(let v=0;v<n;v++)max=Math.max(max,face.getVertexPosition(v,point).distanceTo(pos[v]));
     }
     stats.push({name,frames,max});
   }
   return {stats,dynamic:ch.object.children.filter(o=>o.isMesh&&(o.morphTargetInfluences?.length||Object.keys(o.geometry.morphAttributes).length||Object.hasOwn(o,'onBeforeRender'))).map(o=>o.name)};
 });
 assert.deepEqual(errors,[]);assert.deepEqual(result.dynamic,[]);assert.ok(result.stats.every(s=>s.frames===114&&s.max===0));
 console.log('Fixed mesh camera verification',result);
}finally{await browser.close();}
