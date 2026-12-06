// The geographic art closes water polygons well beyond the playable area.
// Keep their artificial closures outside the canvas, including while resizing.
const regular={left:-1320,right:1320,top:-900,bottom:900};
const charts=new Map([
  [5,{...regular,bottom:610}],       // Lantern Bay's offshore closure at y=650
  [8,{...regular,top:-760,bottom:760}], // Siltgate's north/south caps at ±850
  [9,{...regular,bottom:850}]       // Rainport's offshore closure at y=900
]);
export function chartBounds(city){
  return charts.get(city?.id)??regular;
}
export function cameraZoomMin(width,height,bounds){
  return Math.max(.18,width/(bounds.right-bounds.left),height/(bounds.bottom-bounds.top));
}
export function withinChart(p,city,padding=0){
  const b=chartBounds(city);
  return p.x>=b.left+padding&&p.x<=b.right-padding&&p.y>=b.top+padding&&p.y<=b.bottom-padding;
}
export function constrainCamera(cam,width,height,anchor,bounds){
  const z=Math.max(cameraZoomMin(width,height,bounds),cam.z);
  const xMin=bounds.left+width*anchor[0]/z,xMax=bounds.right-width*(1-anchor[0])/z;
  const yMin=bounds.top+height*anchor[1]/z,yMax=bounds.bottom-height*(1-anchor[1])/z;
  return {x:Math.max(xMin,Math.min(xMax,cam.x)),y:Math.max(yMin,Math.min(yMax,cam.y)),z};
}
