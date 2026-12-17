import { blend, scale, TAU } from './atelier.js';
import { springSampler } from './springs.js';

// Name, lateral pivot, depth, response frequency and travel. The softer tips
// of the surface curls are deliberately out of phase with the underlying mass.
const chains=[
  ['Hair',0,-104,15,.75],
  ['HairBack0',-162,-110,14,.95],['HairBack1',160,-108,15.2,1],
  ['HairBack2',-108,-142,16,.88],['HairBack3',108,-143,13.8,1.02],
  ['HairBack4',-52,-163,12.8,1.05],['HairBack5',53,-166,14.4,.96],
  ['HairBack6',0,-182,17.6,.87],
  ['HairSideR',-178,-65,13.2,1.18],['HairSideL',178,-65,14.1,1.14],
  ['HairWispR',-194,-48,11.6,1.29],['HairWispL',194,-48,12.2,1.32]
];
const temples=['R','L'].map(side=>({name:'Temple'+side,slot:chains.findIndex(([key])=>key==='HairSide'+side)}));
const stride=6;
const sampleHair=springSampler(chains.length*stride,hairForces);

/** Append independent chains without changing the original skeleton indices. */
export function addHairJoints(joint) {
  for(const [name,x,z] of chains.slice(1)) {
    joint(name,'Head',[x,456,z]);
    joint(name+'End',name,[x,585,z-12]);
  }
  temples.forEach(({name},i)=>joint(name,'Head',[i?142:-142,409,46]));
}
/** Pin the cap seam to the head and transfer bending gradually toward each tip. */
export function lockWeights(name) {
  return ([,y])=>y<536?blend('Head',name,(y-417)/119):blend(name,name+'End',(y-536)/152);
}
/** Hold the fringe clear of the eyes and move the ends of the framing curls. */
export function templeWeights(sign) {
  const {name}=temples[sign<0?0:1];
  return ([,y])=>blend('Head',name,(y-424)/117);
}
/** Damped root and tip response to lateral motion, spin and vertical velocity. */
function hairForces(state,speed,accel,m,prev,dt) {
  const spin=TAU*(m.turn-prev.turn)/dt,up=(m.jump-prev.jump)/dt;
  const drive=(m.rock-prev.rock)/dt,transfer=(m.step-prev.step)/dt;
  const wind=.18*drive+.012*transfer+.011*spin;
  const rise=.066*spin*spin+23*m.land-3.5*up;
  const flare=.00078*spin*spin+.16*m.land+.024*m.prepare;
  // Keep the swept volume behind the sleeves even during the dip of a bow.
  const back=.12*m.jump+.106*m.land+.029*m.lean+.051*m.rebound+.049*m.salute+.011*Math.sin(2*m.a);
  for(const [i,[,x,,rate,gain]] of chains.entries()) {
    const side=x/194,offset=i*stride;
    const sweep=wind+side*(flare+2.16*m.rock*m.rock);
    const buoyancy=rise*(.69+.47*Math.abs(side))+.067*side*transfer*Math.abs(transfer);
    const targets=[sweep,back,.26*buoyancy,1.36*state[offset]+.19*sweep,
      .82*state[offset+1]+.05*m.land,.74*buoyancy+state[offset+2]];
    for(let j=0;j<stride;j++) {
      const p=offset+j,k=rate*(j<3?1.26:.89);
      const target=targets[j]*(j<3?gain:1);
      accel[p]=k*k*(target-state[p])-1.36*k*speed[p];
    }
  }
}
/** Bound the spring excursions near the shoulders and bake them as ordinary joints. */
export function animateHair(rig,action,q,length,motion,m) {
  const at=sampleHair(action,q,length,motion);
  for(const [i,[name,x]] of chains.entries()) {
    const p=i*stride,side=x/194;
    for(const [j,id] of [name,name+'End'].entries()) {
      const n=p+3*j,bone=rig.byName[id];
      const swing=.29*Math.tanh(at(n)/.29),lift=at(n+2);
      bone.rotation.set(at(n+1),-.24*swing+.018*side*m.jump,swing,'YXZ');
      bone.position.y=rig.rest[rig.index[id]].y+scale*lift;
    }
  }
  for(const [i,{name,slot}] of temples.entries()) {
    const side=i?1:-1,signal=at(slot*stride);
    const joint=rig.byName[name];
    joint.rotation.set(-.024*m.jump,0,.06*Math.tanh(signal*5)+side*.027*m.jump);
    joint.position.y=rig.rest[rig.index[name]].y+scale*.24*at(slot*stride+2);
  }
}
