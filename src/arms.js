import { blend, ease, spline, TAU, tint } from './atelier.js';
import { woolMaterial } from './knit.js';
import { bow, knitStrand, milk, navy } from './trim.js';

/** A turned-back long cuff. Its closed, recessed lining hides the hand at every angle. */
function sleeveEnd(m,side,sign) {
  const rows=[[-35,24],[-30,32],[-24,34],[-12,35],[6,35.6],[15,35.9],[18,33.6],
    [18.5,30.5],[16,28.5],[11,27.4],[9,25],[8,22],[6,14],[4,.01]];
  const rib=(u,v)=>Math.cos(TAU*20*u+.36*Math.sin(5.3*v))*ease((.88-v)/.34);
  const a=.287,c=Math.cos(a),s=Math.sin(a);
  m.grid(80,34,(u,v)=>{
    const [t,r]=spline(rows,v),theta=TAU*u,k=r*(1+.029*rib(u,v));
    const across=k*Math.sin(theta);
    // Squash the opening softly in depth; the inside gathers into a narrow fabric fold.
    const squash=1-.28*ease((v-.08)/.41)-.46*ease((v-.56)/.3);
    const depth=k*Math.cos(theta)*squash;
    const along=t+1.4*Math.cos(2*theta)*ease(v/.4)*ease(r/15);
    return [sign*(173+c*across+s*along),758-s*across+c*along,28+depth+.065*along];
  },{
    material:woolMaterial(m),uv:(_,u,v)=>[u*6,2*(1-v)],
    bone:(p,u,v)=>blend('Fore'+side,'Hand'+side,ease((v-.12)/.3)*.65),
    edge:.94,edgeColor:'#7c5e70',flip:sign<0,
    paint:(p,u,v)=>tint(tint('#edd0d3',milk,.61+.39*rib(u,v)),'#986d89',ease((v-.48)/.54))
  });
}
/** A raglan shoulder blends out of the torso before reaching the elbow. */
export function arm(m,s) {
  const side=s<0?'R':'L', upper='Upper'+side, lower='Fore'+side;
  const bone=([x,y])=>y<614?blend('Chest',upper,((y-545)+.43*(Math.abs(x)-62))/68):blend(upper,lower,(y-618)/85);
  const rows=[
    [44,551,6,4,7],[64,564,5,23,29],[84,582,6,30,37],[103,608,8,33.5,40],
    [124,647,13,37,42],[150,685,20,43,47],[161,717,23,46,46],
    [164,730,25,39,38],[166,738,26,27,27],[168,744,26,15,16]
  ].map(([x,...p])=>[x*s,...p]);
  // Vary tension around the elbow, gathering the fabric just above the cuff.
  const rib=(a,v)=>Math.cos(18*a+.67*Math.sin(7*v+2*a));
  m.strand(rows,{
    bone,material:woolMaterial(m),edge:.94,edgeColor:'#947782',
    ridge:(a,v)=>ease(v/.31)*ease((1-v)/.18)*(.76*rib(a,v)+1.25*Math.cos(5*a-4*v)*ease((v-.37)/.24)),
    paint:(p,u,v)=>tint('#d7afb7',milk,.89+.1*rib(TAU*u,v)-.13*Math.cos(9*TAU*u)),
    uv:(p,u,v)=>[u*6,(1-v)*5.6]
  },90,66);
  const columns=Array.from({length:9},(_,i)=>TAU*i/9+.02*s);
  knitStrand(m,rows,bone,columns,2.8,4.8,2.2,.14,.734);
  sleeveEnd(m,side,s);
  bow(m,[s*175,702,70],21,lower,-s*.2,navy,.86,-s*.37,.12);
}
