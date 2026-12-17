import { ease, mix, TAU, tint } from './atelier.js';
import { hemWeights } from './hem.js';
import { tartan } from './paint.js';
import { bow, milk } from './trim.js';

const {sin,cos,PI}=Math;
const seam=PI-.434;
/** Unequal box pleats taper to a flat waistband and roll over at the hem. */
function folds(a,t) {
  const phase=18*a+.85*sin(3*a-.6)+.34*sin(7*a)+.52*t*sin(4*a+.2);
  const ripple=sin(phase)+.33*sin(phase*2+.62)+.12*sin(phase*3+.84);
  const depth=6.85+1.4*sin(3*a+.4)+.54*sin(7*a+1);
  return [depth*ripple*ease(t*1.45),.39+.33*ripple-.16*cos(phase-.5)];
}
/** Keep the moving vent attached at its edges and fade into the surrounding skirt. */
function weights(p,u) {
  const distance=Math.abs((u-.5)*TAU);
  const vent=1-ease((distance-.73)/2.04);
  if(vent>=1)return 'TailVent';
  return [...hemWeights(p),'TailVent',vent];
}

const ventHalfAngle=.49;
/** Turn the rear pleats in toward the tail and carry the tartan across the return. */
function returnPleat(p,offset,edge) {
  const y=p[1],distance=Math.abs(offset);
  const panel=(1-ease((distance-ventHalfAngle)/.19))*ease((y-711)/20);
  if(!panel)return {p,warp:0};
  // Measure the return in the rotating vent frame. Leave room for both sides of
  // the sweep at mid-height, then tuck the corners behind the narrower tail root.
  const tuck=ease((y-733)/53);
  const inset=19*ease((y-749)/46)*offset/ventHalfAngle;
  const across=63*offset/ventHalfAngle-inset-1.4*tuck;
  const depth=93-22*tuck+edge;
  const x=depth*sin(seam)+across*cos(seam),z=4+depth*cos(seam)-across*sin(seam);
  // Keep the thread spacing as the cloth turns inward, about one repeat per 90 units.
  return {p:[mix(p[0],x,panel),y,mix(p[2],z,panel)],warp:-panel*inset/90};
}
/** Form a continuous outside, rounded turned edge and inside without a solid floor. */
function section(u,v) {
  const a=seam+TAU*(u-.5);
  // Offset the cut slightly to center it on an elliptical, rather than circular, waist.
  const offset=a-seam-.06,f=Math.min(1,Math.abs(offset)/ventHalfAngle);
  const ripple=3.1*cos(3*a-.34)+2.5*sin(7*a+.5)+1.66*cos(13*a);
  const foldHeight=786.5+ripple+3.7*sin(a-.51);
  // Ease a steep arch into the existing hem without a sharp corner.
  const bottom=mix(713.6,foldHeight,f**7*(8-7*f));
  const turn=PI*Math.max(0,Math.min(1,(v-.45)/.1)),edge=1.8*cos(turn);
  const t=Math.min(v,1-v,.45)/.45;
  const y=mix(710.6,bottom,t)+1.65*sin(turn);
  const drape=(y-694)/93;
  const [fold,light]=folds(a,drape);
  const radial=fold+edge+1.65*sin(4*a+2*drape)*drape;
  // The side pleats tuck under the sleeve ends instead of catching the cuffs.
  const side=ease((Math.abs(sin(a))-.72)/.265)*ease((drape-.31)/.62);
  const rx=94+(44+4*drape)*drape+radial-10.5*side;
  const rz=81+(32+3*drape)*drape+radial;
  const {p,warp}=returnPleat([rx*sin(a),y,4+rz*cos(a)],offset,edge);
  const uv=[u*9+.024*sin(6*TAU*u)+warp,1.4-1.28*drape];
  return {p,uv,light,turn,drape};
}
/** Fit the moving rear opening while leaving the front hem intact. */
export function skirt(m) {
  // The stationary yoke overlaps the moving cloth rather than shearing a single
  // short strip of fabric through the tail at the far side of a turn.
  const material=tartan();
  m.loft([[692,94,82,4],[699,99,86,4],[707,103,88,4],[712,104,88.5,4]],{
    bone:'Skirt',material,paint:'#8c85a9',uv:(_,u,v)=>[u*9,1.4-v*.24]
  },120,6);
  const cols=360,rows=32;
  const samples=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>section(i/cols,j/rows)));
  const at=(u,v)=>samples[Math.round(v*rows)][Math.round(u*cols)];
  m.grid(cols,rows,(u,v)=>at(u,v).p,{
    material,bone:weights,edge:1.02,edgeColor:'#1f1e44',
    uv:(_,u,v)=>at(u,v).uv,
    paint:(p,u,v)=>{
      const {light,turn,drape}=at(u,v);
      const open=.5+.5*cos(turn);
      const shade=.05+open*(.44+.5*light)*(.74+.26*ease(drape*2));
      return tint('#595581','#fffaff',shade);
    }
  });
  bow(m,[65,725,93],27,hemWeights,.18,milk,1.14,-.43,.27);
}
