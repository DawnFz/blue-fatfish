import { blend, spline } from './atelier.js';
import { shoeMark } from './paint.js';
import { bow, cuff, dark, knitStrand, milk, navy } from './trim.js';

import { tail } from './tail.js';
import { arm } from './arms.js';
import { skirt } from './skirt.js';
import { bag, sweater } from './wardrobe.js';

const skin='#ffe4da', woolLine='#695065', lining='#201f42';
/** Close the space behind the tail root without putting a floor across the skirt. */
function underlay(m) {
  m.loft([[696,62,20,14],[716,80,31,19],[744,75,31,19],[759,58,24,15],[766,.1,.1,10]],{
    bone:'Hips',paint:lining
  },48,12);
}
/** Meet the lining at a shared ring, without a skin-colored outline inside the skirt. */
function linedLeg(m,x,thigh,shin) {
  const profile=[[733,1,1,0,x],[766,34,36,0,x],[792,34,33,0,x],[826,30,30,0,x],[850,27,28,0,x],[859,.1,.1,0,x]];
  const steps=21,hem=6.6,split=Math.ceil(hem);
  const rings=Array.from({length:steps+1},(_,i)=>spline(profile,i/steps));
  const join=spline(profile,hem/steps);
  m.ringSurface([...rings.slice(0,split),join],{bone:thigh,paint:lining},32);
  m.ringSurface([join,...rings.slice(split)],{
    bone:([,y])=>blend(thigh,shin,(y-790)/42),paint:skin,edge:1.08,edgeColor:'#7c505f'
  },32);
}
/** Warmers, cable-knit ribs, separate sole and a miniature embroidered whale. */
function leg(m,s,mark) {
  const side=s<0?'R':'L', thigh='Thigh'+side, shin='Shin'+side, foot='Foot'+side, x=s*44;
  linedLeg(m,x,thigh,shin);
  const path=[[814,29],[820,35],[835,33],[844,37],[858,34],[871,37],[882,34],[890,36],[901,28],[905,.1]].map(([y,w])=>[x,y,1,w,w*.96]);
  m.strand(path,{bone:shin,paint:milk,edge:1.11,edgeColor:woolLine,ridge:a=>Math.cos(12*a)*.95},36,30);
  knitStrand(m,path,shin,[-1.85,-.86,0,.89,1.8,2.85],1.75,4.3,1.9);
  cuff(m,[[x,810,1,27],[x,813,1,34],[x,821,1,35],[x,831,1,34],[x,834,1,31]],shin,17,1.1);
  bow(m,[s*68,832,31],16.8,shin,s*.12,navy,1.03,-s*.52,.085);
  m.loft([[875,.1,.1,1,x],[879,23,26,4,x],[887,32,39,11,x],[898,35,49,13,x],[914,34,49,12,x],[919,31,44,12,x],[920,.1,.1,12,x]],{bone:foot,paint:navy,edge:1.25,profile:.85},36,23);
  m.loft([[910,.1,.1,10,x],[912,34,48,12,x],[920,35,49,12,x],[924.52,32,46,12,x],[924.52,.1,.1,12,x]],{bone:foot,paint:dark,edge:1.05,profile:.85},36,12);
  m.grid(14,8,(u,v)=>{
    const dx=(u-.5)*35, y=895+v*18;
    return [x+dx,y,62.9-.017*dx*dx-.023*(y-906)**2];
  },{bone:foot,material:mark,wrap:false});
}
/** Assemble all garments and accessories around the common rig. */
export function addOutfit(m) {
  sweater(m); skirt(m); underlay(m); bag(m); tail(m);
  const mark=shoeMark();
  for(const s of [-1,1]) { arm(m,s); leg(m,s,mark); }
}
