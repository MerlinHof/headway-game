// The city clock is independent of the service calendar, so grants keep their cadence.
export const CITY_DAY=90;
export const cityMinutes=simDuration=>simDuration*1440/CITY_DAY;
export const cityHour=time=>((8+cityMinutes(time)/60)%24+24)%24;
export function clockLabel(time){
  const minute=Math.floor(cityHour(time)*60+1e-7)%1440;
  return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
}
