// A service day starts at 08:00 and lasts 154 simulation seconds in new cities.
export const SERVICE_BUCKET=22;
export const CITY_DAY=7*SERVICE_BUCKET;
export const serviceDay=(time,dayLength=CITY_DAY)=>Math.floor((time+1e-8)/dayLength);
export const cityMinutes=(simDuration,dayLength=CITY_DAY)=>simDuration*1440/dayLength;
export const cityHour=(time,dayLength=CITY_DAY)=>((8+cityMinutes(time,dayLength)/60)%24+24)%24;
export function clockLabel(time,dayLength=CITY_DAY){
  const minute=Math.floor(cityHour(time,dayLength)*60+1e-6)%1440;
  return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
}
