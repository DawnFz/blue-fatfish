import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
/** Reconstruct an exported skin, inspect every weight and test all clips independently. */
window.importModel=async base64=>{
  const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const {scene:model,animations}=await new GLTFLoader().parseAsync(data.buffer,'');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.56,2.56,2.93,-2.93,.01,100);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(760,870);
  camera.position.set(1,3.5,12);camera.lookAt(0,2.5,0);
  scene.background=new T.Color('#f5f5ff');scene.add(new T.HemisphereLight('#fff8ff','#fff1ff',1.72));
  const sun=new T.DirectionalLight('#fffdfb',1.57);sun.position.set(-4,7,5);scene.add(sun,model);
  const mixer=new T.AnimationMixer(model), meshes=[];
  let finite=true,weights=true,motion=true,minY=Infinity,vertices=0;
  model.traverse(o=>{
    if(!o.isSkinnedMesh)return;meshes.push(o);
    const a=o.geometry.attributes; vertices+=a.position.count;
    for(const k of Object.keys(a)) finite=finite&&a[k].array.every(Number.isFinite);
    for(let i=0;i<a.skinIndex.count;i++) {
      const idx=new T.Vector4().fromBufferAttribute(a.skinIndex,i),w=new T.Vector4().fromBufferAttribute(a.skinWeight,i);
      if(idx.toArray().some(v=>v>=o.skeleton.bones.length)||Math.abs(w.x+w.y+w.z+w.w-1)>.00001||Math.min(...w.toArray())<0)weights=false;
    }
  });
  const point=new T.Vector3(),hand=new T.Vector3(),foot=new T.Vector3(),tail=new T.Vector3();
  let minHandTail=Infinity,minFootFluke=Infinity,maxFlukeX=-Infinity,minFlukeX=Infinity;
  for(const clip of animations) {
    mixer.stopAllAction(); mixer.clipAction(clip).play();let delta=0;
    for(let j=0;j<=32;j++) {
      mixer.setTime(j/32*clip.duration);scene.updateMatrixWorld(true);
      const skeleton=meshes[0].skeleton;
      skeleton.getBoneByName('Fluke').getWorldPosition(tail);
      if(clip.name==='sway') {maxFlukeX=Math.max(maxFlukeX,tail.x);minFlukeX=Math.min(minFlukeX,tail.x);}
      for(const s of ['L','R']) {
        skeleton.getBoneByName('Hand'+s).getWorldPosition(hand);
        skeleton.getBoneByName('Foot'+s).getWorldPosition(foot);
        minHandTail=Math.min(minHandTail,tail.distanceTo(hand));
        minFootFluke=Math.min(minFootFluke,tail.distanceTo(foot));
      }
      for(const bone of skeleton.bones) {
        finite=finite&&bone.matrixWorld.elements.every(Number.isFinite);
        delta=Math.max(delta,bone.quaternion.angleTo(new T.Quaternion()));
      }
      for(const mesh of meshes) {
        const a=mesh.geometry.attributes;
        for(let i=0;i<a.position.count;i++) {
          if(a.position.getY(i)>.31)continue;
          mesh.getVertexPosition(i,point);minY=Math.min(minY,point.y);
        }
      }
    }
    motion=motion&&delta>.02;
  }
  mixer.stopAllAction();mixer.clipAction(animations[1]).play();mixer.setTime(1.33);renderer.render(scene,camera);
  return {finite,weights,motion,minY,vertices,minFootFluke,minHandTail,minFlukeX,maxFlukeX,png:renderer.domElement.toDataURL()};
};
