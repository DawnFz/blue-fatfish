import { mix } from './atelier.js';

/** Warm up across two loop boundaries before recording fixed-step spring states. */
function solve(size,forces,length,motion,action) {
  const count=Math.ceil(length*120),dt=length/count;
  const drivers=Array.from({length:count+1},(_,i)=>motion(action,i/count));
  const state=new Float64Array(size),speed=state.slice(),accel=state.slice();
  const cycle=[];
  for(let lap=0;lap<3;lap++) for(let i=1;i<=count;i++) {
    if(lap===2) cycle.push(state.slice());
    forces(state,speed,accel,drivers[i],drivers[i-1],dt);
    for(let p=0;p<size;p++) {
      speed[p]+=dt*accel[p];state[p]+=dt*speed[p];
    }
  }
  return cycle;
}
/** Return a repeatable response for live playback, pause, scrubbing and glTF baking. */
export function springSampler(size,forces) {
  const cycles=new Map();
  return (action,q,length,motion)=>{
    if(!cycles.has(action)) cycles.set(action,solve(size,forces,length,motion,action));
    const cycle=cycles.get(action),at=q*cycle.length,i=Math.floor(at);
    const current=cycle[i],next=cycle[(i+1)%cycle.length];
    return p=>mix(current[p],next[p],at-i);
  };
}
