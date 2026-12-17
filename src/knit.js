import * as T from 'three';
import { ease, limit, TAU, tint } from './atelier.js';

const {sin,cos,PI}=Math;
const bone='Head', cream='#fff4ed', shadow='#d5acb0';

/** A tile of interlocking yarn loops. The same yarn relief drives color and normals. */
function yarnMaps() {
  const size=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#242424'; c.fillRect(0,0,size,size);
  c.lineCap=c.lineJoin='round';
  // Repaint the border cells so the V-shaped stitches continue through the wrap.
  for(let j=-1;j<=12;j++) for(let i=-1;i<=8;i++) {
    const col=(i+8)%8,row=(j+12)%12;
    const x=(i+.5)*size/8+1.25*sin(row*1.7+col*2.7),y=j*size/12+1.1*cos(col*3.4-row*1.5);
    for(const sign of [-1,1]) {
      c.beginPath();c.moveTo(x+sign*10,y-2);
      c.bezierCurveTo(x+sign*16,y+7,x+sign*8,y+15,x+sign*4,y+22);
      for(const [w,grey] of [[15,63],[12,123],[9,175],[6,211],[3,226]]) {
        c.strokeStyle=`rgb(${grey},${grey},${grey})`;c.lineWidth=w;c.stroke();
      }
    }
  }
  const height=c.getImageData(0,0,size,size).data;
  const rgb=c.createImageData(size,size),normal=c.createImageData(size,size);
  const value=(x,y)=>height[4*(((y+size)%size)*size+(x+size)%size)]/255;
  let seed=301;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=4*(y*size+x);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const fiber=(seed/4294967296-.5);
    const dx=.62*(value(x-2,y)-value(x+2,y))+.1*fiber;
    const dy=.62*(value(x,y+2)-value(x,y-2))-.08*fiber;
    const length=Math.hypot(dx,dy,1),v=221+38*value(x,y)+11*fiber;
    normal.data.set([128+127*dx/length,128+127*dy/length,128+127/length,255],i);
    rgb.data.set([v,v-.9,v-.4,255],i);
  }
  /** Canvas-backed maps can be embedded by the same offline GLB exporter as the face. */
  function map(pixels,name,space) {
    const tile=document.createElement('canvas');tile.width=tile.height=size;
    tile.getContext('2d').putImageData(pixels,0,0);
    const texture=new T.CanvasTexture(tile);
    texture.name=name;texture.colorSpace=space;texture.anisotropy=4;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    return texture;
  }
  return {map:map(rgb,'Wool loops',T.SRGBColorSpace),normalMap:map(normal,'Wool relief',T.NoColorSpace)};
}

/** Slouch the crown slightly off center. All relief uses the same local hat frame. */
function hatPoint(a,r,h) {
  const d=184*cos(a)*r, bend=ease(h/159);
  // Pull the front fold over the hair instead of burying the band behind it.
  const front=ease((cos(a)*r+.07)/.73);
  return [202*sin(a)*r-14*bend,337-.683*d-.73*h+5*bend+front*(7-17*ease(h/105)),
    -51+.73*d-.683*h-9*bend+front*(50+10*sin(a)**2)];
}
/** Vary the fullness without letting the gathers distort the crown pole. */
function crown(a,q,pad=0) {
  const r=sin(q),h=cos(q),t=ease(r/.55);
  const fold=2.6*sin(5*a+q)+1.55*sin(9*a-q*1.4)+1.3*cos(3*a+q*2.5);
  const crownDimple=2.8*Math.exp(-((q/.146)**2));
  const gather=sin(9*a-.64*sin(3*a)+q*6)*1.65*ease(q/.205)*Math.exp(-((q/.38)**2));
  const offset=pad+t*fold*(.5+.5*sin(q*2))+gather;
  return hatPoint(a,r*(1+offset/194),h*(167+offset)-crownDimple);
}

// Unequal panels alternate a three-strand plait with two-strand rope twists.
const panels=[
  [0,3,3.8,.12],[.72,2,4.35,.49],[1.38,3,3.75,.97],[2.12,2,4.45,1.3],
  [2.77,3,3.6,.38],[3.57,2,4.1,.1],[4.18,3,3.75,1.94],[4.93,2,4.3,.83],[5.55,3,3.9,1.32]
];
/** Carry each column into the gathered top with a natural twist and a small sideways drift. */
function column(a,q) {
  return a+.23*cos(q)+.046*sin(3*q+4*a)+.025*cos(6*q-3*a);
}
/** Sweep a flattened yarn bundle along the fabric, weaving over and under its partners. */
function braid(m,material,[base,count,turns,phase],strand) {
  const triple=count===3;
  const start=.05+.018*(1+sin(7*base)),end=1.545;
  const rows=84,cols=8;
  const frames=Array.from({length:rows+1},(_,i)=>{
    const t=i/rows,q=start+(end-start)*t;
    const f=TAU*turns*t+phase+TAU*strand/count+.27*sin(TAU*t+base)+.09*sin(18*t-phase);
    const taper=ease(t/.052)*ease((1-t)/.095),gather=.12+.88*(sin(q)**.69);
    const size=gather*(.97+.075*sin(4*PI*t+base));
    const height=triple?sin(2*f):cos(f);
    const a=column(base,q)+sin(f)*(triple?12.3:7.7)*size/(193*sin(q));
    const center=size*(.24+2.62*height-7.5*(1-taper));
    return {q,a,center,rad:(triple?8.55:7.8)*size,width:4.3*size,shade:.77+.15*height};
  });
  m.grid(cols,rows,(u,v)=>{
    const {q,a,center,rad,width}=frames[Math.round(v*rows)];
    return crown(a+rad*sin(TAU*u)/(193*sin(q)),q,center+width*(cos(TAU*u)+.15*cos(2*TAU*u)));
  },{bone,material,paint:(p,u,v)=>tint(shadow,cream,frames[Math.round(v*rows)].shade+.14*cos(u*TAU)),
    uv:(p,u,v)=>[u,(1-v)*3.1]});
}
/** A folded ribbed band with uneven tension, rounded rims and a knitted surface. */
function brim(m,material) {
  const ribs=48;
  const rib=(a,b)=>cos(ribs*a+.75*sin(3*a)+.44*sin(9*a+.6)+.28*sin(b));
  m.grid(ribs*7,32,(u,v)=>{
    const a=TAU*u,b=TAU*v,k=rib(a,b),depth=1.95*k+.66*cos(7*a+.2);
    const lift=2.4*sin(3*a-.7)+1.2*sin(7*a+1.7);
    return hatPoint(a,1+(6.5+(15.2+depth)*sin(b))/194,8+lift+(28+.55*depth)*cos(b));
  },{bone,material,edge:1.04,edgeColor:'#725768',
    paint:(p,u,v)=>tint('#d5aaaf','#fff8f0',.7+.29*rib(TAU*u,TAU*v)+.05*sin(10*PI*u)),
    uv:(p,u,v)=>[29*u,(1-v)*2]});
}
/** Draw in the last row of stitches toward the center of the beanie. */
function drawstring(m,material) {
  m.grid(112,8,(u,v)=>{
    const a=TAU*u,b=TAU*v,curl=9*a+.33*sin(3*a);
    const q=.052+.014*cos(curl)+.018*sin(b);
    return crown(a,q,.7+1.25*sin(curl)+2.05*cos(b));
  },{bone,material,paint:(p,u)=>tint(shadow,cream,.72+.18*sin(9*TAU*u)),
    uv:(p,u,v)=>[u,1-v]});
}
/** Reuse one set of embedded stitch and normal maps for all wool surfaces. */
export function woolMaterial(m) {
  return m.merino??=new T.MeshPhysicalMaterial({name:'Merino',vertexColors:true,roughness:1,metalness:0,
    sheen:.14,sheenColor:'#ffdcd2',sheenRoughness:1,normalScale:new T.Vector2(.62,.62),...yarnMaps()});
}
/** Build a matte wool cap and its low-relief, alternating cable panels. */
export function knitCap(m) {
  const material=woolMaterial(m);
  m.grid(160,46,(u,v)=>crown(u*TAU,.0001+v*1.625),{
    bone,material,edge:1.1,edgeColor:'#6e5064',uv:(p,u,v)=>[u*16,(1-v)*2.98],
    paint:(p,u,v)=>{
      const a=TAU*u,q=v*1.625;
      let cavity=0,rib=0;
      for(const [base,count] of panels) {
        const distance=Math.abs(sin((a-column(base,q))*.5))*386*sin(q);
        const halfWidth=(count===3?17:14)*(.22+.78*sin(q)**.69);
        cavity+=Math.exp(-((distance/halfWidth)**2));
        rib+=Math.exp(-(((distance-halfWidth-6)/4.6)**2));
      }
      const tension=.065*sin(11*a+q*2)+.045*sin(5*a-q);
      const knit=.055*cos(47*a+3.3*q+.75*sin(5*a))+.045*sin(24*a+q);
      return tint('#d7afb2',cream,limit(.94+(tension+knit-.48*cavity-.24*rib)*ease(q/.13)-.22*ease((q-1.28)/.2)-.28*(1-ease(q/.125))));
    }
  });
  for(const panel of panels)for(let strand=0;strand<panel[1];strand++)braid(m,material,panel,strand);
  m.grid(64,5,(u,v)=>hatPoint(u*TAU,.82+.18*v,-15+v*12),{bone,paint:'#e9d4db',flip:true});
  drawstring(m,material);brim(m,material);
}
