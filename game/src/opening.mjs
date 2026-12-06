// The atlas anchors define the starting neighborhoods, not fixed stations.
// Use a separate deterministic stream so choosing a safe opening doesn't
// change any of the ridership/growth draws elsewhere in the simulation.
export function openingLayout(anchors,seed,valid,wander=true){
  let state=(seed^0x9e3779b9)>>>0;
  const rand=()=>{
    state=(state+0x6d2b79f5)>>>0;
    let x=Math.imul(state^(state>>>15),1|state);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
  const safeAnchors=anchors.map(([x,y])=>{
    while(!valid({x,y}))y-=16;
    return {x,y};
  });
  return safeAnchors.reduce((positions,fallback,i)=>{
    const {x,y}=fallback;
    if(wander){
      for(let attempt=0;attempt<24;attempt++){
        const angle=rand()*2*Math.PI,radius=18+46*rand();
        const p={x:Math.round(x+Math.cos(angle)*radius)||0,y:Math.round(y+Math.sin(angle)*radius)||0};
        if(valid(p)&&positions.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=83)&&
          safeAnchors.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=83)){
          positions.push(p);return positions;
        }
      }
    }
    positions.push(fallback);return positions;
  },[]);
}
export function freshCitySeed(){
  return globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0]||1
    : ((Date.now()^Math.floor(Math.random()*4294967296))>>>0)||1;
}
