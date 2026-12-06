// Named geographic features, authored independently of the track planner.
const lakeSites=[
  [-268,-148,65,41], [200,-167,52,40], [-360,-315,61,41],
  [244,-150,74,45], [315,-35,53,30], [-305,-170,81,48],
  [220,-189,65,45], [-258,-142,70,44], [248,-125,60,44],
  [-230,-92,58,39]
];
export function lakeOutline(city){
  const [x,y,rx,ry]=lakeSites[city];
  return Array.from({length:36},(_,i)=>{
    const a=2*Math.PI*i/36;
    const r=1+.14*Math.sin(a*3+city*.73)+.08*Math.sin(a*5-.87);
    const u=Math.cos(a)*rx*r,v=Math.sin(a)*ry*r;
    return [x+u*.955-v*.296,y+u*.296+v*.955];
  });
}
export const sunlight=[.64,.77]; // positive x and y is away from the sun
const ridges=[
  [[-280,-240,190,96],[465,280,255,140]], [[350,-190,175,141]],
  [[-470,-455,259,155],[390,292,166,110]], [[410,-140,190,110]],
  [[-420,-278,245,140],[345,340,185,90]], [[380,-255,220,125]],
  [[-360,-218,225,129]], [[350,-190,180,118]],
  [[-420,-255,230,139],[350,356,165,116]], [[400,-143,220,126]]
];
export function reliefContours(city){
  return ridges[city].flatMap(([x,y,rx,ry],k)=>Array.from({length:8},(_,level)=>{
    const scale=1-level*.104;
    return Array.from({length:64},(_,i)=>{
      const a=i/64*Math.PI*2;
      const r=scale*(1+.11*Math.cos(3*a+k+.17*level)+.055*Math.sin(5*a+city));
      const u=rx*r*Math.cos(a),v=ry*r*Math.sin(a);
      return [x+level*3+u*.924-v*.382,y-level*2+u*.382+v*.924];
    });
  }));
}
