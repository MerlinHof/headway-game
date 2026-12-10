import {cityHour} from './daylight.mjs';

// A broad working-day baseline, two staggered travel peaks, and quieter
// overnight travel. Endpoints match so midnight is not a demand boundary.
// The weights preserve the previous shape as a reference: ordinary
// hours grow 40%, the two rush peaks rise 80%, and shoulders blend between.
const previous=[
  [0,.49],[3,.39],[5,.57],[6.5,.90],[8,2.38],[9.5,1.21],[11,.95],
  [14,.99],[16,1.11],[17.5,2.49],[19.25,1.18],[20.75,.86],[22,.65],[24,.49]
];
const departures=previous.map(([hour,rate])=>[hour,rate*
  (hour===8||hour===17.5?1.8:hour===6.5||hour===9.5||hour===16||hour===19.25?1.52:1.4)]);
const smooth=t=>t*t*(3-2*t);
// Smoothstep integrates to 1/2, just like linear interpolation.
const dailyMean=profile=>profile.slice(1).reduce((sum,[hour,rate],i)=>{
  const [before,prior]=profile[i];
  return sum+(hour-before)*(rate+prior)/2;
},0)/24;
const mean=dailyMean(departures);

export function ridershipAtHour(hour){
  const phase=((hour%24)+24)%24;
  let i=1;
  while(i<departures.length-1 && phase>departures[i][0])i++;
  const [start,base]=departures[i-1],[end,rate]=departures[i];
  return (base+(rate-base)*smooth((phase-start)/(end-start)))/mean;
}

export function ridershipAt(time,dayLength){
  // Let the first trains get moving before applying the full rush pattern.
  const emphasis=.18+.82*smooth(Math.max(0,Math.min(1,time/65)));
  return 1+(ridershipAtHour(cityHour(time,dayLength))-1)*emphasis;
}

// Stylized trip generation, not a forecast for any real city. Larger cities
// generate more journeys, but service areas overlap as stops are added. Sublinear growth keeps each
// additional stop from adding a full new neighborhood of demand.
export const DEMAND_TUNING=1.44*1.21*mean/dailyMean(previous);
export function networkDemand(stops){
  const population=Math.max(3,stops)/3;
  // A modest size-dependent lift, capped before it can outgrow the fleet.
  // This is total demand; a station's share depends on its local market.
  return population**.68*(1+.34*(1-Math.exp(-Math.max(0,stops-3)/26)));
}

function employment(p,spread){
  const radius=Math.hypot(p.x/1.17,p.y/(.83*spread));
  return Math.exp(-radius/270);
}
// Smooth neighborhood density is calculated only when the city adds a stop.
export function neighborhoodDensity(stations){
  return stations.map(p=>{
    let density=0;
    for(const q of stations){
      if(p===q)continue;
      const d=Math.hypot(p.x-q.x,p.y-q.y);
      if(d<320)density+=(1-d/320)**2;
    }
    return 1-Math.exp(-density*.64);
  });
}
export function stationMarket(p,time,spread,dayLength,density=0){
  const center=employment(p,spread);
  const h=cityHour(time,dayLength);
  const wave=(peak,width)=>Math.exp(-((h-peak)**2)/(2*width**2));
  const commute=wave(8,1.8)-wave(17.6,2.1);
  // Downtown generates all-day trips; morning departures lean residential,
  // then reverse for the evening commute. New stops still ramp up gradually.
  const young=p.born===0?1:.22+.78*smooth(Math.max(0,Math.min(1,(time-p.born)/45)));
  const activity=p.activity??1,local=1+.38*density;
  return {origin:activity*local*(.58+.88*center-.50*commute*(center-.34))*young,
    attraction:(.78+.65*center+.73*commute*(center-.32))*(.55+.45*young)};
}

export function tripDestination(origin,stations,markets){
  return stations.flatMap((p,i)=>{
    if(p.shape===origin.shape)return [];
    const radius=Math.hypot(p.x-origin.x,p.y-origin.y);
    // Each established common stop contributes to its shape's odds. Sparse
    // landmarks draw trips from the whole city, but fewer per station.
    const distanceWeight=p.shape>=3?.15+.24*Math.exp(-radius/360):.17+.83*Math.exp(-radius/250);
    const commonPreference=p.shape===0?1.65:p.shape===1?1.13:1;
    return [[p.shape,markets[i].attraction*distanceWeight*commonPreference]];
  });
}

export function naturalStationShape(roll,pick,stations,site){
  if(stations.length>=6&&(roll>.78||stations.length>=24)){
    const count=Math.min(7,1+Math.floor((stations.length-6)/2));
    const landmarks=Array.from({length:count},(_,i)=>i+3)
      .filter(shape=>!stations.some(p=>p.shape===shape));
    if(landmarks.length)return landmarks[Math.floor(pick()*landmarks.length)];
  }
  const ordinary=stations.length<6?roll:roll>.78?(roll-.78)/.22:roll/.78;
  const weights=[.48,.30,.22];
  if(site){
    // Position is already chosen: diversify the neighborhood without
    // pushing stations farther apart. Pairs are fine; triples get rare.
    const nearest=[Infinity,Infinity,Infinity],second=nearest.slice();
    for(const p of stations){
      if(p.shape>=3)continue;
      const d=Math.hypot(p.x-site.x,p.y-site.y);
      if(d<nearest[p.shape]){
        second[p.shape]=nearest[p.shape];
        nearest[p.shape]=d;
      }else if(d<second[p.shape])second[p.shape]=d;
    }
    for(let shape=0;shape<3;shape++){
      const openness=Math.max(0,Math.min(1,(second[shape]-140)/52));
      weights[shape]*=.012+.988*smooth(openness);
    }
  }
  const draw=ordinary*(weights[0]+weights[1]+weights[2]);
  return draw<weights[0]?0:draw<weights[0]+weights[1]?1:2;
}
