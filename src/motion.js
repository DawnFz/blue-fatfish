import { ease, limit, scale, TAU } from './atelier.js';
import { animateHem } from './hem.js';
import { animateTail } from './tail.js';
import { animateHair } from './hair.js';

// Preserve the authored spring response; only the mapping from seconds to phase changes.
const sourceSeconds={idle:4.8,wave:2.2,sway:1.6,bow:1.7,hop:2.4};
export const pace=.75;
export const duration=Object.fromEntries(Object.entries(sourceSeconds).map(([key,t])=>[key,t/pace]));
const {sin,cos}=Math;

/** An asymmetric gesture with overlapping ease-in, hold, and release. */
function gesture(t,start,peak,release,end) {
  return ease((t-start)/(peak-start))*(1-ease((t-release)/(end-release)));
}
/** Use a short ballistic flight and reserve time for anticipation and impact recovery. */
function jumpMotion(q) {
  const flight=limit((q-.18)/.56);
  const prepare=gesture(q,.015,.11,.115,.20);
  const land=gesture(q,.69,.79,.795,.96);
  const air=4*flight*(1-flight);
  const jump=air*ease(flight/.064)*ease((1-flight)/.064);
  const turn=ease(flight);
  return {jump,turn,prepare,land};
}
/** Drive every limb and secondary system from the same clock, including offline export. */
export function motion(action,q) {
  const dancing=action==='sway', greeting=action==='wave', hopping=action==='hop';
  // Two quick hops share a single tail cycle, so consecutive landings alternate sides.
  const phase=hopping?(q*2)%1:q;
  const a=TAU*phase,pulse=.5-.5*cos(a),sway=sin(a),drift=sin(a-.65);
  const salute=greeting?gesture(q,0,.2,.77,.984):0;
  const lean=action==='bow'?gesture(q,.035,.375,.51,.925):0;
  const rebound=action==='bow'?gesture(q,.825,.91,.915,1):0;
  const {jump,turn:spin,prepare,land}=jumpMotion(hopping?phase:0);
  const turn=hopping?Math.floor(q*2)+spin:0;
  // The pelvis starts each transfer. The rib cage and wrists arrive later.
  const step=dancing?sin(a+.16):0;
  const rock=dancing?.128*sin(a-.07):greeting?.04*salute+.018*sway:.012*sway;
  const spread=dancing?.395-.03*cos(2*a-.47):hopping?.08+.74*jump+.085*land:.028*pulse;
  const pitch=.296*lean-.026*rebound+.053*prepare+.061*land-.034*jump;
  const lift=(dancing?1.35-1.35*cos(2*a-.24):2.7*pulse)+4*jump-5*prepare-6*land;
  const yaw=dancing?-.05*step:-.105*prepare+.048*land;
  return {a,pulse,sway,drift,dancing,salute,lean,rebound,jump,turn,prepare,land,rock,spread,pitch,lift,yaw,hopping,q,step};
}
/** Shoulder and elbow lift together. The repeated arc travels to the wrist with a short delay. */
function arms(rot,m) {
  const {a,salute,spread,dancing,drift,jump,lean}=m;
  const oscillation=3*a-2.02;
  const flow=sin(oscillation);
  for(const s of [-1,1]) {
    const side=s<0?'R':'L', wave=s>0?salute:0;
    const asymmetry=dancing?.043*s*sin(a-.26):0;
    const swing=wave*(.63+.24*flow);
    // Opening the arms also brings them forward of the long side locks.
    const reach=.235*wave+.2*spread+.15*jump+(dancing?.066:0);
    const balance=s<0?salute:0;
    const clearance=.018+.04*balance;
    const raise=spread+asymmetry+clearance+.06*lean+wave*(.762+.058*sin(oscillation+.27));
    rot('Upper'+side,-.21*wave-.13*spread-.035*lean-.088*balance,-s*reach,s*raise);
    const trail=dancing?.12+.04*cos(2*a-.82)+s*.057*drift:0;
    rot('Fore'+side,-wave*(.16+.056*flow)-.41*trail,-s*.046*wave,s*(.045*spread+swing+trail));
    const flick=dancing?.094*sin(a-.93):0;
    rot('Hand'+side,-.06*spread,-s*(.22*wave+.15*spread),s*wave*.255*sin(oscillation-.55)+flick);
  }
}
/** Solve the two-link bend in a plane tilted from the hip to a planted ankle. */
function legs(rig,rot,m) {
  const {prepare,land,jump,turn,dancing,a,yaw,step}=m;
  const bend=.42*prepare+.47*land+(dancing?.17+.105*cos(2*a+.21):0);
  const shin=Math.asin(55/72*sin(bend));
  const reach=55*cos(bend)+72*cos(shin),shift=-16*step;
  const incline=Math.asin(-shift/reach),drop=127-reach*cos(incline);
  const b=rig.byName;
  b.Root.position.y=scale*jump*67;
  b.Hips.position.set(shift*scale,rig.rest[rig.index.Hips].y-drop*scale,0);
  rot('Root',0,turn*TAU,0);
  rot('Hips',0,yaw,.067*step);
  const undo=b.Hips.quaternion.clone().invert();
  for(const s of [-1,1]) {
    const side=s<0?'R':'L';
    const thigh=b['Thigh'+side],rest=rig.rest[rig.index[thigh.name]];
    // Cancel pelvis twist at the sockets. Both feet stay flat through the transfer.
    thigh.position.copy(rest).applyQuaternion(undo);
    thigh.rotation.set(-bend-jump*(.19+.075*s),0,incline,'ZXY');
    if(jump) thigh.rotateZ(s*.128*jump);
    thigh.quaternion.premultiply(undo);
    rot('Shin'+side,bend+shin+jump*(.46+.085*s));
    b['Foot'+side].rotation.set(-shin+.125*jump,0,-incline,'XZY');
  }
}
/** Anticipate the torso with the gaze; delay the hair ends and weighted bag. */
function torso(rig,rot,m) {
  const {a,sway,drift,rock,salute,lean,lift,pitch,jump,prepare,land,dancing,rebound,pulse}=m;
  rig.byName.Chest.position.y=rig.rest[rig.index.Chest].y+scale*lift;
  rot('Chest',pitch,dancing?.052*sin(a-.12):-.042*salute,rock-.067*m.step);
  const nod=lean*.153-.032*rebound+(dancing?.023*cos(2*a-.4):.017*sway)+.041*land-.019*jump;
  const glance=dancing?-.047*sin(a+.24):.054*drift+.09*salute;
  const tilt=dancing?-.022*sin(a+.28):rock*.42-.017*drift;
  rot('Neck',nod*.36,glance*.32,tilt*.38);
  rot('Head',nod*.64,glance*.68,tilt*.62);
  rot('Curl',.075*drift+.11*(land-prepare),0,.063*sin(a*2));
  rot('Bag',-.033*pulse-.12*lean-.052*jump-.035*land,.026*sin(a-.73),-.42*rock-.017*sin(2*a));
}
/** Compute one continuous cycle. All amplitudes are bounded, including follow-through. */
export function choreograph(rig,action,time) {
  const q=(time*pace/sourceSeconds[action])%1, m=motion(action,q);
  const rot=(name,x=0,y=0,z=0)=>rig.byName[name].rotation.set(x,y,z,'YXZ');
  legs(rig,rot,m);torso(rig,rot,m);arms(rot,m);animateTail(rot,m);
  animateHem(rig,action,q,sourceSeconds[action],motion);
  animateHair(rig,action,q,sourceSeconds[action],motion,m);
}
