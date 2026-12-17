import { releaseDir, standaloneName, validationDir, modelName, repoDir } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import {join} from 'node:path';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {build} from 'esbuild';

await mkdir(validationDir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
const standalone=pathToFileURL(join(releaseDir,standaloneName)).href;
const desktop={width:1440,height:900};
/** Load a complete page without relying on a development server. */
async function open(url,viewport=desktop) {
  const page=await browser.newPage({viewport,acceptDownloads:true});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600));}});
  page.on('request',req=>{if(/^https?:/.test(req.url())) errors.push('Unplanned network access '+req.url());});
  await page.goto(url);await page.waitForFunction(()=>window.__whale?.ready,null,{timeout:10000});
  assert.equal(await page.title(),'蓝色大肥鱼 · BLUE FATFISH');
  return page;
}
/** Test both published formats at desktop and mobile sizes. */
async function exerciseUI() {
  const p=await open(standalone),click=selector=>p.locator(selector).click();
  const read=()=>p.evaluate(()=>{
    const {state,camera,character}=window.__whale;
    return {...state,position:camera.position.toArray(),zoom:camera.zoom,stats:character.getStats()};
  });
  console.log('Initial state',await read());
  await p.screenshot({path:join(validationDir,'desktop.png')});
  const perf=await p.evaluate(async()=>{
    const {renderer}=window.__whale,begin=performance.now(),frames=75;
    for(let i=0;i<frames;i++) await new Promise(requestAnimationFrame);
    const gl=renderer.getContext();
    return {fps:Math.round(1000*frames/(performance.now()-begin)),...renderer.info.render,device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
  });console.log('75 animation frames',perf);
  for(const [key,items] of Object.entries({action:['wave','sway','hop','bow','idle'],expression:['happy','surprised','sleepy','neutral','wink'],view:['side','back','front']})) {
    for(const id of items) {
      await click(`[data-${key}="${id}"]`);assert.equal((await read())[key],id);
      if(key==='view') {const a=(await read()).position;assert.ok(id==='front'?a[2]>9:id==='back'?a[2]<-9:a[0]>9);}
    }
  }
  for(const speed of [.75,1.25,1.5,1]) {
    await p.selectOption('#speed',String(speed));assert.equal((await read()).speed,speed);
    const ratio=await p.evaluate(async()=>{
      const {state}=window.__whale; const {elapsed,blinkTime}=state;
      for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);
      return (state.elapsed-elapsed)/(state.blinkTime-blinkTime);
    });
    assert.ok(Math.abs(ratio-speed)<1e-5);
  }
  console.log('Verified four animation speeds against the independent blink clock');
  await click('#auto-rotate');const before=(await read()).position;
  await p.waitForFunction(x=>Math.abs(window.__whale.camera.position.x-x)>.03,before[0]);
  await click('#reset');assert.equal((await read()).autoRotate,false);
  const area=await p.locator('#view').boundingBox();
  await p.mouse.move(area.x+area.width*.46,area.y+area.height*.5);await p.mouse.down();
  await p.mouse.move(area.x+area.width*.61,area.y+area.height*.6,{steps:10});await p.mouse.up();
  assert.ok(Math.abs((await read()).position[0])>1);
  await p.mouse.wheel(0,-265);await p.waitForFunction(()=>window.__whale.camera.zoom>1.01);
  await click('#reset');assert.equal((await read()).zoom,1);
  await click('#reference');await p.waitForFunction(()=>document.querySelector('#reference-image').naturalWidth===1920);
  await p.keyboard.press('Escape');assert.equal(await p.locator('#reference-drawer').isVisible(),false);
  await click('[data-action=wave]');const initial=await read();
  await p.waitForFunction(t=>window.__whale.state.elapsed>t+1.12,initial.elapsed);
  await click('#pause');const paused=await read();assert.equal(paused.paused,true);
  const pose=()=>p.evaluate(()=>window.__whale.character.object.getObjectByName('ForeL').quaternion.toArray());
  const pausedPose=await pose();assert.ok(Math.abs(pausedPose[2])>.015);
  for(const [button,file] of [['screenshot',join(validationDir,'capture.png')],['export',join(validationDir,modelName)]]) {
    const [download]=await Promise.all([p.waitForEvent('download',{timeout:15000}),click('#'+button)]);
    await download.saveAs(file);console.log('Download',download.suggestedFilename(),(await readFile(file)).length);
  }
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.deepEqual(await pose(),pausedPose);assert.equal((await read()).elapsed,paused.elapsed);
  await click('#pause');await p.waitForFunction(t=>window.__whale.state.elapsed>t,paused.elapsed);
  await p.close();
  const mobile=await open(pathToFileURL(join(releaseDir,'index.html')).href,{width:390,height:844});
  await mobile.screenshot({path:join(validationDir,'mobile.png'),fullPage:true});
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  await mobile.click('#reference');await mobile.waitForFunction(()=>document.querySelector('#reference-image').naturalWidth===1920);
  await mobile.close();
  console.log('UI OK: two offline pages, 5 actions, 5 expressions, 3 presets, auto-rotate, drag, zoom, reset, reference, pause/resume and exact pose restoration.');
}
/** Reimport the binary in a clean Three.js scene and play the animation channels. */
async function checkExport() {
  const b=await readFile(join(validationDir,modelName));
  assert.equal(b.toString('utf8',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.deepEqual(gltf.animations.map(a=>a.name),['idle','wave','sway','bow','hop']);
  assert.ok(gltf.skins.every(s=>s.joints.length===65 && s.joints.some(id=>gltf.nodes[id].name==='Neck') && s.joints.filter(id=>/^Hem\d+$/.test(gltf.nodes[id].name)).length===10));assert.equal(gltf.meshes.length,8);
  const tail=gltf.materials.find(m=>m.name==='Tail markings');
  const spots=gltf.textures[tail.pbrMetallicRoughness.baseColorTexture.index];
  assert.equal(spots.name,'Blue whale spots');
  assert.ok(gltf.images[spots.source].bufferView!==undefined);
  for(const clip of gltf.animations) {
    const ids=new Set(clip.channels.map(c=>gltf.nodes[c.target.node].name));
    for(const key of ['Tail','TailDrift','TailMid','TailBend','TailEnd','Fluke','FlukeUpper','FlukeOuter','TailVent'])assert.ok(ids.has(key),key);
  }
  const chains=['Hair',...Array.from({length:7},(_,i)=>'HairBack'+i),'HairSideL','HairSideR','HairWispL','HairWispR'];
  const movingHair=[...chains.flatMap(name=>[name,name+'End']),'TempleL','TempleR'];
  for(const skin of gltf.skins) {
    const joints=new Set(skin.joints.map(i=>gltf.nodes[i].name));
    assert.ok(movingHair.every(name=>joints.has(name)));
  }
  for(const clip of gltf.animations.filter(c=>['sway','hop'].includes(c.name))) {
    const rotations=new Set(clip.channels.filter(c=>c.target.path==='rotation').map(c=>gltf.nodes[c.target.node].name));
    assert.ok(movingHair.every(name=>rotations.has(name)));
  }
  console.log('Verified hair chains and temple channels on sway and hop:',movingHair.length);
  const wool=gltf.materials.find(m=>m.name==='Merino');
  assert.ok(wool && wool.pbrMetallicRoughness.baseColorTexture && wool.normalTexture);
  const fabricMaps=[wool.pbrMetallicRoughness.baseColorTexture,wool.normalTexture].map(item=>gltf.textures[item.index]);
  assert.deepEqual(fabricMaps.map(m=>m.name),['Wool loops','Wool relief']);
  for(const map of fabricMaps)assert.ok(gltf.images[map.source].bufferView!==undefined);
  assert.equal(wool.pbrMetallicRoughness.roughnessFactor??1,1);
  assert.equal(wool.pbrMetallicRoughness.metallicFactor,0);
  assert.ok(wool.extensions?.KHR_materials_sheen);
  console.log('Knitted wool and both embedded fabric maps verified');
  const lengths={idle:4.8,wave:2.2,sway:1.6,bow:1.7,hop:2.4};
  for(const a of gltf.animations) {
    assert.ok(Math.abs(gltf.accessors[a.samplers[0].input].max[0]-lengths[a.name]/.75)<.00001);
    const hem=a.channels.filter(c=>/^Hem/.test(gltf.nodes[c.target.node].name));
    assert.equal(hem.filter(c=>c.target.path==='rotation').length,10);
    assert.equal(hem.filter(c=>c.target.path==='translation').length,10);
  }
  console.log('Verified retimed clip lengths and all 10 skirt channels per transform',Object.fromEntries(Object.entries(lengths).map(([k,t])=>[k,t/.75])));
  for(const mesh of gltf.meshes) {
    assert.equal(mesh.weights,undefined);
    assert.equal(mesh.extras?.targetNames,undefined);
    for(const primitive of mesh.primitives)assert.equal(primitive.targets,undefined);
  }
  for(const node of gltf.nodes)assert.equal(node.weights,undefined);
  for(const clip of gltf.animations)assert.ok(clip.channels.every(c=>c.target.path!=='weights'));
  assert.ok(!JSON.stringify(gltf).includes('CheekOverhead'));
  console.log('No morph targets, weights or morph animation channels in GLB');
  const ext='KHR_materials_variants';
  const names=gltf.extensions[ext].variants.map(v=>v.name);
  assert.deepEqual(names,['neutral','happy','wink','surprised','sleepy']);
  const prim=gltf.meshes.flatMap(m=>m.primitives).find(p=>p.extensions?.[ext]);
  const mappings=prim.extensions[ext].mappings;
  assert.equal(mappings.length,names.length);
  const faces=mappings.map(m=>{
    const id=names[m.variants[0]],material=gltf.materials[m.material];
    assert.equal(material.name,id==='neutral'?'Porcelain':'Expression_'+id);
    const image=gltf.images[gltf.textures[material.pbrMetallicRoughness.baseColorTexture.index].source];
    const view=gltf.bufferViews[image.bufferView],offset=28+b.readUInt32LE(12)+view.byteOffset;
    const png=b.subarray(offset,offset+view.byteLength);assert.equal(png.toString('ascii',1,4),'PNG');
    return {id,png};
  });
  assert.equal(new Set(faces.map(f=>f.png.toString('base64'))).size,5);
  await Promise.all(faces.map(f=>writeFile(join(validationDir,`face-${f.id}.png`),f.png)));
  console.log('GLB',gltf.skins.length,'skins',gltf.images.length,'images',names,'variants',gltf.animations.map(a=>[a.name,a.channels.length]));
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  const bundled=await build({absWorkingDir:repoDir,entryPoints:['tests/import.js'],bundle:true,format:'iife',write:false});
  await page.addScriptTag({content:bundled.outputFiles[0].text});
  const loaded=await page.evaluate(async data=>window.importModel(data),b.toString('base64'));
  const {png,...info}=loaded;console.log('Reimported',info);
  assert.ok(info.finite&&info.motion&&info.weights);assert.ok(info.minY>=0);
  assert.ok(info.minHandTail>1&&info.minFootFluke>1&&info.minFlukeX<0&&info.maxFlukeX>0);
  await writeFile(join(validationDir,'reimport.png'),Buffer.from(png.split(',')[1],'base64'));await page.close();
}
/** Capture action and angle samples at known times in a single render pass. */
async function sheet() {
  const p=await open(standalone);
  const data=await p.evaluate(()=>{
    const {character,renderer,scene,camera,controls}=window.__whale;
    const w=340,h=400,n=6, output=document.createElement('canvas');output.width=n*w;output.height=5*h;
    const c=output.getContext('2d');c.fillStyle='#f9f8ff';c.fillRect(0,0,n*w,5*h);
    renderer.setPixelRatio(1);renderer.setSize(w,h,false);
    camera.left=-2.41;camera.right=2.41;camera.top=2.84;camera.bottom=-2.84;camera.updateProjectionMatrix();
    let j=0;
    for(const a of character.getAnimationClips()) {
      for(let i=0;i<n;i++) {
        character.resetPose();const t=a.duration*(a.name==='hop'?[.04,.156,.23,.394,.69,.92]:[0,.23,.414,.52,.68,.78])[i];
        character.update(0,t,{action:a.name,expression:['neutral','wink','happy','sleepy','surprised'][j]});
        const yaw=[1.57,-1.07,0,.68,3.14,-.4][i];
        camera.position.setFromSphericalCoords(10,Math.PI/2-[.02,.16,.03,.35,.13,.06][i],yaw).add(controls.target);
        camera.lookAt(controls.target);renderer.render(scene,camera);c.drawImage(renderer.domElement,i*w,j*h);
      }
      j++;
    }
    return output.toDataURL();
  });
  await writeFile(join(validationDir,'grid.png'),Buffer.from(data.split(',')[1],'base64'));await p.close();
}
try {
  if(process.argv.includes('grid')) await sheet();
  else {await exerciseUI();await checkExport();}
  assert.deepEqual(errors,[]);console.log('No JS/console errors or external requests detected.');
} finally { await browser.close(); }
