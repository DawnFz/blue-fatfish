import * as T from 'three';
import { ease, limit, mix } from './atelier.js';

/** A local, exportable sRGB texture with a paint context in design pixels. */
function canvasMap(name,width,height,w,h) {
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d'); ctx.scale(width/w,height/h);
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace; map.anisotropy=4; map.name=name;
  return {ctx,map};
}
/** Fill a path drawn in design space. */
function fill(c,path,paint) { c.fillStyle=paint; c.fill(new Path2D(path)); }
/** Draw a rounded line with a consistent stroke cap. */
function line(c,path,paint,width) {
  c.strokeStyle=paint; c.lineWidth=width; c.lineCap=c.lineJoin='round'; c.stroke(new Path2D(path));
}
/** Elliptical detail in local image space. */
function dot(c,x,y,rx,ry,paint,tilt=0) {
  c.fillStyle=paint; c.beginPath(); c.ellipse(x,y,rx,ry,tilt,0,Math.PI*2); c.fill();
}
/** Paint a radial blush which feathers to transparent. */
function blush(c,x,y,strength) {
  c.save(); c.translate(x,y); c.scale(1.6,1);
  const g=c.createRadialGradient(0,0,0,0,0,24);
  g.addColorStop(0,`rgba(255,117,146,${strength})`); g.addColorStop(1,'#ffb3bb00');
  dot(c,0,0,24,24,g); c.restore();
}
/** Join the two tapered inner tufts to the lid with rounded, tangent roots. */
function innerTufts(surprised,shut=0) {
  const dx=surprised?.7:0,dy=surprised?-3.4:0;
  // As the eye shuts the points fold into the descending lash band.
  const point=(x,y,endX,endY)=>`${mix(x+dx,endX,shut)} ${mix(y+dy,endY,shut)}`;
  return `M ${point(32.4,448,33,457)} Q ${point(34.2,441.65,35,457.77)} ${point(39,437.5,37,458.39)}
    C ${point(41,435.8,38,458.7)} ${point(36.5,435.2,39,459)} ${point(35.1,430.9,40,459.22)}
    Q ${point(39.6,431.95,41,459.47)} ${point(44.9,430.25,43,459.89)}
    C ${point(48.1,429.2,45,460.31)} ${point(42.9,429.1,47,460.63)} ${point(40.6,425.05,49,460.86)}
    C ${point(48.3,426.5,53,461.32)} ${point(55,427.6,58,461.4)}`;
}
/** Interpolate the lash band from its open contour to the sleepy arc. */
function lashBand(shut) {
  if(shut===1) return 'M 33 457 C 56 465.8 84 460.2 104 449.4 Q 106 453 102 461.3 C 85 475.4 51 477.1 33 460 Q 31 457 33 457 Z';
  const at=(open,closed)=>mix(open,closed,shut);
  const start=innerTufts(false,shut)+` ${at(62.875,63)} ${at(426.125,461.07)}`;
  const top=`C ${at(76.75,77)} ${at(423.75,460.15)} ${at(92,92)} ${at(427,455.88)} ${at(102,104)} ${at(436,449.4)}`;
  const corner=`L ${at(111,104.3)} ${at(434,450.1)} L ${at(108,104.4)} ${at(441,451.4)} L ${at(117,104.4)} ${at(444,452.3)}
    L ${at(106,103.4)} ${at(452,458)} L ${at(101,102)} ${at(469,461.3)} Q ${at(99,101)} ${at(459,462.1)} ${at(96,100)} ${at(451,462.8)}`;
  const lower=`C ${at(91.5,91)} ${at(442.5,469)} ${at(79.5,78)} ${at(438.25,471.7)} ${at(66.625,66)} ${at(438.125,471.45)}
    C ${at(50.5,53)} ${at(437.96,471.2)} ${at(42,41)} ${at(445.4,467.6)} ${at(33.7,33)} ${at(449.25,460)}
    Q ${at(31.9,31)} ${at(449.8,457)} ${at(32.4,33)} ${at(448,457)} Z`;
  return start+top+corner+lower;
}
// Coordinates are mirrored about the nose. The outer lashes grow out of the
// lid rather than being a detached line at the corner of the eye.
const lids={
  happy:{
    body:'M 33 457 C 40 444 55 441 69 442.5 C 83 444 95 450 102 458.5 Q 104 461 100 465.5 L 96 469 C 79 456 57 451 36 462 Q 30.8 463.2 33 457 Z',
    tips:'M 65 444 Q 71 443 75 439.8 Q 75 444 72 446.5 Z M 88 451 Q 94 452 99 449 Q 98 454 94 456 Z M 96 457 Q 101 459 106 456.3 Q 104 462 100 463 Z',
    crease:'M 34 446 Q 42 438 53 437.5',glint:[61,447.4,6.3,1.9,.095]
  },
  sleepy:{
    body:lashBand(1),
    tips:'M 84 460 Q 93 456 96 449 Q 97 457 92 461 Z M 95 455 Q 104 452 109 446 Q 109 453 101 461 Z M 100 458 Q 107 457 111 454 Q 108 461 98 463 Z',
    crease:'M 43 454 Q 59 458 74 454',glint:[67,465.8,6,1.5,-.05]
  },
  blink:{
    body:'M 34 458 C 49 466 69 469 88 461.5 Q 101 456.5 108 450 Q 102 462 91 466 C 70 475 47 470 34 459.5 Q 32 457.5 34 458 Z',
    tips:'M 84 463 Q 96 458 98 451.5 Q 98 459 92 463.7 Z'
  }
};
/** Draw the lid fold, tapered lashes and glint in a single moving frame. */
function closedEye(c,expression,shut=1) {
  // A wink is the same thick smile stroke with a small upward cant.
  const lid=lids[expression==='wink'?'happy':expression]??lids.blink;
  if(expression==='wink') {c.translate(0,-2);c.transform(1,-.05,0,1,0,3.3);}
  const ink=c.createLinearGradient(32,460,111,460);
  ink.addColorStop(0,'#422137');ink.addColorStop(.38,'#201427');ink.addColorStop(.8,'#251321');ink.addColorStop(1,'#501f32');
  const details=ease((shut-.55)/.45);
  if(lid.crease) {
    c.save();c.translate(0,-38*(1-shut));c.globalAlpha=details;
    line(c,lid.crease,'#cd85937d',1.65);c.restore();
  }
  fill(c,shut===1?lid.body:lashBand(shut),ink);
  c.save();c.translate(0,-16*(1-shut));c.globalAlpha=ease(shut/.58);fill(c,lid.tips,ink);c.restore();
  if(lid.glint) {
    const [x,y,w,h,angle]=lid.glint;
    c.save();c.globalAlpha=details;dot(c,x,y-31*(1-shut),w,h,'#9b789146',angle);c.restore();
  }
}
/** Close both edges behind the lash so the iris stays round and does not leak. */
function naturalMask(shut) {
  const at=(open,closed)=>mix(open,closed,shut);
  const top=`M 33 ${at(450,457)} C 51 ${at(425,470)} 85 ${at(425,470)} 102 ${at(447,456)}`;
  return new Path2D(top+` Q 104 ${at(475,456)} 98 ${at(484,459)}`+
    ` C 85 ${at(503,470)} 51 ${at(503,470)} 37 ${at(485,459)} Q 32 ${at(479,457)} 33 ${at(450,457)} Z`);
}
/** Define both the aperture and the moving lash from one quadratic arc. */
function blinkLid(shut) {
  const inner=449+9*shut,outer=447+7*shut,bend=415+65*shut;
  const line=`M 32 ${inner} Q 65 ${bend} 106 ${outer}`;
  return {
    mask:new Path2D(line+` L 106 ${488-33*shut} Q 66 ${518-35*shut} 32 ${488-29*shut} Z`),
    lash:line+` Q 111 ${outer-2} 112 ${outer-7} L 105 ${outer-6} Q 68 ${bend-12+4*shut} 32 ${inner} Z`
  };
}
/** Keep the iris round while the opening narrows rather than compressing the eye texture. */
function eye(c,expression,closed,shut) {
  const surprised=expression==='surprised',rise=surprised?-11:0;
  line(c,`M 33 ${389+rise} Q 60 ${369+rise} 94 ${389+rise}`,'#553453',2.4);
  const natural=expression==='neutral';
  if(closed||shut>=.94) {closedEye(c,natural?'sleepy':expression);return;}
  c.save();
  if(surprised) c.translate(0,-1.5);
  if(expression==='wink') {c.translate(0,464);c.scale(1,.955);c.translate(0,-464);}
  const lid=shut&&!natural?blinkLid(shut):null;
  c.save();
  if(shut) c.clip(natural?naturalMask(shut):lid.mask);
  const socket='M 34 449 C 42 421 91 425 105 447 Q 102 481 83 491 Q 54 501 38 484 Q 30 471 34 449 Z';
  fill(c,socket,'#fffefe');
  c.save(); c.clip(new Path2D(socket));
  const x=65,y=462,w=surprised?22:27,h=surprised?27:34;
  const g=c.createLinearGradient(x,y-h,x,y+h);
  for(const [t,col] of [[0,'#131039'],[.29,'#282364'],[.53,'#344098'],[.74,'#597ad4'],[.9,'#94c6ff'],[1,'#eeeefe']]) g.addColorStop(t,col);
  dot(c,x,y,w+.9,h+.7,'#292052'); dot(c,x,y,w-1,h,g);
  c.save(); c.beginPath(); c.ellipse(x,y,w-1,h,0,0,2*Math.PI); c.clip();
  if(surprised) {c.translate(x,y);c.scale(w/27,h/34);c.translate(-x,-y);}
  dot(c,x,490,20,19,'#9ccfff88'); dot(c,x,493,14,12,'#d7f0ff95');
  dot(c,x,460,5.3,11.3,'#151343'); dot(c,x,449,5.6,5.3,'#fffffe');
  dot(c,x-1,454,1.8,2.1,'#defaff'); dot(c,x-17,478,2.4,2.4,'#fffffd');
  dot(c,x+17,477,2,2.8,'#daeeff'); dot(c,x,490,9,4,'#e7f6ff');
  c.restore(); c.restore(); c.restore();
  if(natural&&shut) {
    closedEye(c,'sleepy',shut);
    c.restore();return;
  }
  const lashes=c.createLinearGradient(36,440,108,447);
  lashes.addColorStop(0,'#2b1536'); lashes.addColorStop(.52,'#120e2c'); lashes.addColorStop(1,'#541736');
  if(lid) {
    fill(c,lid.lash,lashes);
    c.restore();return;
  }
  if(surprised) {
    fill(c,innerTufts(true)+` 63.375 422.75
      C 79 419.75 96 424 103 437 Q 110 439 115 434 Q 112 442 106 444
      L 102 460 Q 99 443 91 438 C 82.5 431 70.75 428.5 59.625 430.75
      C 47.8 433.14 43 443.25 34.4 445.85 Q 32.6 446.4 33.1 444.6 Z`,lashes);
    fill(c,'M 91 428 Q 101 434 108 429 Q 106 436 100 438 Z',lashes);
  } else if(natural) {
    fill(c,lashBand(0),lashes);
  } else {
    fill(c,'M 32 450 C 41 423 82 418 102 436 L 111 434 L 108 441 L 117 444 L 106 452 L 101 469 Q 99 459 96 451 C 87 434 48 434 32 450 Z',lashes);
    fill(c,'M 41 435 L 34 431 L 52 431 L 40 426 L 70 427 Z',lashes);
  }
  line(c,'M 40 480 Q 42 485 46 487 M 85 488 L 90 483','#53304d',1.45);
  c.restore();
}
/** Draw the reference's wide, rounded laughing mouth with a shallow double curve at the lip. */
function laugh(c) {
  const path='M -22 476 C -15 481 -8 478 -2 475 Q 0 474 2 475 C 9 478 15 481 22 476 C 27 493 21 517 2 518 C -19 520 -28 495 -22 476 Z';
  const inside=c.createLinearGradient(0,478,0,516);
  inside.addColorStop(0,'#bf515c');inside.addColorStop(.5,'#ef747b');inside.addColorStop(1,'#ffb3af');
  c.save();c.clip(new Path2D(path));
  fill(c,path,inside);
  fill(c,'M -26 500 Q -8 474 26 488 L 25 521 H -25 Z','#ffa5a7');
  fill(c,'M 15 478 Q 19 484 22 476 Z','#fff2dd');
  c.restore();
  const rim=c.createLinearGradient(0,478,0,518);
  rim.addColorStop(0,'#8e3f4e');rim.addColorStop(1,'#d8828b');
  line(c,path,rim,1.35);
}
/** Use a quiet asymmetric grin for a wink and a small round mouth for surprise. */
function mouth(c,expression) {
  if(expression==='happy')return laugh(c);
  const linework='#874550';
  const lips={
    neutral:'M -7 509 Q 0 511 7 509',
    sleepy:'M -5 510 Q 0 511.4 5 510',
    wink:'M -11 505 C -6 512 5 513 12 502.5'
  };
  if(lips[expression]) {
    const wink=expression==='wink';
    line(c,lips[expression],wink?linework:'#985f64',wink?2.25:1.5);
    return;
  }
  const path='M -6 506 C -6 495 6 495 6 506 C 6 516 -6 516 -6 506 Z';
  c.save(); c.clip(new Path2D(path));
  fill(c,path,'#893c55');
  dot(c,0,515,5,7,'#ff99a3');
  c.restore();line(c,path,linework,1.45);
}
/** The eyes and lips are painted directly on the convex face, never floating cards. */
export function facePaint() {
  const {ctx:c,map}=canvasMap('Ocean eyes',1024,1024,320,300);
  c.translate(160,-250);
  const material=new T.MeshBasicMaterial({name:'Porcelain',map,vertexColors:true});
  let last='';
  /** Quantize eyelid movement to avoid uploading an unchanged texture. */
  function update(expression,blink=0) {
    const laughPose=expression==='happy',cheerful=laughPose||expression==='wink';
    const flush=laughPose?.48:cheerful?.4:.29;
    const closed=expression==='sleepy'||laughPose;
    const shut=closed?0:Math.round(blink*12)/12,key=expression+shut;
    if(key===last) return;
    last=key;
    const base=c.createLinearGradient(0,300,0,540);
    base.addColorStop(0,'#f1b6af'); base.addColorStop(.45,'#ffe8df'); base.addColorStop(.66,'#fff5ee'); base.addColorStop(1,'#ffe8e5');
    c.fillStyle=base; c.fillRect(-161,249,322,302);
    for (const sign of [-1,1]) {
      c.save(); c.scale(sign,1);
      blush(c,laughPose?79:83,cheerful?484:492,flush);
      if(cheerful) line(c,'M 72 481 l -3 6 M 79 481 l -3 6 M 86 481 l -3 6','#e986916b',1.45);
      eye(c,expression,closed||(expression==='wink'&&sign===1),shut);
      c.restore();
    }
    mouth(c,expression);
    map.needsUpdate=true;
  }
  update('neutral');
  return {material,update};
}
/** Draw the whale with the same curved belly and split fluke across accessories. */
function emblem(c,flat=false) {
  const blue=flat?'#ffffff':'#515d9d';
  fill(c,'M -60 8 C -61 -21 -33 -30 -12 -20 C 9 -10 17 20 42 15 C 34 10 31 1 34 -5 Q 46 -4 49 6 Q 57 0 67 4 Q 67 18 47 18 C 36 39 0 36 -29 34 Q -61 30 -60 8 Z',blue);
  if(!flat) {
    fill(c,'M -58 4 Q -49 8 -34 5 C -22 25 -11 29 6 33 Q -56 37 -58 4','#fffafa');
    dot(c,-40,1,3,3,'#323578'); dot(c,-45,17,2.8,2.8,'#454882');
    fill(c,'M -1 -26 C -6 -37 -23 -40 -15 -48 C -6 -56 5 -40 -1 -26 M 3 -25 C 8 -38 22 -39 22 -32 C 22 -26 11 -29 3 -25',blue);
  }
}
/** Warp-free embroidery by projecting the front UV into the garment's x–y plane. */
export function sweaterPrint() {
  const {ctx:c,map}=canvasMap('Whale embroidery',1024,1024,260,260);
  c.fillStyle='#fff4ef'; c.fillRect(0,0,260,260); c.translate(136,140); c.scale(.96,.93); emblem(c);
  const material=new T.MeshStandardMaterial({map,name:'Pullover',roughness:1,vertexColors:true});
  return {material,uv:([x,y,z])=>z>0?[limit(.5+x/260),limit(1-(y-496)/260)]:[0,0]};
}
/** A woven tartan tile wraps continuously around the folded skirt. */
export function tartan() {
  const {ctx:c,map}=canvasMap('Night tartan',512,512,100,100);
  c.fillStyle='#303261'; c.fillRect(0,0,100,100);
  for (let k=0;k<2;k++) {
    for(const [x,w,paint] of [[4,22,'#171a435f'],[30,6,'#16163966'],[43,24,'#7584c433'],[70,2,'#ced4ff6b'],[74,1,'#b1b5dc80'],[82,8,'#53599180']]) {
      c.fillStyle=paint; c.fillRect(x,0,w,100);
    }
    c.transform(0,1,1,0,0,0);
  }
  // An alternating twill with subtle weft variation stays visible at close range.
  const weave=c.getImageData(0,0,512,512),data=weave.data;
  for(let y=0;y<512;y++) for(let x=0;x<512;x++) {
    const i=(y*512+x)*4,thread=((x+y)%8<4?1:-1)*2.1;
    const grain=thread+1.8*Math.sin(x*Math.PI*.5)+1.35*Math.cos(y*Math.PI*.25);
    for(let k=0;k<3;k++)data[i+k]=data[i+k]*1.09+grain;
  }
  c.putImageData(weave,0,0);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshPhysicalMaterial({map,vertexColors:true,name:'Pleated plaid',roughness:1,
    sheen:.19,sheenColor:'#7977b8',sheenRoughness:1});
}
/** Small white shoe badge material, transparent only outside the embroidered mark. */
export function shoeMark() {
  const {ctx:c,map}=canvasMap('Shoe mark',256,128,150,75);
  c.translate(72,34); emblem(c,true);
  return new T.MeshStandardMaterial({map,alphaTest:.4,name:'Shoe mark',roughness:.85});
}

/** Wrap the belly gradient and pale markings into one seamless tail print. */
export function tailPrint() {
  const {ctx:c,map}=canvasMap('Blue whale spots',1024,1536,1,1);
  const base=c.createLinearGradient(0,0,0,1);
  base.addColorStop(0,'#354486');base.addColorStop(.51,'#516db4');base.addColorStop(1,'#6586d3');
  c.fillStyle=base;c.fillRect(0,0,1,1);
  fill(c,'M .57 0 C .556 .34 .527 .66 .578 1 L .922 1 C .973 .66 .944 .34 .93 0 Z','#dfe8ff');
  const spots=[[.398,.146,3.4],[.46,.092,4.8],[.505,.181,2.5],[.529,.055,3.2],[.569,.131,2.1]];
  for(const [v,u,r] of spots) {
    const radius=r/((52-51*v)*Math.PI*2);
    for(const x of [u,.5-u]) {
      dot(c,x,v,radius,r/467,'#96b8f4');
      if(x<radius)dot(c,x+1,v,radius,r/467,'#96b8f4');
    }
  }
  map.wrapS=T.RepeatWrapping;
  return new T.MeshStandardMaterial({name:'Tail markings',map,roughness:.97});
}
