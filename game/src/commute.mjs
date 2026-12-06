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

export function ridershipAt(time,dayLength){
  // Let the first trains get moving before applying the full rush pattern.
  const emphasis=.36+.64*smooth(Math.max(0,Math.min(1,time/65)));
  return 1+(ridershipAtHour(cityHour(time,dayLength))-1)*emphasis;
}

// Stylized trip generation, not a forecast for any real city. Larger cities
// generate more journeys, but service areas overlap as stops are added. Sublinear growth keeps each
// additional stop from adding a full new neighborhood of demand.
export const DEMAND_TUNING=1.24;
export function networkDemand(stops){
  const population=Math.max(3,stops)/3;
  return population**.68;
}

function employment(p,spread){
  const radius=Math.hypot(p.x/1.17,p.y/(.83*spread));
  return Math.exp(-radius/270);
}
export function stationMarket(p,time,spread,dayLength){
  const center=employment(p,spread);
  const h=cityHour(time,dayLength);
  const wave=(peak,width)=>Math.exp(-((h-peak)**2)/(2*width**2));
  const commute=wave(8,1.8)-wave(17.6,2.1);
  // Downtown generates all-day trips; morning departures skew residential,
  // then reverse for the evening commute. Activity is fixed per neighborhood.
  const young=p.born===0?1:.22+.78*smooth(Math.max(0,Math.min(1,(time-p.born)/45)));
  return {origin:p.activity*(.85+.30*center-.36*commute*(center-.32))*young,
    attraction:(.88+.48*center+.72*commute*(center-.32))*(.55+.45*young)};
}

export function tripDestination(origin,stations,markets){
  return stations.flatMap((p,i)=>{
    if(p.shape===origin.shape)return [];
    const radius=Math.hypot(p.x-origin.x,p.y-origin.y);
    // Local trips are more common, but every distinct destination shape
    // remains possible. Aggregate by sampling a station and using its shape.
    const distanceWeight=.075+.925*Math.exp(-radius/250);
    return [[p.shape,markets[i].attraction*distanceWeight]];
  });
}
