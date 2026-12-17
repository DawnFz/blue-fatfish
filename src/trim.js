import { ease, frame, section, TAU, tint } from './atelier.js';

export const navy='#343169', dark='#24204d', milk='#fff4ef', yarn='#ffece7', violet='#484f93';
/** Satin bow with pinched loops and curling cut ends in the local front plane. */
export function bow(m,origin,size,bone,tilt=0,paint=navy,tail=1,slope=0,fall=0) {
  const [x,y,z]=origin, c=Math.cos(tilt),s=Math.sin(tilt);
  const style={bone,paint,edge:Math.min(1.15,size*.06),edgeColor:paint===milk?'#645572':'#211942'};
  const point=([a,b,d,w,h])=>[x+size*(a*c-b*s),y+size*(b*c+a*s),z+(d+slope*(a*c-b*s)+fall*(b*c+a*s))*size,w*size,h*size];
  for(const k of [-1,1]) {
    const half=rows=>rows.map(([a,...p])=>point([k*a,...p]));
    m.strand(half([[.03,0,0,.09,.07],[.44,-.06,.02,.35,.21],[.87,-.13,0,.49,.24],[1,-.14,-.02,.37,.18],[1.06,-.14,-.02,.01,.01]]),style,14,12);
    if (tail) m.strand(half([[.06,.05,-.13,.09,.06],[.24,.47*tail,-.09,.16,.085],[.42,.97*tail,-.02,.21,.08],[.63,1.35*tail,.03,.24,.055],[.64,1.37*tail,.03,.015,.025]]),style,10,10);
  }
  m.ball(point([0,0,.16,0,0]),[size*.22,size*.25,size*.2],{...style,paint:paint===milk?'#f8e9e9':'#494780'},16,10);
}
/** Frosty, nubbled ball of yarn. */
export function puff(m,p,size,bone) {
  m.ball(p,[size,size,size],{bone,paint:'#fffbfc',edge:1.1,edgeColor:'#5c4d71',noise:(a,b)=>1+.045*Math.cos(11*a)*Math.sin(10*b)+.036*Math.sin(16*b)},33,22);
}
/** Tiny three-dimensional whale charm; local +x is the tail. */
export function charm(m,[x,y,z],s,bone,slope=0) {
  const body={bone,paint:violet,edge:1.25*s};
  const place=rows=>rows.map(([a,b,d,w,r])=>[x+a*s,y+b*s,z+(d+slope*a)*s,w*s,r*s]);
  m.strand(place([[-27,1,0,.2,.2],[-23,-2,0,12,8],[-12,-4,0,17,10],[-2,-2,0,15,9],[10,4,0,10,7],[19,5,0,6,5],[24,2,0,1,1]]),body,30,34);
  m.strand(place([[-26,0,4,.1,.1],[-20,3,6,6.5,6],[-12,9,5,7,7],[4,11,4,5.3,6],[17,8,3,3,4],[24,3,0,.2,.2]]),{bone,paint:'#fffafd'},22,28);
  for(const j of [-1,1]) m.strand(place([[20,5,1,2,2],[23+j*3,-2,1,5,4],[24+j*7,-7,1,4,3],[25+j*10,-8+j*2,0,.15,.15]]),body,16,15);
  m.ball([x-17*s,y+1.1*s,z+(12.8-17*slope)*s],[2.6*s,2.8*s,1.8*s],{bone,paint:'#141439'},16,10);
}
/** Twisted pairs laid into fabric along an arbitrary surface. */
export function cable(m,surface,options,turns=3,width=5,thickness=2.2,steps=34) {
  for(const sign of [-1,1]) {
    const path=[];
    for(let i=0;i<=steps;i++) {
      const t=i/steps, a=TAU*turns*t;
      const p=surface(t,width*sign*Math.sin(a),sign*Math.cos(a)*thickness*.68);
      path.push([...p,thickness*(.9+.08*Math.sin(2*a))]);
    }
    m.strand(path,{paint:yarn,...options},6,Math.round(steps*1.35));
  }
}
/** Ribbed cuff over a section of a centerline. */
export function cuff(m,path,bone,ribs=22,depth=1.2) {
  m.strand(path,{paint:(_,u)=>tint('#f1d8d5',milk,.52+.48*Math.cos(u*TAU*ribs)),bone,edge:1.05,edgeColor:'#735771',ridge:a=>depth*Math.cos(ribs*a)},ribs*3,14);
}
/** Surface-following paired stitches across an elliptical sleeve or sock. */
export function knitStrand(m,path,bone,angles,turns,width,thickness,start=.13,end=.81) {
  for(const base of angles) cable(m,(t,dx,dz)=>{
    const f=frame(path,start+(end-start)*t), a=base+dx/f.p[3];
    const tuck=1-ease(Math.min(t,1-t)/.074);
    return section(f,a,dz+.34-tuck*thickness*2.35);
  },{bone,paint:'#ffece5'},turns,width,thickness);
}
