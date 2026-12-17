import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Model in the front sheet's pixel coordinates, with +z facing the viewer.
export const scale = 1 / 160;
export const world = ([x,y,z]) => new T.Vector3(x,926-y,z).multiplyScalar(scale);
export const TAU = Math.PI * 2;
export const mix = (a,b,t) => a+(b-a)*t;
export const limit = t => Math.max(0,Math.min(1,t));
export const ease = t => { const f=limit(t); return f*f*(3-2*f); };
export const vec = p => new T.Vector3(...p);
const ink = '#242042';
const colors = new Map();
/** Reuse linear RGB values across large vertex buffers. */
export function color(c) {
  if (c?.isColor) return c;
  if (!colors.has(c)) colors.set(c,new T.Color(c));
  return colors.get(c);
}
export const tint = (a,b,t) => color(a).clone().lerp(color(b),limit(t));
/** Evaluate a multi-channel Catmull–Rom spline including widths and offsets. */
export function spline(rows,t) {
  const s=limit(t)*(rows.length-1), i=Math.min(Math.floor(s),rows.length-2), f=s-i;
  const a=rows[Math.max(i-1,0)], b=rows[i], c=rows[i+1], d=rows[Math.min(i+2,rows.length-1)];
  return b.map((v,k)=>v+f*0.5*((c[k]-a[k])+f*((2*a[k]-5*v+4*c[k]-d[k])+f*(3*(v-c[k])+d[k]-a[k]))));
}
/** Produce a stable local frame along a strand (drawing coordinates). */
export function frame(path,t,front=[0,0,1]) {
  const p=spline(path,t), dir=vec(spline(path,t+0.0001)).sub(vec(spline(path,t-0.0001))).normalize();
  const w=dir.clone().cross(vec(front)).normalize(), d=w.clone().cross(dir).normalize();
  if (p[5]) { w.applyAxisAngle(dir,p[5]); d.applyAxisAngle(dir,p[5]); }
  return {p,w,d,dir};
}
/** Elliptic cross-section of a path. Angle zero is the visible front. */
export function section({p,w,d},a,extra=0) {
  return vec(p).addScaledVector(w,(Math.max(.06,p[3])+extra)*Math.sin(a))
    .addScaledVector(d,(Math.max(.06,p[4]??p[3])+extra)*Math.cos(a)).toArray();
}
/** Keep normals continuous where the UV seam duplicates vertices. */
function weldSeam(g,cols,rows) {
  const n=g.attributes.normal;
  for(let j=0;j<=rows;j++) {
    const i=j*(cols+1), avg=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+cols)).normalize();
    for (const k of [i,i+cols]) n.setXYZ(k,avg.x,avg.y,avg.z);
  }
}
/** Make a two-influence skin assignment, interpolated in bind space. */
export function blend(a,b,t) { return [a,b,ease(t)]; }
/** Character mesh builder. Pieces are batched by surface, not by bone. */
export class Atelier {
  /** All batches share the same armature and coordinate system. */
  constructor(rig) {
    this.rig=rig;
    this.batches=new Map();
    this.material=new T.MeshStandardMaterial({name:'Satin & wool',vertexColors:true,roughness:.83});
    this.outline=new T.MeshBasicMaterial({name:'Ink',vertexColors:true});
  }
  /** Generate a patch with UVs, optional skin interpolation and an ink hull. */
  grid(cols,rows,surface,options) {
    const {paint='#ffffff',bone='Chest',edge=0,edgeColor=ink,wrap=true,flip=false,uv,material=this.material}=options;
    const pos=[],rgb=[],tex=[],ids=[],weights=[],indices=[];
    for (let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const u=i/cols,v=j/rows,p=surface(u,v), point=world(p);
      pos.push(point.x,point.y,point.z);
      const c=color(typeof paint==='function'?paint(p,u,v):paint);
      rgb.push(c.r,c.g,c.b);
      const coords=uv?uv(p,u,v):[u,1-v]; tex.push(...coords);
      const joint=typeof bone==='function'?bone(p,u,v):bone;
      // An optional third influence pins a moving ring to its parent without hard seams.
      // A fourth influence lets a tailored opening follow an accessory without
      // dropping either of the adjacent spring panels or its waistband pin.
      const [a,b,t,anchor='Root',pin=0,driver='Root',follow=0]=typeof joint==='string'?[joint,joint,0]:joint;
      const ia=this.rig.index[a],ib=this.rig.index[b],ic=this.rig.index[anchor],id=this.rig.index[driver];
      if([ia,ib,ic,id].includes(undefined)) throw new Error('Undefined joint '+joint);
      const free=(1-pin)*(1-follow);
      ids.push(ia,ib,ic,id);weights.push((1-t)*free,t*free,pin*(1-follow),follow);
      if (j&&i) {
        const D=j*(cols+1)+i,C=D-1,B=D-cols-1,A=B-1;
        if(flip) indices.push(A,B,C,B,D,C); else indices.push(A,C,B,B,C,D);
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,array,size] of [['position',pos,3],['color',rgb,3],['uv',tex,2],['skinWeight',weights,4]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
    g.setIndex(indices); g.computeVertexNormals();
    if(wrap) weldSeam(g,cols,rows);
    this.batch(material,g);
    if(edge) this.ink(g,edge,edgeColor);
  }
  /** Expand only positions; UV, normal and skin attributes remain identical. */
  ink(g,edge,edgeColor) {
    const h=g.clone(), {position,normal,color:rgb}=h.attributes, c=color(edgeColor);
    const v=new T.Vector3(),n=new T.Vector3();
    for(let i=0;i<position.count;i++) {
      v.fromBufferAttribute(position,i);
      const thickness=typeof edge==='function'?edge(v):edge;
      v.addScaledVector(n.fromBufferAttribute(normal,i),thickness*scale);
      position.setXYZ(i,v.x,v.y,v.z); rgb.setXYZ(i,c.r,c.g,c.b);
    }
    // glTF has no back-side-only mode, so reverse winding explicitly for the ink shell.
    this.reverseFaces(h);
    const ns=h.attributes.normal.array;
    for(let i=0;i<ns.length;i++) ns[i]=-ns[i];
    this.batch(this.outline,h);
  }
  /** Reverse the indexed winding of an outline hull. */
  reverseFaces(g) {
    const idx=g.index.array;
    for(let i=0;i<idx.length;i+=3) [idx[i],idx[i+1]]=[idx[i+1],idx[i]];
  }
  /** Queue geometry for static merging before the first frame. */
  batch(mat,g) {
    if(!this.batches.has(mat)) this.batches.set(mat,[]);
    this.batches.get(mat).push(g);
  }
  /** Smooth horizontal rings defined by [y, radiusX, radiusZ, centerZ, centerX]. */
  loft(rows,options,cols=48,steps=rows.length*3) {
    const rings=Array.from({length:steps+1},(_,i)=>spline(rows,i/steps));
    this.ringSurface(rings,options,cols);
  }
  /** Join pre-sampled rings, allowing extra detail on only the curved part of a profile. */
  ringSurface(rings,options,cols) {
    const {warp,profile=1}=options,steps=rings.length-1;
    const exp=x=>Math.sign(x)*Math.abs(x)**profile;
    this.grid(cols,steps,(u,v)=>{
      const ring=rings[Math.round(v*steps)], a=TAU*u;
      const [y,rx,rz,z=0,x=0]=ring;
      const p=[x+Math.max(.04,rx)*exp(Math.sin(a)),y,z+Math.max(.04,rz)*exp(Math.cos(a))];
      return warp?warp(p,a,v,ring):p;
    },options);
  }
  /** Build a swept ribbon or a tapered cord, optionally facing a local axis. */
  strand(path,options,cols=12,steps=(path.length-1)*4) {
    // Preserve the full frequency of cuff ribs even when reducing swept trim.
    if (!options.ridge) cols=Math.max(6,Math.round(cols*.82));
    steps=Math.max(6,Math.round(steps*.8));
    const frames=Array.from({length:steps+1},(_,i)=>frame(path,i/steps,options.front));
    this.grid(cols,steps,(u,v)=>{
      const f=frames[Math.round(v*steps)], a=TAU*u;
      return section(f,a,options.ridge?.(a,v)??0);
    },options);
  }
  /** Ellipsoid, with optional displacement for fabric, hair and pompoms. */
  ball(center,r,options,cols=24,rows=14) {
    this.grid(Math.ceil(cols*.8),Math.ceil(rows*.8),(u,v)=>{
      const a=TAU*u,b=Math.PI*(.0001+.9998*v),s=Math.sin(b),k=options.noise?.(a,b)??1;
      return [center[0]+k*r[0]*s*Math.sin(a),center[1]-k*r[1]*Math.cos(b),center[2]+k*r[2]*s*Math.cos(a)];
    },options);
  }
  /** Create a single skinned draw per material. */
  finish() {
    const {object,skeleton}=this.rig;
    object.updateMatrixWorld(true);
    for(const [material,parts] of this.batches) {
      const geometry=mergeGeometries(parts,false);
      const mesh=new T.SkinnedMesh(geometry,material);
      mesh.name=material.name.replaceAll(' ','_');
      mesh.frustumCulled=false;
      mesh.castShadow=material!==this.outline;
      object.add(mesh); mesh.bind(skeleton,new T.Matrix4());
      parts.forEach(p=>p.dispose());
    }
    this.batches.clear();
  }
}
