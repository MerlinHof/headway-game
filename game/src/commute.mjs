import {cityHour} from './daylight.mjs';

// A broad working-day baseline, two staggered travel peaks, and quieter
// overnight travel. Endpoints match so midnight is not a demand boundary.
const departures=[
  [0,.62],[3,.56],[5,.73],[6.5,1.02],[8,1.33],[9.5,1.18],[11,1.04],
  [14,1.07],[16,1.19],[17.5,1.36],[19.25,1.17],[20.75,.96],[22,.81],[24,.62]
];
const smooth=t=>t*t*(3-2*t);
// Smoothstep integrates to 1/2, just like linear interpolation. Normalize
// exactly over a city day so the time profile redistributes trips.
const mean=departures.slice(1).reduce((sum,[hour,rate],i)=>{
  const [before,previous]=departures[i];
  return sum+(hour-before)*(rate+previous)/2;
},0)/24;

export function ridershipAtHour(hour){
  const phase=((hour%24)+24)%24;
  let i=1;
  while(i<departures.length-1 && phase>departures[i][0])i++;
  const [start,base]=departures[i-1],[end,rate]=departures[i];
  return (base+(rate-base)*smooth((phase-start)/(end-start)))/mean;
}

export function ridershipAt(time){
  // Let the first trains get moving before applying the full rush pattern.
  const emphasis=.36+.64*smooth(Math.max(0,Math.min(1,time/65)));
  return 1+(ridershipAtHour(cityHour(time))-1)*emphasis;
}
