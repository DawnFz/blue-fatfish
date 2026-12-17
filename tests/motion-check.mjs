import { releaseDir, standaloneName, validationDir } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir(validationDir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const p=await browser.newPage();
 p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1000));});
 await p.goto(pathToFileURL(resolve(process.argv[2]??join(releaseDir,standaloneName))).href);
 await p.waitForFunction(()=>window.__whale?.ready,null,{timeout:10000});
 const {stats,images}=await p.evaluate(()=>{
  const {character:ch,renderer,scene,camera,controls,state}=window.__whale;
  state.exporting=true;renderer.setPixelRatio(1);
  const get=name=>ch.object.getObjectByName(name);
  const skirt=ch.object.children.find(o=>o.material?.name==='Pleated plaid');
  const n=skirt.geometry.attributes.position.count,temp=controls.target.clone();
  const attrs=skirt.geometry.attributes;
  const stats={},images={};
  /** Snap the character to a given point without blending between inspection frames. */
  const snap=(name,t)=>{ch.resetPose();ch.update(0,t,{action:name,expression:'neutral'});ch.object.updateMatrixWorld(true);};
  for(const clip of ch.getAnimationClips()) {
    let maxMove=0,peakRoot=0,peakSkirt=0,maxStep=0,maxWaist=0,air=0,minFoot=10;
    const wave=[],samples=clip.name==='hop'?480:240,flukes=[],flights=[];
    let last;
    for(let i=0;i<=samples;i++) {
      const t=clip.duration*i/samples;
      snap(clip.name,t);
      const x=get('UpperL').rotation.z,y=get('ForeL').rotation.z;
      if(clip.name==='wave'&&[12,24,36,48].includes(i))wave.push([Number(t.toFixed(3)),Number(x.toFixed(3)),Number(y.toFixed(3))]);
      const v=get('Root').position.y;
      if(v>.0001)air+=clip.duration/samples;
      if(clip.name==='hop') {
        if(v>.0001 && !flights.at(-1)?.inAir)flights.push({inAir:true,start:t});
        if(v<=.0001 && flights.at(-1)?.inAir){flights.at(-1).inAir=false;flights.at(-1).end=t;}
        const local=get('Hips').matrixWorld.clone().invert();
        const tail=get('Fluke').getWorldPosition(temp).applyMatrix4(local);
        if(i%40===0)flukes.push(Math.round(tail.x*160));
      }
      peakRoot=Math.max(peakRoot,v);
      const hem=get('Hem0'),angle=hem.rotation.x;
      peakSkirt=Math.max(peakSkirt,Math.abs(angle));
      if(last!==undefined)maxStep=Math.max(maxStep,Math.abs(last-angle));last=angle;
      const inverse=get('Skirt').matrixWorld.clone().invert();
      for(let j=0;j<n;j+=7) {
        const h=attrs.position.getY(j)*160;
        if(h>145&&h<216) continue;
        skirt.getVertexPosition(j,temp).applyMatrix4(inverse);temp.y+=(926-713)/160;
        const dist=temp.distanceTo(controls.target.clone().fromBufferAttribute(attrs.position,j))*160;
        if(h<=145) maxMove=Math.max(maxMove,dist);
        if(h>=216) maxWaist=Math.max(maxWaist,dist);
      }
      minFoot=Math.min(minFoot,get('FootL').getWorldPosition(temp).y);
    }
    stats[clip.name]={duration:clip.duration,peakRoot,peakSkirt,maxMove,maxStep,maxWaist,air,minFoot,wave,flukes,flights};
  }
  /** Capture time sequences with a consistent lens and no wall-clock uncertainty. */
  function strip(name,keys,w,h,width,center,yaw=0) {
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const cols=Math.min(6,keys.length);canvas.width=w*cols;canvas.height=h*Math.ceil(keys.length/cols);
    ctx.fillStyle='#f7f6fe';ctx.fillRect(0,0,canvas.width,canvas.height);
    const r=width/320;renderer.setSize(w,h,false);camera.left=-r;camera.right=r;camera.top=r*h/w;camera.bottom=-r*h/w;camera.updateProjectionMatrix();
    const c=controls.target.clone().set(center[0]/160,(926-center[1])/160,center[2]/160);
    camera.position.setFromSphericalCoords(10,Math.PI/2-.022,yaw).add(c);camera.lookAt(c);
    for(const [i,t] of keys.entries()) {
      snap(name,t/.75);renderer.render(scene,camera);const x=(i%cols)*w,y=Math.floor(i/cols)*h;
      ctx.drawImage(renderer.domElement,x,y);ctx.fillStyle='#464680';ctx.font='16px Segoe UI';ctx.fillText((t/.75).toFixed(2),x+10,y+23);
    }
    images[name]=canvas.toDataURL();
  }
  strip('wave',[0,.12,.23,.33,.41,.57,.79,.92,1.14,1.44,1.74,2],300,310,485,[158,585,46]);
  strip('hop',[0,.14,.21,.27,.39,.55,.72,.84,.9,.953,1.03,1.16],304,392,736,[0,493,0]);
  strip('sway',[.05,.17,.3,.44,.6,.81,1,1.15,1.28,1.42,1.5,1.6],315,220,500,[0,730,25]);
  strip('idle',[3.23,3.28,3.3,3.31,3.32,3.34],290,165,307,[0,465,52]);
  return {stats,images};
 });
 console.log('Action measurements',JSON.stringify(stats));
 for(const [key,data] of Object.entries(images))await writeFile(join(validationDir,`motion-${key}.png`),Buffer.from(data.split(',')[1],'base64'));
 for(const stat of Object.values(stats)) {
   assert.ok(stat.maxWaist<.001,'waist must stay put');assert.ok(stat.maxStep<.04,'no sudden hem discontinuities');
 }
 assert.equal(stats.hop.flights.length,2);
 assert.ok(stats.hop.flights.every(f=>(f.end-f.start)*.75>.56&&(f.end-f.start)*.75<.70));
 const flukes=stats.hop.flukes;
 assert.ok(flukes[0]>160&&flukes[5]<-150&&flukes[11]>150);
 assert.ok(stats.wave.wave.every(([,x,y])=>x>.02&&y>.02),'simultaneous upper and lower lift');
 assert.ok(stats.hop.maxMove>10&&stats.sway.maxMove>5&&stats.bow.maxMove>4);
}finally{await browser.close();}
