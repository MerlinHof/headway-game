const TAU=Math.PI*2;
const polygon=(sides,rotation=-Math.PI/2)=>Array.from({length:sides},(_,i)=>{
  const a=rotation+i*TAU/sides;return [Math.cos(a),Math.sin(a)];
});
// The inner arc shares the two outer tips. A broad crescent remains
// legible at rider size.
const crescent=[
  ...Array.from({length:25},(_,i)=>{const a=-Math.PI*.31-i*Math.PI*1.38/24;return [Math.cos(a),Math.sin(a)];}),
  ...Array.from({length:23},(_,i)=>{const t=(i+1)/24;return [.562-.64*Math.sin(Math.PI*t),.827*(1-2*t)];})
];
// Soft shoulders and a shallow cleft stay recognizable at rider size.
const heart=Array.from({length:48},(_,i)=>{
  const t=i*TAU/48;
  return [.91*Math.sin(t)**3,
    -(12*Math.cos(t)-4.5*Math.cos(2*t)-1.8*Math.cos(3*t)-.7*Math.cos(4*t)+3.6)/17.5];
});
export const outline=[
  polygon(48),polygon(3),[[-.77,-.77],[.77,-.77],[.77,.77],[-.77,.77]],polygon(4),
  polygon(10).map(([x,y],i)=>i%2?[x*.46,y*.46]:[x,y]),
  [[-.31,-.92],[.31,-.92],[.31,-.31],[.92,-.31],[.92,.31],[.31,.31],[.31,.92],[-.31,.92],[-.31,.31],[-.92,.31],[-.92,-.31],[-.31,-.31]],
  polygon(5),[[-.79,-.67],[-.43,-.76],[0,-.88],[.43,-.76],[.79,-.67],[.72,.16],[.49,.56],[0,1.03],[-.49,.56],[-.72,.16]],crescent,heart
];
export const stationOpticalScale=[1,1.22,1.17,.98,1.12,1,1.05,1.08,1.12,1.10];
// Contact within the glyph at its smallest normal display scale.
export function stationContact(station,point){
  const shape=station.shape??0,scale=(station.hub?18:14.5)*.79*stationOpticalScale[shape];
  const x=(point.x-station.x)/scale,y=(point.y-station.y)/scale;
  if(shape===0)return x*x+y*y<=1;
  let inside=false;
  const vertices=outline[shape];
  for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
    const [a,b]=vertices[i],[c,d]=vertices[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
