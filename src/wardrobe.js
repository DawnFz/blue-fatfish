import { blend, ease, spline, TAU, tint } from './atelier.js';
import { sweaterPrint } from './paint.js';
import { cable, dark, milk, navy, puff } from './trim.js';

const seam='#826271';
const torsoSkin=([,y])=>blend('Chest','Hips',(y-646)/75);
const frontRows=[
  [545,29,30,5],[556,66,50,6],[572,88,66,8],[592,93,77,11],[619,97,85,12],
  [645,101,90,12],[664,106,92,11],[681,111,92,10],[692,108,90,9],[702,100,85,8]
];
/** The knit, cable relief and strap all use the same curved front panel. */
function surfaceDepth(y,x) {
  let a=0,b=1;
  for(let i=0;i<12;i++) {
    const mid=(a+b)*.5;
    if(spline(frontRows,mid)[0]<y) a=mid; else b=mid;
  }
  const [,rx,rz,cz]=spline(frontRows,(a+b)*.5);
  return cz+rz*Math.sqrt(Math.max(0,1-(x/rx)**2));
}
/** Taper under the jaw and flare into the shoulders. Blend both ends of the neck. */
function throat(m) {
  const bone=([,y])=>y<536?blend('Head','Neck',(y-513)/23):blend('Neck','Chest',(y-536)/25);
  m.loft([[504,31,26,8],[519,29,26,9],[531,27,25,8],[544,28,26,7],[555,39,33,6],[563,52,39,5]],{
    bone,edge:1.04,edgeColor:'#965468',paint:([,y],u)=>tint('#df918f','#ffe0d2',ease((y-516)/31)*(.78+.18*Math.cos(TAU*u)))
  },36,16);
}
/** Rounded fabric ribbing, including the shadowed inside edge of the collar. */
function welt(m,rows,ribs,bone,notch,thickness,rearRise=0) {
  const rib=(a,v)=>Math.cos(a*ribs+Math.sin(v*Math.PI*2)*.24);
  m.loft(rows,{
    bone,edge:1.05,edgeColor:seam,
    warp:([x,y,z],a,v)=>{
      const d=thickness*rib(a,v),front=Math.max(0,Math.cos(a));
      const drape=notch*front**1.65*(1-.32*v)-rearRise*Math.max(0,-Math.cos(a))**2+1.2*Math.sin(3*a+.46);
      return [x+d*Math.sin(a),y+drape,z+d*Math.cos(a)];
    },
    paint:(p,u,v)=>{
      const groove=.65+.35*rib(u*TAU,v);
      return tint('#d8b7bd',tint('#ebced0',milk,groove),ease(v/.29));
    }
  },ribs*4,24);
}
/** Full front volume with the hem blousing over a narrower bottom band. */
export function sweater(m) {
  throat(m);
  m.loft(frontRows,{
    ...sweaterPrint(),bone:torsoSkin,edge:1.23,edgeColor:seam,
    warp:([x,y,z],a)=>{
      const fold=2.15*Math.sin(9*a+y*.029)*ease((Math.abs(x)-58)/37)*ease((y-594)/60);
      return [x+fold*Math.sin(a),y,z+fold*Math.cos(a)];
    },
    paint:([x,y],u)=>tint('#e6d1d6','#ffffff',.79+.2*Math.sin(TAU*9*u+y*.029)*ease((Math.abs(x)-46)/40)-.46*ease((593-y)/25))
  },80,40);
  welt(m,[[553,24,21,6],[536,39,35,6],[528,56,46,6],[529,67,55,6],[535,74,63,7],[546,77,68,8],[555,82,75,8],[564,85,79,8],[570,79,77,8],[573,69,63,7]],32,'Chest',19,1.08);
  welt(m,[[679,100,84,8],[681,107,92,9],[687,112,95,9],[701,114,95,8],[710,113,93,7],[714,107,89,6],[713,96,76,5]],42,torsoSkin,7,.82,5);
  for(const s of [-1,1]) cable(m,(t,dx,dz)=>{
    const x=s*(70+18*t)+dx, y=578+108*t;
    return [x,y,surfaceDepth(y,x)+dz+1];
  },{bone:torsoSkin},2.4,4,2.1);
}
/** Small oval lugs in the face plane. */
function loop(m,[x,y,z],rx,ry,radius,bone,paint) {
  m.grid(24,8,(u,v)=>{
    const a=TAU*u,b=TAU*v,d=Math.cos(b)*radius;
    return [x+(rx+d)*Math.sin(a),y-(ry+d)*Math.cos(a),z+Math.sin(b)*radius];
  },{bone,paint,edge:.42,edgeColor:'#383256'});
}
/** A folded ribbon with piped edges and a free span from shoulder to clasp. */
function sling(m) {
  const bone=([,y])=>blend('Chest','Bag',(y-551)/69);
  const path=[[-51,556,-48,4.9,2.4],[-45,539,-23,5,2.4],[-42,528,9,5,2.4],[-43,534,42,5,2.4],[-46,546,62,5.3,2.5],[-50,564,78,5.3,2.5]];
  for(const [x,y,extra] of [[-55,583,10],[-62,607,11],[-71,633,16],[-77,649,23]]) {
    path.push([x,y,Math.max(81,surfaceDepth(y,x)+extra),5.3,2.4]);
  }
  m.strand(path,{bone,edge:.88,edgeColor:'#201c45',front:[0,-.52,1],
    paint:(p,u)=>tint('#37386e','#7175a8',ease((Math.abs(Math.sin(u*TAU))-.66)/.32))},18,44);
  const [x,y,z]=path.at(-1);
  loop(m,[x-1,y+4,z+1],6.1,7.7,1.9,'Bag','#bdbcd9');
  m.strand([[x-1,656,z,3.8,2.4],[-79,660,100,4,2.6],[-80,667,110,5,3]],{bone:'Bag',paint:dark},10,12);
}
/** Round whale bag. The attachment point and handle remain on the bag bone. */
export function bag(m) {
  sling(m);
  const style={bone:'Bag',edge:1.2,paint:navy};
  m.loft([[661,1,1,103,-80],[668,20,13,103,-81],[682,33,21,104,-88],[705,39,25,104,-92],[727,33,21,104,-94],[735,20,14,104,-95],[738,.1,.1,104,-95]],style,40,28);
  m.strand([[-128,711,111,.2,.2],[-121,718,120,9,6],[-102,721,125,13,6],[-87,718,126,12,6],[-69,714,121,7,6],[-57,704,111,.1,.1]],{bone:'Bag',paint:'#fff8f2'},18,20);
  m.ball([-53,700,107],[8.5,14,10],{...style,paint:dark},16,12);
  loop(m,[-52,699,117],3.7,6,1.25,'Bag','#9998bd');
  m.ball([-98,702,129],[4,5,2],{bone:'Bag',paint:'#1c1d53'},12,10);
  m.ball([-97,700,131],[1.7,2,1],{bone:'Bag',paint:'#fff'},10,8);
  m.strand([[-84,661,107,2.4],[-76,660,111,2.4],[-62,666,111,2.4],[-53,685,109,2.4]],{...style,edge:.65},10,16);
  puff(m,[-87,668,121],14,'Bag');
}
