import { ease, scale, TAU } from './atelier.js';
import { springSampler } from './springs.js';

const sectors=10;
const label=i=>'Hem'+i;
const sin=Math.sin,cos=Math.cos;
const sampleHem=springSampler(2*sectors,hemForces);

/** Mount panel pivots around the waistband in the same angular order as the skirt UVs. */
export function addHemJoints(joint) {
  for(let i=0;i<sectors;i++) {
    const a=TAU*i/sectors;
    joint(label(i),'Skirt',[104*sin(a),716,4+89*cos(a)]);
  }
}
/** Keep the waistband fixed, split the lower pleats between adjacent moving panels. */
export function hemWeights([x,y,z]) {
  const at=(1+Math.atan2(x,z-4)/TAU)*sectors;
  const i=Math.floor(at),f=at-i;
  const influence=ease((y-713)/65)*ease((Math.hypot(x,z-4)-32)/58);
  return [label(i%sectors),label((i+1)%sectors),f,'Skirt',1-influence];
}
/** Project centrifugal force and body motion onto a panel's local outward axis. */
function targets(m,prev,dt,angle) {
  const omega=TAU*(m.turn-prev.turn)/dt;
  const side=sin(angle),front=cos(angle);
  const drive=(m.rock-prev.rock)/dt, nod=(m.pitch-prev.pitch)/dt;
  const swing=(m.yaw-prev.yaw)/dt;
  const up=(m.jump-prev.jump)/dt;
  // A signed vertical term leaves the hem behind on take-off and curls it up on descent.
  const flare=.00122*omega*omega-.019*up+.093*m.land+.025*m.prepare;
  const sway=m.dancing?2.45:1;
  const wave=sway*(.061*drive+.4*m.rock)*side+(.042*nod+.12*m.lean)*front;
  const flutter=.016*sin(m.a*2-angle*2)*(.15+m.jump+m.land+(m.dancing?.66:0))+.007*m.pulse;
  const radial=flare*(1+.15*cos(2*angle-m.a))+wave+flutter;
  return [radial,-.0069*omega-.14*swing-.072*sway*drive*front+.031*nod*side];
}
/** Couple neighboring skirt panels so the tartan stays continuous at the seam. */
function hemForces(state,speed,accel,current,previous,dt) {
  for(let k=0;k<sectors;k++) {
    const target=targets(current,previous,dt,k*TAU/sectors);
    for(let j=0;j<2;j++) {
      const p=2*k+j,n=state.length;
      const tension=state[(p+n-2)%n]+state[(p+2)%n]-2*state[p];
      accel[p]=288*(target[j]-state[p])-19*speed[p]+85*tension;
    }
  }
}
/** Apply local radial and tangential travel without moving the waist. */
export function animateHem(rig,action,q,length,motion) {
  const sample=sampleHem(action,q,length,motion);
  for(let k=0;k<sectors;k++) {
    const a=TAU*k/sectors,s=sin(a),c=cos(a),name=label(k);
    const outward=.31*Math.tanh(sample(2*k)/.31);
    const tangent=.19*Math.tanh(sample(2*k+1)/.19);
    const b=rig.byName[name];
    b.rotation.set(-outward*c+tangent*s,0,outward*s+tangent*c);
    b.position.y=rig.rest[rig.index[name]].y+scale*18*outward;
  }
}
