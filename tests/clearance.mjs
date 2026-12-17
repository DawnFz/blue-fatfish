import { releaseDir, standaloneName } from '../tools/paths.mjs';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { strict as assert } from 'node:assert';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 await page.goto(pathToFileURL(resolve(process.argv[2]??join(releaseDir,standaloneName))).href);
 await page.waitForFunction(()=>window.__whale?.ready,null,{timeout:10000});
 const result=await page.evaluate(()=>{
  const {character:ch,state}=window.__whale;
  state.exporting=true;
  const meshes=ch.object.children.filter(o=>['Satin & wool','Merino','Tail markings','Pleated plaid'].includes(o.material?.name));
  const {skeleton}=meshes[0],pt=meshes[0].position.clone();
  ch.resetPose();
  const anchor=skeleton.getBoneByName('TailDrift').getWorldPosition(pt.clone());
  const pleatCorners=[[],[]],tailRoot=[];
  const source=[],ids=[],positions=[],triangles=[];
  for(const mesh of meshes) {
    const {attributes:a,index}=mesh.geometry,base=source.length;
    for(let j=0;j<a.position.count;j++) {
      const id=a.skinIndex.getX(j),name=skeleton.bones[id].name;
      const x=a.position.getX(j),y=a.position.getY(j);
      // Pick both lower corners at the height where the tail leaves the skirt.
      if(name==='TailVent'&&Math.abs(y-anchor.y)<10/160)pleatCorners[Number(x>anchor.x)].push(source.length);
      if(name==='Tail'||name==='TailDrift')tailRoot.push(source.length);
      source.push([mesh,j]);ids.push(id);
      positions.push(x,y,a.position.getZ(j));
    }
    for(const indexValue of index.array)triangles.push(base+indexValue);
  }
  /** Each return must reach within half a tail radius, even at full sweep. */
  function nearTail(corner) {
    for(const i of corner)for(const j of tailRoot) {
      const x=positions[3*i]-positions[3*j],y=positions[3*i+1]-positions[3*j+1],z=positions[3*i+2]-positions[3*j+2];
      if(x*x+y*y+z*z<(18/160)**2)return true;
    }
    return false;
  }
  const paired=[['WristL','Head'],['WristR','Head'],['WristL','Hair'],['WristR','Hair'],['WristR','Bag'],['WristL','Bag'],['WristL','Tail'],['WristR','Tail'],['FootL','Tail'],['FootR','Tail'],['FootL','FootR'],['FootL','Bag'],['FootR','Bag']];
  /** Keep attached seams separate. The wrist includes the cuff, fingers and bow. */
  const kind=bone=>{
    const k=bone.name;
    if(/^(Hand|Fore)/.test(k))return 'Wrist'+k.at(-1);
    if(/^(Shin|Foot)/.test(k))return 'Foot'+k.at(-1);
    if(k==='TailVent'||k==='Skirt'||k.startsWith('Hem'))return 'Skirt';
    if(k.startsWith('Tail')||k.startsWith('Fluke'))return 'Tail';
    if(k==='Hips')return 'Lining';
    if(k.startsWith('Thigh'))return 'Thigh';
    if(k.startsWith('Hair'))return 'Hair';
    if(k.startsWith('Temple'))return 'Head';
    if(k==='Head'||k==='Bag')return k;
  };
  const labels=skeleton.bones.map(kind);
  const active=new Set();
  /** Group the lower half of the sleeve separately to check it against the back locks. */
  function part(i) {
    const index=ids[i],name=skeleton.bones[index].name;
    if(name.startsWith('Upper')&&positions[i*3+1]<1.9)return 'Sleeve'+name.at(-1);
    return labels[index];
  }
  paired.push(['Skirt','WristL'],['Skirt','WristR'],['Skirt','Tail'],['Skirt','Thigh'],['Lining','Tail'],
    ['SleeveL','Hair'],['SleeveR','Hair'],['SleeveL','Tail'],['SleeveR','Tail']);
  /** Build a conservative axis-aligned hierarchy over triangles in the bind pose. */
  function tree(list) {
   const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   if(list.length<30) return {box,list};
   const center=i=>triangles[i]*3;
   const sums=[0,0,0],sq=[0,0,0];
   for(const i of list)for(let k=0;k<3;k++){const v=positions[center(i)+k];sums[k]+=v;sq[k]+=v*v;}
   const variance=sq.map((v,k)=>v-sums[k]*sums[k]/list.length),k=variance.indexOf(Math.max(...variance));
   list.sort((a,b)=>positions[center(a)+k]-positions[center(b)+k]);
   const mid=list.length>>1;
   return {box,l:tree(list.slice(0,mid)),r:tree(list.slice(mid))};
  }
  const lists={};
  for(let i=0;i<triangles.length;i+=3) {
   const vertices=triangles.slice(i,i+3);
   const keys=new Set(Array.from(vertices,part).filter(Boolean));
   // Always skin all three corners, including those on an influence boundary.
   if(keys.size) for(const j of vertices)active.add(j);
   for(const key of keys)(lists[key]??=[]).push(i);
  }
  const trees=Object.fromEntries(Object.entries(lists).map(([k,list])=>[k,tree(list)]));
  if(!trees.Lining)throw new Error('The skirt is missing its waist lining');
  /** Refit triangle bounds after CPU skinning. */
  function fit(node) {
    const b=node.box;
    if(node.list) {
      for(let k=0;k<3;k++){b[k]=Infinity;b[k+3]=-Infinity;}
      for(const i of node.list)for(let j=i;j<i+3;j++)for(let k=0;k<3;k++) {
        const v=positions[triangles[j]*3+k];b[k]=Math.min(b[k],v);b[k+3]=Math.max(b[k+3],v);
      }
    } else {
      const x=fit(node.l),y=fit(node.r);
      for(let k=0;k<3;k++){b[k]=Math.min(x[k],y[k]);b[k+3]=Math.max(x[k+3],y[k+3]);}
    }
    return b;
  }
  /** Only report a candidate if even individual triangle boxes have no separating axis. */
  function candidate(a,b) {
   for(let k=0;k<3;k++)if(a.box[k]>b.box[k+3]||b.box[k]>a.box[k+3])return false;
   if(a.l)return candidate(a.l,b)||candidate(a.r,b);
   if(b.l)return candidate(a,b.l)||candidate(a,b.r);
   for(const i of a.list)for(const j of b.list) {
     let overlap=true;
     for(let k=0;k<3;k++) {
       const at=(i,n)=>positions[triangles[i+n]*3+k];
       if(Math.min(at(i,0),at(i,1),at(i,2))>Math.max(at(j,0),at(j,1),at(j,2))||Math.min(at(j,0),at(j,1),at(j,2))>Math.max(at(i,0),at(i,1),at(i,2))){overlap=false;break;}
     }
     if(overlap) {
       const ta=triangles[i],tb=triangles[j];
       const key=part(ta)+'/'+part(tb);
       const local=ch.object.getObjectByName('Hips').matrixWorld.clone().invert();
       if(!(key in firstContact))firstContact[key]=[ta,tb].map(v=>({
         name:skeleton.bones[ids[v]].name,vertex:source[v][1],position:pt.fromArray(positions,v*3).applyMatrix4(local).multiplyScalar(160).toArray().map(x=>+x.toFixed(2))
       }));
       return true;
     }
   }
   return false;
  }
  const candidates={},count=65,firstContact={},wideVents=[];
  for(const clip of ch.getAnimationClips())for(let j=0;j<count;j++) {
    ch.resetPose();ch.update(0,j*clip.duration/(count-1),{action:clip.name,expression:'neutral'});
    ch.object.updateMatrixWorld(true);
    for(const i of active) source[i][0].getVertexPosition(source[i][1],pt).toArray(positions,i*3);
    if(!pleatCorners.every(nearTail))wideVents.push([clip.name,j]);
    for(const root of Object.values(trees)) fit(root);
    for(const [a,b] of paired) if(candidate(trees[a],trees[b])) (candidates[`${a}/${b} ${clip.name}`]??=[]).push(j);
  }
  return {clips:ch.getAnimationClips().length,samplesPerClip:count,pairs:paired.length,firstContact,candidates,wideVents};
 });
 console.log(JSON.stringify(result));assert.deepEqual(result.candidates,{});
  assert.deepEqual(result.wideVents,[],'both lower pleats must stay close to the tail');
}finally{await browser.close();}
