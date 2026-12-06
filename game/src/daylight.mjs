// A service day starts at 08:00 and lasts the original grant interval.
export const SERVICE_BUCKET=20;
export const CITY_DAY=7*SERVICE_BUCKET;
export const serviceDay=time=>Math.floor((time+1e-8)/CITY_DAY);
export const cityMinutes=simDuration=>simDuration*1440/CITY_DAY;
export const cityHour=time=>((8+cityMinutes(time)/60)%24+24)%24;
export function clockLabel(time){
  const minute=Math.floor(cityHour(time)*60+1e-6)%1440;
  return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
}
