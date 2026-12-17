import { ease, scale, spline, TAU, tint } from './atelier.js';
import { bow, charm, navy, puff } from './trim.js';
import { knitCap } from './knit.js';
import { lockWeights, templeWeights } from './hair.js';

const head='Head', blue='#494f94', ink='#201d46';
const strandStyle={bone:head,edge:1.55,edgeColor:ink};
/** Set the forelock against the new knit crown. */
function beanie(m) {
  knitCap(m);
  // The crown curl rises in front of the band and returns to a fine tip.
  m.strand([[-122,195,102,.2,.2],[-111,171,105,5.5,4.6],[-83,147,109,7.5,6],[-50,130,116,7.4,5.6],[-19,125,127,6.9,6.1],[5,134,141,8,6.9],[17,155,150,8.3,7.3],[18,182,154,9,7.4],[12,210,158,8.4,7],[5,234,152,5.9,5],[2,247,137,2,2]],{...strandStyle,bone:'Curl',paint:(_,u,v)=>tint('#343473','#7278c0',.58*Math.sin(v*3.1)+.16*Math.cos(TAU*u))},22,54);
}
// Profile in diagonal coordinates [y-z, y+z, slope]. The diagonal stays monotone
// as the cheek turns from nearly vertical to nearly horizontal at the chin.
const jawArc=[
  [346.57,629.93349,.835223],[353,634.65818,.635346],[365,640.24422,.309451],
  [381,642.48624,-.008842],[397,640.42272,-.240615],[414,634.44774,-.463567],
  [428,626.38628,-.706981],[439,617.53041,-.883358],[452.60103,604.85008,-.957921]
];
/** Sample a tangent-matched Hermite arc, allowing only an outward correction. */
function jawOffset(y,z) {
  const u=y-z;
  if(u<=jawArc[0][0]||u>=jawArc.at(-1)[0]) return 0;
  const j=jawArc.findIndex(([k])=>k>=u);
  const [a,p,m]=jawArc[j-1],[b,q,n]=jawArc[j],t=(u-a)/(b-a);
  const target=p+(q-p)*ease(t)+(b-a)*t*(1-t)*((1-t)*m-t*n);
  return Math.max(0,(target-y-z)*.5);
}
/** Retain the original latitude samples and subdivide only the lower jaw. */
function faceRings(rows) {
  const result=[],steps=64,first=42,last=62;
  for(let i=0;i<=steps;i++) {
    const splits=i>=first&&i<last?5:1;
    for(let j=0;j<splits;j++) {
      const ring=spline(rows,(i+j/splits)/steps);
      const [y,,rz,z]=ring;
      const offset=i>=first&&i<last?jawOffset(y,z+rz):0;
      result.push([...ring,0,offset]);
    }
  }
  return result;
}
/** Give the brow, eye socket, nose, cheeks and chin independent depths in profile. */
function face(m,texture) {
  const rings=[
    [255,.1,.1,10],[277,65,56,12],[318,115,93,15],[363,139,117,15],
    [398,145,124,13],[430,142,124,11],[457,136,123,10],[467,133,122,10],
    [473,131,123,11],[478,129,125,13.4],[483,127,126,15.2],[489,123,126,15.6],
    [497,115,124,15.4],[508,100,117,16],[517,81,103,21],
    [524,55,78,31],[528,30,46,46],[529,.08,.08,60]
  ];
  m.ringSurface(faceRings(rings),{
    bone:head,material:texture.material,edgeColor:'#794957',
    // Leave room for the small normal change at the first subdivided ring.
    edge:({z})=>1.55+.004*ease((z/scale-137)/4),
    warp:([x,y,z],a,_v,[,,,,,offset])=>{
      const c=Math.cos(a),front=ease(c*2.8);
      const round=offset*ease((c-.49)/.5);
      // A broader cross-section below each eye, with zero displacement on both
      // principal axes. Scaling by the ring width also closes the chin smoothly.
      const arch=.2*x*Math.sin(a)*c*ease((c-.12)/.42)*Math.exp(-(((y-489)/42)**2));
      const socket=5.4*ease(Math.abs(x)/38)*Math.exp(-(((y-484)/14)**2));
      const temple=11.5*ease((Math.abs(x)-16)/70)*Math.exp(-(((y-451)/47)**2));
      return [x,y+round,z-front*(socket+temple)+arch+round];
    },
    paint:([x,y])=>tint('#dfb5be','#ffffff',1-.41*ease((y-498)/31)-.62*ease((Math.abs(x)-83)/55)),
    uv:([x,y,z])=>z>20?[.5+x/320,1-(y-250+5*ease((y-480)/28))/300]:[0,0]
  },112);
  for(const s of [-1,1]) {
    m.ball([s*136,479,-2],[20,25,17],{...strandStyle,paint:'#ffdfd7',edgeColor:'#753d58'});
    m.ball([s*144,481,11],[9,13,6],{bone:head,paint:'#f9aeb1'},16,10);
  }
}
/** Shaded indigo locks with per-strand lowlights and blue tips. */
function hairPaint(p,u) {
  const k=ease((p[1]-458)/288), light=.54+.29*Math.cos(TAU*u)+.1*Math.sin(TAU*u*3);
  return tint(tint('#29295f','#505797',light),tint('#424c99','#7695e4',light),k);
}
// The long locks sweep across the center, not down a mirrored parting.
// Each point is [x, y, z, width, depth] in the drawing's coordinates.
const backLocks=[
  [[-125,350,-69,24,18],[-152,455,-91,51,43],[-152,530,-119,63,53],[-188,609,-137,56,47],[-195,662,-143,46,41],[-183,702,-150,32,26],[-190,715,-146,15,13],[-216,714,-132,.1,.1]],
  [[122,367,-62,28,20],[151,455,-86,53,47],[164,531,-113,59,54],[196,598,-127,52,53],[183,669,-136,51,49],[163,706,-135,35,30],[164,722,-132,18,16],[192,728,-125,.1,.1]],
  [[-77,342,-104,31,25],[-102,449,-124,65,45],[-122,530,-149,59,46],[-106,591,-167,62,48],[-114,656,-169,60,47],[-138,704,-166,41,35],[-124,739,-168,20,17],[-100,744,-164,9,8],[-81,735,-157,.1,.1]],
  [[83,354,-108,39,26],[112,458,-122,63,47],[109,545,-151,63,52],[126,609,-169,58,49],[102,676,-172,53,40],[101,718,-169,32,27],[116,742,-163,15,13],[144,745,-155,.1,.1]],
  [[-43,343,-120,38,29],[-50,444,-141,60,48],[-51,513,-165,61,48],[-69,591,-174,61,47],[-55,661,-174,64,47],[-49,703,-172,52,39],[-64,737,-173,27,22],[-95,750,-169,.1,.1]],
  [[19,337,-121,32,25],[47,443,-142,64,49],[68,526,-169,61,48],[64,599,-177,66,50],[39,655,-179,65,48],[26,705,-174,54,38],[49,743,-175,27,22],[81,751,-168,12,9],[102,743,-164,.1,.1]],
  [[-29,360,-132,21,17],[-13,456,-155,44,38],[19,525,-186,52,38],[3,581,-199,51,34],[-21,623,-201,39,31],[-24,658,-203,23,21],[-10,687,-205,11,10],[12,696,-193,.1,.1]]
];
/** Shade along the flow of each lock, with a quiet highlight over the bend. */
function lockPaint(p,u,v) {
  const a=TAU*(u-.5),side=Math.sin(a),back=Math.cos(a);
  const rim=ease((back-.22)/.74),bend=v-.54+.055*side;
  const shine=Math.exp(-((bend/.22)**2));
  const streak=Math.exp(-(((side-.22-.14*Math.sin(v*TAU))/.16)**2));
  const base=tint(hairPaint(p,u),'#20204e',.19*(1-rim));
  return tint(base,'#859bed',rim*(.092+shine*(.089+.05*streak)));
}
/** The hair curtain hangs behind the torso and can lag behind head rotation. */
function backHair(m) {
  const bone=lockWeights('Hair');
  const style={...strandStyle,bone,paint:hairPaint,edge:1.25};
  m.loft([[260,.1,.1,-57],[309,131,84,-68],[399,174,108,-72],[501,183,77,-104],[582,191,70,-120],[661,209,59,-131],[701,185,51,-130],[722,152,36,-124],[737,96,24,-130],[743,.1,.1,-130]],style,56,36);
  for(const [index,path] of backLocks.entries()) {
    m.strand(path,{...style,bone:lockWeights('HairBack'+index),paint:lockPaint,edge:1,edgeColor:'#2a2c5b'},38,60);
  }
  // Keep the two side loops within the swept outline of the sleeves.
  const loops=[
    [[148,389,-29,26,23],[163,471,-51,38,33],[187,545,-60,45,38],[221,611,-75,43,38],[231,663,-82,33,27],[242,696,-77,23,17],[271,706,-72,12,10],[292,681,-61,.1,.1]],
    [[122,431,-48,19,21],[140,512,-60,38,39],[130,586,-77,47,37],[167,637,-97,42,37],[179,690,-92,34,32],[206,728,-87,15,13],[230,724,-87,.2,.2]],
    [[178,422,-27,4,4],[196,494,-36,10,9],[224,547,-39,9,8],[255,578,-44,11,10],[274,616,-51,11,9],[264,649,-58,10,9],[232,668,-64,.2,.2]],
    [[160,413,-67,6,6],[192,481,-85,8,7],[222,528,-86,10,9],[229,559,-94,8,7],[198,592,-110,.1,.1]]
  ];
  for(const sign of [-1,1]) {
    for(const [i,path] of loops.entries()) {
      const points=path.map(([x,y,z,w,d])=>{
        const end=ease((y-590)/122),bend=Math.sin(Math.PI*ease((y-407)/279));
        return [sign*x+end*7-bend*5,y+sign*end*7,z,w,d];
      });
      const chain=(i<2?'HairSide':'HairWisp')+(sign<0?'R':'L');
      m.strand(points,{...style,bone:lockWeights(chain),edge:1.4},i<2?24:14,42);
    }
  }
}
/** Soft highlights on a small arc of a particular lock. */
function sheen(m,x,y,z,w,h,angle) {
  const dx=h*Math.sin(angle);
  m.strand([[x-dx,y-h,z-1,.1,.1],[x-.4*dx,y-h*.51,z,w*.87,1.9],[x,y,z,w,2],[x+.54*dx,y+h*.63,z,w*.79,1.4],[x+dx,y+h,z-.5,.1,.1]],{bone:head,paint:'#737cc0'},10,12);
}
// The locks share their roots under the cap, but part at different heights.
// Each row holds a root, the longer free side, and the shorter bow side.
const templeLocks=[
  {
    root:[[39,220,35,.1,.1],[97,255,71,41,27],[146,310,78,40,36]],
    free:[[166,379,24,35,38],[170,447,12,34,33],[156,506,16,24,25],[129,539,27,.1,.1]],
    bow:[[163,373,24,34,38],[164,436,13,32,33],[151,490,16,20,25],[128,514,29,.1,.1]]
  },
  {
    root:[[26,226,57,.1,.1],[83,256,95,37,29],[123,314,110,40,35]],
    free:[[145,378,88,38,32],[148,443,56,35,29],[149,497,51,31,23],[131,533,54,22,20],[112,548,60,12,11],[87,552,64,.1,.1]],
    bow:[[138,381,89,39,32],[143,445,53,34,30],[137,488,52,29,25],[122,509,64,20,17],[104,518,72,11,10],[82,515,78,.1,.1]]
  },
  {
    root:[[2,220,83,.1,.1],[47,253,122,39,33],[78,308,147,41,39]],
    free:[[97,360,140,37,36],[110,410,118,26,24],[126,441,98,13,13],[125,463,88,.1,.1]],
    bow:[[97,358,140,37,36],[104,396,121,23,25],[115,428,98,13,12],[110,448,84,.1,.1]]
  },
  {
    cheek:true,
    root:[[142,349,62,9,8]],
    free:[[151,410,45,25,28],[148,459,55,31,31],[131,492,74,24,25],[110,506,89,13,12],[89,508,99,.1,.1]],
    bow:[[145,406,48,27,27],[140,453,56,28,31],[122,482,73,21,24],[95,496,98,.1,.1]]
  },
  {
    paint:hairPaint,
    root:[[143,448,1,16,19]],
    free:[[150,492,4,30,28],[140,530,8,28,25],[121,552,19,19,16],[105,561,26,10,9],[93,570,32,.1,.1]],
    bow:[[141,480,4,30,27],[127,514,12,31,25],[118,537,23,20,18],[122,554,29,10,9],[139,561,35,.1,.1]]
  }
];
/** Fringe and shallow forehead cap; the three points leave the eyes clear. */
function bangs(m) {
  const style={...strandStyle,paint:(p,u)=>tint('#343576','#555da6',.4+.46*Math.cos(TAU*u)+.14*Math.sin((p[1]-220)*.018))};
  m.loft([[205,.1,.1,-25],[222,83,71,-23],[251,138,106,-19],[316,179,143,-12],[378,191,150,-13],[426,190,144,-14],[474,181,125,-20],[505,145,93,-27],[516,97,50,-39],[522,.1,.1,-42]],{
    ...style,paint:blue,
    // Recess the hair foundation behind the temples to clear the narrower face.
    warp:([x,y,z],a)=>[x,y,z-55*ease((y-325)/78)*ease(Math.cos(a)*1.6)]
  },68,38);
  // Ease the front curl out of the temple shadow without a hard color step.
  const curlPaint=(p,u)=>tint('#373979',style.paint(p,u),ease((p[1]-447)/42));
  for(const [s,side] of [[-1,'free'],[1,'bow']]) {
    const bone=templeWeights(s);
    for(const lock of templeLocks) {
      const path=[...lock.root,...lock[side]].map(([x,...r])=>[x*s,...r]);
      const paint=lock.cheek?curlPaint:lock.paint??style.paint;
      m.strand(path,{...style,paint,bone},32,48);
    }
    sheen(m,s*127,299,138,6,14,s*.43); sheen(m,s*116,307,144,3,7,s*.36);
    sheen(m,s*82,320,186,6,10,s*.28); sheen(m,s*72,322,186,3,6,s*.26);
  }
  // Taper along the two different crown surfaces, ending beneath the fringe.
  const roots=[
    [[-5,249,155,.1,.1],[-17,248,162,3.4,2.4],[-30,253,168,4.1,2.7],[-45,267,175,3.9,2.6],[-55,276,177,2.7,1.9],[-65,288,180,1.3,1],[-75,299,183,.1,.1]],
    [[5,253,158,.1,.1],[17,252,156,3.5,2.8],[30,257,156.5,4,3.3],[45,271,169,3.6,2.5],[55,280,176,2.2,1.9],[64,291,181,1.2,1],[76,303,184,.1,.1]]
  ];
  for(const path of roots)m.strand(path,{bone:head,paint:'#353572'},20,40);
  // An asymmetric central lock and the smaller tuft peeking out beneath it.
  m.strand([[1,218,82,.1,.1],[-24,250,121,36,35],[-40,316,153,44,42],[-43,373,165,34,35],[-39,417,173,24,22],[-32,444,171,13,13],[-18,463,157,.1,.1]],style,34,54);
  m.loft([[207,.1,.1,65,0],[230,26,22,104,7],[258,42,33,131,6],[302,49,38,156,2],[356,55,36,169,-4],[403,49,30,165,-7],[431,33,21,154,-2],[449,18,12,145,11],[459,.1,.1,137,32]],style,56,62);
  for(const spot of [[-23,326,199,8,17,.14],[-14,328,201,5.5,11,.1],[4,328,201,4.6,10,.06],[21,326,197,3.8,8,0]]) sheen(m,...spot);
}
/** One continuous fin, with a plump root and a swept, scalloped lower lip. */
function earFin(m,sign) {
  // Lateral position, color seam, upper / lower heights, fore-aft center and depth.
  const path=[
    [158,400,2,1.5,10,2],[180,432,44,18,14,30],
    [196,445,53,27,15,38],[216,453,39,23,12,37],
    [237,459,27,18,3,33],[258,460,17,13,-9,24],
    [278,455,7.5,7,-20,13],[291,449,.19,.15,-28,.2]
  ];
  const steps=64;
  const sections=Array.from({length:steps+1},(_,i)=>spline(path,i/steps));
  m.grid(48,steps,(u,v)=>{
    const [x,y,upper,lower,z,depth]=sections[Math.round(v*steps)];
    const a=TAU*u,c=Math.cos(a),s=Math.sin(a);
    const scallop=.5+.5*Math.cos((x-193)*TAU/23+.54*c);
    const edge=ease((x-183)/19)*ease((290-x)/16);
    const under=lower-5.1*edge*scallop;
    return [sign*x,y-(s>0?upper:under)*s,z+depth*c+3.2*s];
  },{...strandStyle,flip:sign<0,edge:1.35,
    paint:(p,u,v)=>{
      const height=Math.sin(TAU*u);
      if(height<-.06)return tint('#cecfed','#fffaff',.64-.33*height);
      return tint('#282553','#454582',.26+.51*height+.1*Math.sin(5*v));
    }});
}
/** Ears and asymmetrical head accessories. */
function fins(m) {
  for(const sign of [-1,1])earFin(m,sign);
  bow(m,[186,354,111],32,head,.14,navy,.88,-.84,.045);
  m.strand([[190,359,120,2],[194,371,124,2],[199,386,126,2]],{bone:head,paint:'#fff1ed'});
  puff(m,[199,389,126],19,head);
  charm(m,[168,286,127],1.08,head,-.78);
}
/** Assemble head, hair and hat in bind pose. */
export function addHead(m,texture) {
  face(m,texture); backHair(m); bangs(m); beanie(m); fins(m);
}
