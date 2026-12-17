import { blend, TAU, tint } from './atelier.js';
import { tailPrint } from './paint.js';

// Preserve the original centerline, including the width and depth at every station.
const spine=[[0,738,-39,23,27],[39,766,-79,38,40],[86,799,-125,36,34],[140,826,-187,27,25],[181,833,-228,17,16],[215,823,-254,10,11],[230,815,-265,.1,.1]];
const joints=[
  ['Tail',[0,743,-40]],['TailDrift',[59,782,-99]],['TailMid',[93,802,-132]],
  ['TailBend',[143,827,-190]],['TailEnd',[181,833,-228]],['Fluke',[207,825,-249]]
];
const lobes=[
  ['FlukeUpper',[[211,825,-252,4,4],[219,813,-260,13,10],[221,798,-270,20,14],[218,783,-278,17.4,11.8],[220,771,-285,9,6.3],[227,761,-292,.14,.14]]],
  ['FlukeOuter',[[210,825,-251,4,4],[231,821,-263,13.5,10],[251,820,-272,20,13],[268,817,-278,18,12],[289,807,-282,9,6],[302,799,-283,.14,.14]]]
];

/** Use overlapping pitch and sweep pivots, plus one flexible joint per lobe. */
export function addTailJoints(joint) {
  let parent='Hips';
  for(const [name,center] of joints) {joint(name,parent,center);parent=name;}
  for(const [name,path] of lobes)joint(name,'Fluke',path[2].slice(0,3));
}
/** Parameterize skinning by length along the spine rather than transverse vertex x. */
function tailWeights(p,u,v) {
  const at=Math.min(v/.88,1)*(joints.length-1),i=Math.min(Math.floor(at),joints.length-2);
  return blend(joints[i][0],joints[i+1][0],at-i);
}
/** Round the fin web into two tapered blades with low-contrast flowing rays. */
function flukePaint(p,u,v) {
  const arc=Math.sin(Math.PI*v),lateral=Math.sin(TAU*u);
  const ray=Math.cos(13*lateral+1.3*v)*arc;
  return tint('#405296','#7595e2',.44+.31*arc-.24*arc*lateral*lateral+.07*ray);
}
/** The speckles are printed in the tail UVs and never protrude from its surface. */
export function tail(m) {
  m.strand(spine,{bone:tailWeights,edge:1.48,material:tailPrint(),uv:(_,u,v)=>[u,1-v]},56,76);
  for(const [name,path] of lobes) {
    m.strand(path,{
      bone:(p,u,v)=>blend('Fluke',name,(v-.12)/.74),edge:1.18,paint:flukePaint,
      ridge:(a,v)=>.49*Math.cos(13*Math.sin(a)+1.3*v)*Math.sin(Math.PI*v)**2
    },32,51);
  }
}
/** Carry the lift and sweep toward the fins after the pelvis reverses. */
export function animateTail(rot,m) {
  const {hopping,dancing,drift,sway,a,q,land,prepare}=m;
  const arc=TAU*q+.35;
  const yaw=hopping?.765-.797*Math.cos(arc):dancing?.785-.785*Math.sin(a-.45):.118*sway;
  const beat=hopping?arc:a,energy=hopping?1:dancing?.9:.46;
  const pitch=hopping?-.065*Math.sin(a-.62)-.042*prepare+.056*land:.046*Math.sin(2*a);
  rot('Tail',pitch,yaw,hopping?.035*Math.sin(a+.24):.035*drift);
  // The rear opening follows the tail base while the front of the skirt stays put.
  rot('TailVent',0,yaw*.555,0);
  for(let i=1;i<joints.length;i++) {
    const wave=beat-.37*i,lag=a-.42*i;
    const flex=energy*(.032+.018*i);
    const vertical=flex*Math.sin(lag)*(hopping?-1:1)+.024*land;
    const sweep=flex*Math.sin(wave)*(hopping?-1:1)+.023*Math.sin(lag*2-.6);
    const twist=flex*.76*Math.sin(lag-.6)+.018*land;
    rot(joints[i][0],vertical,sweep,twist);
  }
  for(const [index,[name]] of lobes.entries()) {
    const t=a-2.34-index*.4,fin=energy*(.19*Math.sin(t)+.068*Math.sin(2*t));
    rot(name,fin,.11*energy*Math.cos(beat-2.37),fin*.62+(index?1:-1)*.067*land);
  }
}
