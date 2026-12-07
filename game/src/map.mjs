import {atlasBackdrop,cityLandscape,cityDistricts,regionalTerrain,regionTileBounds,reliefLandforms,sunlight} from './terrain.mjs';
import {atDistance,clamp,colors,dist,edgeKey,edges,mix,pathOf,project,schematic,visualFormation,physicalVehicleAngle,physicalVehicleIndex,vehicleBody,vehicleBodyScale,visualCouplerDistance,maxRailWidth} from './network.mjs';
import {chartBounds,cameraZoomMin,cityCameraFit,constrainCamera,displayWater,detailedWater,WATER_EXTENT} from './camera.mjs';
import {connectedRoutes} from './route-topology.mjs';

const TAU=Math.PI*2;
const vehicleScale=vehicleBodyScale;
const polygon=(sides,rotation=-Math.PI/2)=>Array.from({length:sides},(_,i)=>{
  const a=rotation+i*TAU/sides;return [Math.cos(a),Math.sin(a)];
});
// The inner arc shares the two outer tips. A broad crescent remains
// legible on a passenger glyph and leaves room for route dots.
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
const outline=[
  polygon(48),polygon(3),[[-.77,-.77],[.77,-.77],[.77,.77],[-.77,.77]],polygon(4),
  polygon(10).map(([x,y],i)=>i%2?[x*.46,y*.46]:[x,y]),
  [[-.31,-.92],[.31,-.92],[.31,-.31],[.92,-.31],[.92,.31],[.31,.31],[.31,.92],[-.31,.92],[-.31,.31],[-.92,.31],[-.92,-.31],[-.31,-.31]],
  polygon(5),[[-.79,-.67],[-.43,-.76],[0,-.88],[.43,-.76],[.79,-.67],[.72,.16],[.49,.56],[0,1.03],[-.49,.56],[-.72,.16]],crescent,heart
];
function inkCenter(vertices){
  let area=0,x=0,y=0;
  for(let i=0;i<vertices.length;i++){
    const [ax,ay]=vertices[i],[bx,by]=vertices[(i+1)%vertices.length],cross=ax*by-bx*ay;
    area+=cross;x+=(ax+bx)*cross;y+=(ay+by)*cross;
  }
  return area?[x/(3*area),y/(3*area)]:[0,0];
}
const centers=outline.map(inkCenter);
const markerRow=Array.from({length:5},(_,count)=>
  Array.from({length:count},(_,i)=>[4*(i-(count-1)/2),0]));
const markerSquare=[[-1.95,-1.95],[1.95,-1.95],[-1.95,1.95],[1.95,1.95]];
function dotFits(vertices,x,y,margin){
  // The actual signed shape interior plus clearance from the drawn outline.
  let inside=false;
  for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
    const [ax,ay]=vertices[j],[bx,by]=vertices[i],dx=bx-ax,dy=by-ay;
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1),0,1);
    if((x-ax-dx*t)**2+(y-ay-dy*t)**2<margin**2)return false;
  }
  return inside;
}
const markerFitCache=new Map();
export function stationMarkers(p,shape,radius,scale,count){
  count=Math.min(4,count);
  if(!count)return [];
  const vertices=outline[shape],[cx,cy]=centers[shape];
  const layout=count===4?markerSquare:markerRow[count];
  // Fully grown stations reuse the same normalized marker geometry at
  // every zoom; don't rerun polygon containment on each frame.
  const key=shape+'/'+count+'/'+(radius/scale).toFixed(12);
  let factor=markerFitCache.get(key);
  if(factor===undefined){
    const fit=f=>layout.every(([x,y])=>
      dotFits(vertices,cx+x*scale/radius*f,cy+y*scale/radius*f,(1.38+1.18*f)*scale/radius));
    factor=1;
    if(!fit(factor)){
      let hi=1;
      factor=0;
      for(let i=0;i<6;i++){
        const candidate=(factor+hi)/2;
        if(fit(candidate))factor=candidate;else hi=candidate;
      }
    }
    if(markerFitCache.size>=512)markerFitCache.delete(markerFitCache.keys().next().value);
    markerFitCache.set(key,factor);
  }
  return layout.map(([x,y])=>({x:p.x+cx*radius+x*scale*factor,
    y:p.y+cy*radius+y*scale*factor,radius:1.18*scale*factor}));
}
function glyph(ctx,shape,x,y,r,fill,stroke,width=1){
  ctx.beginPath();
  const vertices=outline[shape];
  if(shape===0)ctx.arc(x,y,r,0,TAU);
  else{
    for(let i=0;i<vertices.length;i++){
      const [px,py]=vertices[i];
      if(i)ctx.lineTo(x+px*r,y+py*r);else ctx.moveTo(x+px*r,y+py*r);
    }
    ctx.closePath();
  }
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
// Soften the quays and join even the decorative shoreline continuously.
export function roundedOutline(path,poly,radius=5){
  const distinct=poly.filter((p,i)=>Math.hypot(p[0]-poly.at(i-1)[0],p[1]-poly.at(i-1)[1])>1e-7);
  poly=distinct;
  const joins=poly.map((p,i)=>{
    const a=poly[(i-1+poly.length)%poly.length],b=poly[(i+1)%poly.length];
    const d=Math.hypot(p[0]-a[0],p[1]-a[1]),e=Math.hypot(p[0]-b[0],p[1]-b[1]);
    const cut=Math.min(d*.34,e*.34,radius);
    return {p,before:p.map((v,j)=>mix(v,a[j],cut/(d||1))),after:p.map((v,j)=>mix(v,b[j],cut/(e||1)))};
  });
  path.moveTo(...joins.at(-1).after);
  for(const {p,before,after} of joins){
    path.lineTo(...before);path.quadraticCurveTo(...p,...after);
  }
  path.closePath();
}
const districtPaint={
  light:{park:'#62844D',housing:'#A78460',downtown:'#99877A',woods:'#597750',building:'#82694E'},
  dark:{park:'#88AC74',housing:'#C0A487',downtown:'#B9A69B',woods:'#91A477',building:'#CDB698'}
};
function districtPaths(city){
  return cityDistricts(city).map(({kind,boundary,trails,buildings,trees})=>{
    const area=new Path2D(),details=new Path2D(),paths=new Path2D();
    roundedOutline(area,boundary);
    for(const line of trails){
      paths.moveTo(...line[0]);
      for(let i=1;i<line.length-1;i++){
        const next=line[i+1];
        paths.quadraticCurveTo(...line[i],...(i===line.length-2?next:line[i].map((v,j)=>(v+next[j])/2)));
      }
    }
    for(const block of buildings){
      details.moveTo(...block[0]);
      for(const p of block.slice(1))details.lineTo(...p);
      details.closePath();
    }
    for(const [x,y,r] of trees){details.moveTo(x+r,y);details.arc(x,y,r,0,TAU);}
    return {kind,area,details,paths};
  });
}
const landscapePaint={
  light:{urban:'#977C6B',forest:'#5F8153',fields:'#9B955A',heath:'#8A835D'},
  dark:{urban:'#B49786',forest:'#789766',fields:'#A7A56B',heath:'#A89972'}
};
function landscapePaths(city){
  return cityLandscape(city).map(({type,ring,strokes,marks})=>{
    const area=new Path2D(),lines=new Path2D(),details=new Path2D();
    roundedOutline(area,ring,31);
    for(const l of strokes){
      lines.moveTo(...l[0]);
      for(let i=1;i<l.length-1;i++){
        const next=l[i+1];
        lines.quadraticCurveTo(...l[i],...(i===l.length-2?next:l[i].map((v,j)=>(v+next[j])/2)));
      }
    }
    for(const m of marks){
      if(type==='urban'){
        details.moveTo(...m[0]);for(const p of m.slice(1))details.lineTo(...p);details.closePath();
      }else{
        const [x,y,r]=m;details.moveTo(x+r,y);details.arc(x,y,r,0,TAU);
      }
    }
    return {type,area,lines,details};
  });
}
const regionalTypes=['settlement','farmland','woodland'];
const regionalPaint={
  light:['#AD927B','#9B9B62','#68864F'],
  dark:['#BDA993','#B1AD79','#89A66D']
};
function regionalPaths(city,x,y){
  const layers=regionalTypes.map(()=>({area:new Path2D(),details:new Path2D()}));
  for(const {type,ring,detail} of regionalTerrain(city,x,y)){
    const {area,details}=layers[regionalTypes.indexOf(type)];
    roundedOutline(area,ring,12);
    for(const shape of detail){
      if(type==='woodland'){
        const [x,y,r]=shape;details.moveTo(x+r,y);details.arc(x,y,r,0,TAU);
      }else{
        details.moveTo(...shape[0]);for(const p of shape.slice(1))details.lineTo(...p);
        if(type==='settlement')details.closePath();
      }
    }
  }
  return layers;
}
const reversalMs=320;
export function vehiclePresentation(train,index,previous=Boolean(train.reversed),fraction=1){
  const reversed=Boolean(train.reversed);
  const oldIndex=previous===reversed?index:train.cars-index;
  const t=clamp(fraction,0,1),ease=t*t*(3-2*t);
  const old=vehicleBody(oldIndex),next=vehicleBody(index);
  const left=(oldIndex===0&&previous?1-ease:0)+(index===0&&reversed?ease:0);
  const right=(oldIndex===0&&!previous?1-ease:0)+(index===0&&!reversed?ease:0);
  return {length:mix(old.length,next.length,ease),height:mix(old.height,next.height,ease),
    corners:left||right?[2+2*left,2+2*right,2+2*right,2+2*left]:2,left,right};
}
const paintedTracks=new WeakMap();
function polyline(ctx,points){ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
}
// Equal width made the square's long perimeter and corners dominate.
// Treat the circle as the reference and tune the silhouettes, not their
// passenger glyphs. The same scale applies to outlines, hubs and route dots.
export const stationOpticalScale=[1,1.22,1.17,.98,1.12,1,1.05,1.08,1.12,1.10];
export const trackStrokeWidth=(scale,focus=false)=>(focus?6.6:5.7)*scale;
// Separate tracks in map units, not screen units. A tiny gap shrinks as
// you zoom out and is never enlarged by the symbol-size compensation.
export const paintedRailWidth=zoom=>maxRailWidth+.7-Math.min(.7,1.6/zoom);
const queueVisible=20;
const queueColumns=5;
export function queuePosition(p,index,r,scale,side=0){
  const slot=clamp(index,0,queueVisible);
  const col=slot%queueColumns, row=Math.floor(slot/queueColumns);
  const along=r+(6+col*8.5)*scale;
  if(side<2){
    const across=([0,-1,1,-2,-3][row])*8.3*scale;
    return {x:p.x+(side===0?along:-along),y:p.y+across};
  }
  const x=p.x+([0,1,-1,2,-2][col])*8.5*scale;
  const y=p.y+(side===2?1:-1)*(r+(6+row*8.3)*scale);
  return {x,y};
}
function rgb(hex){
  return [1,3,5].map(i=>Number.parseInt(hex.slice(i,i+2),16));
}
function blend(a,b,t){
  if(t>=1||!a||!b||!a.startsWith('#')||!b.startsWith('#'))return b;
  const from=rgb(a),to=rgb(b);
  return '#'+from.map((v,i)=>Math.round(mix(v,to[i],t)).toString(16).padStart(2,'0')).join('');
}
function luminance(color){
  const rgbLinear=rgb(color).map(x=>{
    const v=x/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return .2126*rgbLinear[0]+.7152*rgbLinear[1]+.0722*rgbLinear[2];
}
export const lineInk=color=>luminance(color)>.31?'#252525':'#F5F5F2';
export class MapView {
  constructor(canvas,settings){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    this.settings=settings;
    this.w=0;this.h=0;
    this.cam={x:0,y:0,z:1};this.anchor=[.5,.48];this.bounds=chartBounds();
    this.flights=[];this.angles=new Map();this.queueSides=new Map();this.queueSlots=new Map();
    this.resize();
  }
  theme(){
    const style=getComputedStyle(document.documentElement);
    this.fromTheme=this.themeColors;
    this.fromLight=this.light;
    this.light=document.documentElement.dataset.theme==='light';
    this.themeStart=performance.now();
    this.themeColors=Object.fromEntries(['land','ink','muted','water','surface','accent','warn'].map(key=>[key,style.getPropertyValue('--'+key).trim()]));
  }
  resize(){
    const {width,height}=this.canvas.getBoundingClientRect();
    const mobile=width<=820;
    const dpr=this.settings.resolution==='auto'?Math.min(this.dprLimit??(mobile?1.75:2.5),devicePixelRatio||1):Number(this.settings.resolution);
    if(!width||!height)return;
    if(this.w===width&&this.h===height&&this.dpr===dpr)return;
    this.w=width;this.h=height;this.dpr=dpr;this.mapping=null;
    this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);
  }
  world(x,y){
    return {x:(x-this.w*this.anchor[0])/this.cam.z+this.cam.x,y:(y-this.h*this.anchor[1])/this.cam.z+this.cam.y};
  }
  screen(p){
    return {x:(p.x-this.cam.x)*this.cam.z+this.w*this.anchor[0],y:(p.y-this.cam.y)*this.cam.z+this.h*this.anchor[1]};
  }
  constrain(cam=this.cam){
    return constrainCamera(cam,this.w,this.h,this.anchor,this.bounds,this.minZoom);
  }
  pan(dx,dy){
    this.cam=this.constrain({...this.cam,x:this.cam.x-dx/this.cam.z,y:this.cam.y-dy/this.cam.z});
    this.manual=true;this.wasManual=true;
  }
  zoomAt(x,y,factor){
    const pinned=this.world(x,y);
    const min=this.minZoom??cameraZoomMin(this.w,this.h),z=clamp(this.cam.z*factor,min,Math.max(min,4.2));
    this.cam=this.constrain({x:pinned.x-(x-this.w*this.anchor[0])/z,y:pinned.y-(y-this.h*this.anchor[1])/z,z});
    this.manual=true;this.wasManual=true;
  }
  frame(n,dt,drag=false,kind='game',instant=false){
    this.resize();
    const chart=chartBounds(n.city);
    const points=n.s.stations;
    const wide=kind==='home'&&this.w>680;
    const menu=kind==='home'&&!wide?document.querySelector('.home-content'):null;
    const menuBottom=menu?.getBoundingClientRect?.().bottom??0;
    const hud=kind==='game'&&document.getElementById('hud');
    const dock=kind==='game'&&document.getElementById('bottom');
    const top=hud?.getBoundingClientRect?.().height??0,bottom=dock?.getBoundingClientRect?.().height??0;
    const usable=Math.max(this.h*.51,this.h-top-bottom-12);
    const inputs=this.fitInputs;
    if(!inputs||inputs.points!==points||inputs.count!==points.length||inputs.kind!==kind||
       inputs.width!==this.w||inputs.height!==this.h||inputs.top!==top||inputs.bottom!==bottom){
      this.fitInputs={points,count:points.length,kind,width:this.w,height:this.h,top,bottom,
        bounds:cityCameraFit(points,this.w,this.h,top,bottom)};
    }
    const bounds=this.fitInputs.bounds,fit=kind==='game'?bounds:null;
    const {spanX,spanY}=bounds;
    this.bounds=fit?{left:Math.min(chart.left,bounds.x-spanX/2-120),
      right:Math.max(chart.right,bounds.x+spanX/2+120),top:Math.min(chart.top,bounds.y-spanY/2-120),
      bottom:Math.max(chart.bottom,bounds.y+spanY/2+120)}:chart;
    const {x,y}=bounds;
    this.minZoom=fit?(spanX>chart.right-chart.left||spanY>chart.bottom-chart.top?fit.z/1.5:fit.minimum):undefined;
    const demoTop=Math.max(0,Math.min(this.h-1,menuBottom+12));
    const demoHeight=Math.max(1,this.h-demoTop-14);
    this.anchor=fit?.anchor??(wide?[.71,.51]:kind==='home'?[.5,(demoTop+demoHeight/2)/this.h]:[.5,.48]);
    if(kind==='game'&&(this.manual||drag)&&!instant){
      this.cam=this.constrain();
      return;
    }
    const maxW=Math.max(410,bounds.spanX+162);
    const maxH=Math.max(235,bounds.spanY+90);
    const z=fit?.z??clamp(Math.min(this.w*(wide?.52:.94)/maxW,(menu?demoHeight:usable*(kind==='home'?.7:1))/maxH),
      cameraZoomMin(this.w,this.h),kind==='preview'?1.1:1.55);
    const mapping=[n,kind,this.w,this.h,points.length,top,bottom,menuBottom];
    const change=!this.mapping||mapping.some((value,i)=>value!==this.mapping[i]);
    if(change||instant||this.wasManual){
      const extents=points.map(p=>this.screen(p));
      const outside=extents.some(p=>p.x<27||p.x>this.w-27||p.y<top+25||p.y>this.h-bottom-29);
      const layoutChanged=change&&mapping.some((value,i)=>i!==4&&value!==this.mapping?.[i]);
      if(kind!=='game'||instant||outside||layoutChanged||!this.target||this.wasManual)
        this.target=this.constrain({x:fit?.x??x+(menu?0:16),y:fit?.y??y+(menu?0:6),z});
      if(menu&&layoutChanged)instant=true;
      this.mapping=mapping;this.wasManual=false;
    }
    const factor=instant||this.settings.motion?1:1-Math.exp(-dt*1.65);
    this.cam=this.constrain({
      x:mix(this.cam.x,this.target.x,factor),y:mix(this.cam.y,this.target.y,factor),
      z:mix(this.cam.z,this.target.z,factor)
    });
  }
  stationsAlong(n,a,b,tolerance,previous=null){
    const radius=tolerance/this.cam.z,length=dist(a,b);
    const found=n.s.stations.filter(p=>p.id!==previous).map(p=>({p,...project(p,a,b)}))
      .filter(({gap})=>gap<radius).sort((a,b)=>a.t-b.t||a.gap-b.gap||a.p.id-b.p.id);
    const hits=[];
    for(const entry of found){
      const last=hits.at(-1);
      if(last&&(entry.t-last.t)*length<radius*.68){
        if(entry.gap+radius*.12<last.gap)hits[hits.length-1]=entry;
      }else hits.push(entry);
    }
    return hits.map(hit=>hit.p);
  }
  endpointGeometry(n,routes=n.s.routes,lines=n.geo.lines){
    const result=[];
    const width=vehicleScale(this.cam.z);
    for(const route of routes){
      if(route.loop)continue;
      const ends=[[route.ids[0],route.ids[1]],[route.ids.at(-1),route.ids.at(-2)]];
      for(const [stop,neighbor] of ends){
        const path=lines.get(route.id)?.get(edgeKey(stop,neighbor));
        if(!path)continue;
        const p=atDistance(path,0);
        result.push({stop,line:route.id,x:p.x-Math.cos(p.angle)*22*width,y:p.y-Math.sin(p.angle)*22*width,angle:p.angle});
      }
    }
    return result;
  }
  endpointHit(n,p,tolerance){
    return this.endpointGeometry(n).map(end=>({...end,gap:dist(end,p)*this.cam.z}))
      .filter(end=>end.gap<tolerance).sort((a,b)=>a.gap-b.gap)[0];
  }
  trackHit(n,p,tolerance=15,line=null,except=null){
    let best=null,small=tolerance/this.cam.z;
    for(const route of n.s.routes)for(const [a,b] of edges(route)){
      if(line!=null&&route.id!==line||route.id===except)continue;
      const path=n.geo.lines.get(route.id)?.get(edgeKey(a,b));
      if(!path?.length)continue;
      for(let i=1;i<path.points.length;i++){
        const hit=project(p,path.points[i-1],path.points[i]);
        if(hit.gap>=small)continue;
        small=hit.gap;
        const fraction=mix(path.lengths[i-1],path.lengths[i],hit.t)/path.length;
        best={line:route.id,from:a,to:b,fraction,gap:small*this.cam.z,point:atDistance(path,fraction*path.length)};
      }
    }
    return best;
  }
  stationHit(n,p,tolerance=23){
    let best=null,bound=Math.max(12,tolerance/this.cam.z);
    for(const station of n.s.stations){
      const d=dist(station,p);
      if(d<bound){best=station;bound=d;}
    }
    return best;
  }
  vehicleHit(n,p,tolerance=18,eligible=null,bounded=false){
    let best=null,bound=bounded?tolerance/this.cam.z:Math.max(9,tolerance/this.cam.z);
    for(const train of n.s.trains){
      if(eligible&&!eligible(train))continue;
      const path=n.trainPath(train);
      if(!path)continue;
      const poses=visualFormation(train,path,train.distance,n.reversesNext(train),n.pathAfter(train),this.cam.z);
      for(let i=0;i<poses.length;i++){
        const d=dist(poses[i],p);
        if(d<bound){best={train,coach:n.coachAt(train,i),lead:i===0,gap:d*this.cam.z};bound=d;}
      }
    }
    return best;
  }
  trainHit(n,p,tolerance,eligible,bounded){return this.vehicleHit(n,p,tolerance,eligible,bounded)?.train;}
  arrowPosition(n,t){
    const path=n.trainPath(t);
    if(!path)return null;
    const [p]=visualFormation(t,path,t.distance,n.reversesNext(t),n.pathAfter(t),this.cam.z);
    return {...p,y:p.y-27/this.cam.z};
  }
  directionHit(n,p,selected,tolerance){
    return n.s.trains.find(t=>{
      if(!n.s.paused&&t.id!==selected)return false;
      const at=this.arrowPosition(n,t);
      return at&&dist(p,at)*this.cam.z<tolerance;
    });
  }
  stationRadius(_n,p,scale){
    return (p.hub?18:14.5)*scale;
  }
  queueSide(n,p){
    if(this.queueGeo!==n.geo){this.queueGeo=n.geo;this.queueSides.clear();}
    if(this.queueSides.has(p.id))return this.queueSides.get(p.id);
    if(this.queueTrackGeo!==n.geo){
      this.queueTrackGeo=n.geo;this.queueTrackPaths=[];
      for(const line of n.geo.lines.values())for(const [key,path] of line){
        const [a,b]=key.split(':').map(Number);
        if(a<=b)this.queueTrackPaths.push(path);
      }
    }
    let best=0,cost=Infinity;
    const size=vehicleScale(this.cam.z),radius=this.stationRadius(n,p,size);
    for(let i=0;i<4;i++){
      const anchors=[0,2,4,10].map(slot=>queuePosition(p,slot,radius,size,i));
      let score=anchors.reduce((total,anchor)=>{
        const screen=this.screen(anchor);
        return total+(screen.x<24||screen.x>this.w-24||screen.y<69||screen.y>this.h-69?10:0);
      },0);
      const clearance=7*size;
      for(const path of this.queueTrackPaths)for(const anchor of anchors){
        const bounds=path.bounds;
        if(bounds&&(anchor.x<bounds[0]-clearance||anchor.x>bounds[1]+clearance||
          anchor.y<bounds[2]-clearance||anchor.y>bounds[3]+clearance))continue;
        for(let j=1;j<path.points.length;j++){
          if(project(anchor,path.points[j-1],path.points[j]).gap>=clearance)continue;
          score++;break;
        }
      }
      score+=anchors.reduce((total,anchor)=>total+(n.s.stations.some(q=>q!==p&&dist(anchor,q)<19*size)?4:0),0);
      if(score<cost){best=i;cost=score;}
    }
    this.queueSides.set(p.id,best);
    return best;
  }
  event(n,event){
    if(this.settings.motion)return;
    const p=n.s.stations[event.station];
    if(p&&event.type==='leave'){
      this.flights.push({event,p,start:performance.now()});
    }
  }
  stroke(path,color,width){
    const ctx=this.ctx;
    let shape=paintedTracks.get(path);
    if(!shape){shape=new Path2D();polyline(shape,path.points);paintedTracks.set(path,shape);}
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(shape);
  }
  ghostVehicle(p,color,size,opacity){
    const ctx=this.ctx,{length,height}=vehicleBody(0);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.scale(size,size);
    ctx.globalAlpha=opacity;ctx.fillStyle=color;
    ctx.beginPath();ctx.roundRect(-length/2,-height/2,length,height,[2,4,4,2]);ctx.fill();ctx.restore();
  }
  ghostFormation(n,hit,cars,color,size,opacity){
    const poses=n.previewTrain(hit,cars,this.cam.z);
    for(const p of poses)this.ghostVehicle(p,color,size,opacity);
    return poses[0];
  }
  direction(p,color,land,size){
    const ctx=this.ctx;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.scale(size,size);
    ctx.beginPath();ctx.arc(0,0,9.5,0,TAU);ctx.fillStyle=land;ctx.fill();
    ctx.strokeStyle=color;ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.moveTo(1,-4);ctx.lineTo(5,0);ctx.lineTo(1,4);ctx.stroke();
    ctx.restore();
  }
  trainPresentation(train,now){
    const transitions=this.trainTransitions??=new WeakMap();
    const reversed=Boolean(train.reversed);
    let change=transitions.get(train);
    if(!change||change.reversed!==reversed){
      change={reversed,previous:change?.reversed??reversed,start:now};
      transitions.set(train,change);
    }
    const progress=this.settings.motion||change.previous===reversed?1:clamp((now-change.start)/reversalMs,0,1);
    if(progress<1)this.trainAnimationUntil=Math.max(this.trainAnimationUntil??0,change.start+reversalMs);
    return Array.from({length:train.cars+1},(_,i)=>vehiclePresentation(train,i,change.previous,progress));
  }
  trainShadows(t,poses,size,presentation){
    const ctx=this.ctx;
    ctx.save();
    // Light comes from the top left. The shadow offset stays in map space
    // instead of rotating with the locomotive as it goes around a bend.
    for(const [distance,padding,alpha] of [[6.2,.15,.25],[2.5,0,.19]]){
      const [dx,dy]=sunlight.map(v=>v*distance);
      ctx.fillStyle='rgba(15,24,27,'+alpha+')';
      ctx.beginPath();
      for(const [i,p] of poses.entries()){
        const {length,height,corners}=presentation?.[i]??vehiclePresentation(t,i);
        ctx.save();ctx.translate(p.x+dx*size,p.y+dy*size);ctx.rotate(physicalVehicleAngle(t,p.angle));ctx.scale(size,size);
        ctx.roundRect(-length/2-padding,-height/2-padding,length+2*padding,height+2*padding,corners);
        ctx.restore();
      }
      ctx.fill();
    }
    ctx.restore();
  }
  terrainTexture(){
    if(this.landTexture)return this.landTexture;
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const ctx=tile.getContext('2d'), pixels=ctx.createImageData(128,128);
    let r=3019;
    for(let i=0;i<pixels.data.length;i+=4){
      r=(Math.imul(r,1664525)+1013904223)>>>0;
      const tone=r>>>31?255:24;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=tone;
      pixels.data[i+3]=(r>>>25)&15;
    }
    ctx.putImageData(pixels,0,0);
    this.landTexture=this.ctx.createPattern(tile,'repeat');
    return this.landTexture;
  }
  formation(n,t,poses,palette,land,z,dt,onboard,presentation){
    const ctx=this.ctx,bodyScale=vehicleScale(z);
    const stroke=palette[t.line],foreground=lineInk(stroke);
    for(let i=t.cars;i>=0;i--){
      const p=poses[i];
      const physical=physicalVehicleIndex(t,i),{length,height,corners,left,right}=presentation?.[i]??vehiclePresentation(t,i);
      const coach=n.coachAt(t,i),angle=physicalVehicleAngle(t,p.angle);
      const c=Math.cos(angle),s=Math.sin(angle),{x,y}=p;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(bodyScale,bodyScale);
      ctx.globalAlpha=(t.pending||t.carMove?.coach===coach) ? .66 : 1;
      const lx=c*sunlight[0]+s*sunlight[1],ly=-s*sunlight[0]+c*sunlight[1];
      const shading=ctx.createLinearGradient(-13*lx,-13*ly,13*lx,13*ly);
      shading.addColorStop(0,blend(stroke,'#F9F4E7',.18));
      shading.addColorStop(.47,stroke);
      shading.addColorStop(1,blend(stroke,'#172227',.18));
      ctx.fillStyle=this.settings.access?stroke:shading;ctx.strokeStyle=land;ctx.lineWidth=1.25;
      ctx.beginPath();ctx.roundRect(-length/2,-height/2,length,height,corners);ctx.fill();ctx.stroke();
      const opacity=ctx.globalAlpha;
      ctx.fillStyle=foreground;
      for(const [side,strength] of [[-1,left],[1,right]])if(strength>0){
        const mark=length/2-3.575;
        ctx.globalAlpha=opacity*strength;
        ctx.fillRect(side*mark-.725,-3.8*strength,1.45,7.6*strength);
      }
      ctx.restore();
      const from=physical===0?0:n.city.seats+(physical-1)*n.city.carSeats;
      const limit=physical===0?n.city.seats:n.city.carSeats,cols=Math.ceil(limit/2);
      for(const rider of t.people){
        const j=rider.seat-from;
        if(j<0||j>=limit)continue;
        const ox=(-1.7+(j%cols-(cols-1)/2)*5.25)*bodyScale,oy=(j<cols?-2.65:2.65)*bodyScale;
        onboard.push({id:rider.id,shape:z<.39?0:rider.shape,x:x+ox*c-oy*s,y:y+ox*s+oy*c,
          radius:2.15*bodyScale,color:foreground});
      }
    }
  }
  draw(n,alpha,options={}){
    const ctx=this.ctx,now=performance.now();
    const tint=this.settings.motion?1:clamp((now-this.themeStart)/200,0,1);
    const style=Object.fromEntries(Object.entries(this.themeColors).map(([k,v])=>[k,blend(this.fromTheme?.[k],v,tint)]));
    const {land,ink,muted,water,warn}=style;
    const {w,h,dpr}=this,z=this.cam.z;
    if(!w||!h)return;
    const light=document.documentElement.dataset.theme==='light';
    const cache=this.routePaint;
    let palettes;
    if(tint>=1&&cache?.city===n.city&&cache.light===light&&cache.access===this.settings.access&&cache.water===water){
      palettes=cache;
    }else{
      const oldPalette=colors(n.city,this.fromLight??light,this.settings.access);
      const palette=colors(n.city,light,this.settings.access).map((color,i)=>blend(oldPalette[i],color,tint));
      const waterLight=luminance(water);
      const wetPalette=palette.map(color=>{
        const a=luminance(color),b=waterLight;
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)<1.9?blend(color,b>.35?'#252525':'#F5F5F2',.21):color;
      });
      palettes={city:n.city,light,access:this.settings.access,water,palette,wetPalette};
      if(tint>=1)this.routePaint=palettes;
    }
    const {palette,wetPalette}=palettes;
    const size=vehicleScale(z), renderDt=clamp((now-(this.lastDraw??now))/1000,0,.1);
    this.lastDraw=now;
    if(this.lastNetwork!==n){this.lastNetwork=n;this.angles.clear();this.queueSlots.clear();this.retiredPaint?.clear();}
    if(this.angles.size>n.s.trains.length*4+10){
      const ids=new Set(n.s.trains.flatMap(t=>[t.id,...t.coaches]));
      for(const id of this.angles.keys())if(!ids.has(id))this.angles.delete(id);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(this.settings.access){ctx.fillStyle=land;}
    else{
      const paperKey=[w,h,dpr,land,light].join('/');
      if(this.paperKey!==paperKey){
        const paper=ctx.createLinearGradient(0,0,w,h);
        paper.addColorStop(0,blend(land,'#EEE2C5',light?.27:.055));
        paper.addColorStop(.56,land);
        paper.addColorStop(1,blend(land,'#63757B',light?.13:.10));
        this.paperKey=paperKey;this.paper=paper;
      }
      ctx.fillStyle=this.paper;
    }
    ctx.fillRect(0,0,w,h);
    if(!this.settings.access){
      const texture=this.terrainTexture();
      if(texture){
        ctx.save();ctx.translate((-this.cam.x*z)%128,(-this.cam.y*z)%128);
        ctx.fillStyle=texture;ctx.fillRect(-128,-128,w+256,h+256);ctx.restore();
      }
    }
    ctx.save();ctx.translate(w*this.anchor[0],h*this.anchor[1]);ctx.scale(z,z);ctx.translate(-this.cam.x,-this.cam.y);
    ctx.lineJoin='round';ctx.lineCap='round';
    if(this.terrainCity!==n.city.id||this.waterCity!==n.city.water){
      this.terrainCity=n.city.id;
      this.districts=districtPaths(n.city.id);
      this.landscape=landscapePaths(n.city.id);
      // Paint macro footprints as a single land use wherever a more
      // specific local park or neighborhood doesn't already occupy it.
      this.landscapeMask=new Path2D();
      this.landscapeMask.rect(-2*WATER_EXTENT,-2*WATER_EXTENT,4*WATER_EXTENT,4*WATER_EXTENT);
      for(const district of this.districts)this.landscapeMask.addPath(district.area);
      this.regionCache=new Map();this.regionFrame=null;
      this.waterCity=n.city.water;
      this.waterPath=new Path2D();
      this.landPath=new Path2D();
      this.landPath.rect(-2*WATER_EXTENT,-2*WATER_EXTENT,4*WATER_EXTENT,4*WATER_EXTENT);
      for(const poly of displayWater(n.city)){
        this.waterPath.moveTo(...poly[0]);
        for(const p of poly.slice(1))this.waterPath.lineTo(...p);
        this.waterPath.closePath();
      }
      this.landPath.addPath(this.waterPath);
      this.waterArtwork=new Path2D();
      for(const poly of detailedWater(n.city))roundedOutline(this.waterArtwork,poly,46);
      this.reliefPaths=reliefLandforms(n.city.id).map(({center,reach,rings})=>({center,reach,
        paths:rings.map(poly=>{const path=new Path2D();roundedOutline(path,poly);return path;})
      }));
      this.artworkLand=new Path2D();
      this.artworkLand.rect(-2*WATER_EXTENT,-2*WATER_EXTENT,4*WATER_EXTENT,4*WATER_EXTENT);
      this.artworkLand.addPath(this.waterArtwork);
    }
    if(!this.settings.access){
      // Softly tinted contour bands suggest uplands without obscuring tracks.
      ctx.save();ctx.clip(this.artworkLand,'evenodd');
      // Broad, soft belts break up the parcel pattern at atlas zoom. Keep
      // their fill beneath all map features and fade it fully at the edges.
      const currentLandscape=landscapePaint[light?'light':'dark'];
      const previousLandscape=landscapePaint[(this.fromLight??light)?'light':'dark'];
      const leftEdge=this.cam.x-w*this.anchor[0]/z,topEdge=this.cam.y-h*this.anchor[1]/z;
      for(const [x,y,rx,ry,angle,type] of atlasBackdrop(n.city.id)){
        if(x+rx<leftEdge||x-rx>leftEdge+w/z||y+rx<topEdge||y-rx>topEdge+h/z)continue;
        const color=blend(previousLandscape[type],currentLandscape[type],tint);
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
        const wash=ctx.createRadialGradient(0,0,0,0,0,1);
        wash.addColorStop(0,color);wash.addColorStop(.38,color);
        wash.addColorStop(1,color+'00');
        ctx.globalAlpha=Math.hypot(x,y)>1500?(type==='forest'?.28:.23):(type==='forest'?.17:.125);ctx.fillStyle=wash;ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      ctx.save();ctx.clip(this.landscapeMask,'evenodd');
      for(const {type,area,lines,details} of this.landscape){
        const color=blend(previousLandscape[type],currentLandscape[type],tint);
        ctx.fillStyle=color;ctx.globalAlpha=type==='urban'?.12:type==='forest'?.20:.155;ctx.fill(area);
        if(z>.11){
          ctx.save();ctx.clip(area);
          ctx.globalAlpha=clamp((z-.11)/.34,0,1)*.31;
          ctx.strokeStyle=land;ctx.lineWidth=type==='urban'?4.4:3.1;ctx.stroke(lines);
          ctx.globalAlpha=clamp((z-.17)/.42,0,1)*.21;
          ctx.fill(details);ctx.restore();
        }
      }
      ctx.restore();
      const left=this.cam.x-w*this.anchor[0]/z,top=this.cam.y-h*this.anchor[1]/z;
      const bounds=regionTileBounds(left,top,left+w/z,top+h/z);
      const hasDetail=z>.25;
      const regionKey=bounds.join(':')+'/'+hasDetail;
      const tileCount=(bounds[2]-bounds[0]+1)*(bounds[3]-bounds[1]+1);
      if(this.regionKey!==regionKey||!this.regionFrame){
        const region=regionalTypes.map(()=>new Path2D());
        const texture=hasDetail?regionalTypes.map(()=>new Path2D()):null;
        if(tileCount<=2500)for(let y=bounds[1];y<=bounds[3];y++)for(let x=bounds[0];x<=bounds[2];x++){
          const key=x+':'+y;
          let tile=this.regionCache.get(key);
          if(!tile){
            tile=regionalPaths(n.city.id,x,y);
            this.regionCache.set(key,tile);
          }
          for(let i=0;i<region.length;i++){
            region[i].addPath(tile[i].area);texture?.[i].addPath(tile[i].details);
          }
        }
        // Recreate evicted tiles deterministically if the player pans back.
        while(this.regionCache.size>2500)this.regionCache.delete(this.regionCache.keys().next().value);
        this.regionFrame={region,texture};this.regionKey=regionKey;
      }
      const regionColors=regionalPaint[light?'light':'dark'];
      const old=regionalPaint[(this.fromLight??light)?'light':'dark'];
      for(let i=0;i<regionColors.length;i++){
        const color=blend(old[i],regionColors[i],tint);
        ctx.globalAlpha=[.105,.075,.105][i]*(.45+.55*clamp((z-.12)/.40,0,1));ctx.fillStyle=color;ctx.fill(this.regionFrame.region[i]);
        if(hasDetail){
          ctx.globalAlpha=clamp((z-.25)/.45,0,1)*.14;ctx.strokeStyle=color;ctx.lineWidth=1.6;
          if(i===1)ctx.stroke(this.regionFrame.texture[i]);else ctx.fill(this.regionFrame.texture[i]);
        }
      }
      const current=districtPaint[light?'light':'dark'];
      const previous=districtPaint[(this.fromLight??light)?'light':'dark'];
      const districtInk=key=>blend(previous[key],current[key],tint);
      const detail=clamp((z-.35)/.48,0,1);
      for(const {kind,area,details,paths} of this.districts){
        const green=kind==='park'||kind==='woods';
        ctx.globalAlpha=({park:.19,woods:.15,downtown:.14,housing:.105})[kind];
        ctx.fillStyle=districtInk(kind);ctx.fill(area);
        if(detail>0){
          ctx.globalAlpha=detail*(green?.19:.14);
          ctx.fillStyle=districtInk(green?'woods':'building');ctx.fill(details);
          ctx.globalAlpha=detail*(green?.34:.24);
          ctx.strokeStyle=land;ctx.lineWidth=green?2.45:3.1;ctx.stroke(paths);
        }
      }
      ctx.globalAlpha=1;
      // Light comes from the same northwest bearing as the train shadows.
      // Shadow falls inside each hill silhouette; the gradient fades before
      // the outer edge, so land-use patches never get a hard cast-shadow rim.
      for(const {center:[x,y],reach,paths} of this.reliefPaths){
        if(x+reach*1.3<left||x-reach*1.3>left+w/z||y+reach*1.3<top||y-reach*1.3>top+h/z)continue;
        const [dx,dy]=sunlight;
        const shade=ctx.createLinearGradient(x-reach*dx,y-reach*dy,x+reach*dx,y+reach*dy);
        shade.addColorStop(0,'rgba(226,224,177,0)');
        shade.addColorStop(.29,light?'rgba(234,221,162,.18)':'rgba(205,219,170,.10)');
        shade.addColorStop(.49,light?'rgba(158,161,110,.06)':'rgba(138,162,127,.06)');
        shade.addColorStop(.73,light?'rgba(75,94,66,.19)':'rgba(6,22,25,.29)');
        shade.addColorStop(1,'rgba(54,75,60,0)');
        ctx.fillStyle=shade;ctx.fill(paths[0]);
        for(let depth=1;depth<paths.length;depth++){
          const path=paths[depth];
          ctx.fillStyle=light?'rgba(130,146,101,.022)':'rgba(125,149,123,.026)';
          ctx.fill(path);
          if(z>.11){
            ctx.strokeStyle=light?'rgba(104,113,84,.086)':'rgba(177,191,159,.12)';
            ctx.lineWidth=(depth%3===0?1.15:.66)*size;
            ctx.stroke(path);
          }
        }
      }
      ctx.restore();
    }
    if(!this.settings.access){
      // Three sand tones feather into the land. Water is painted on top,
      // so beaches never shift the simulation bank or bridge count.
      ctx.save();ctx.clip(this.artworkLand,'evenodd');
      const sandy=[5,9].includes(n.city.id);
      for(const [width,opacity] of [[48,.075],[28,.10],[13,.13]]){
        ctx.strokeStyle=light?'#B99F6D':'#A98D65';
        ctx.globalAlpha=opacity*(sandy?1:.63);
        ctx.lineWidth=width;ctx.stroke(this.waterArtwork);
      }
      ctx.restore();
    }
    const sea=ctx.createLinearGradient(-480*sunlight[0],-480*sunlight[1],630*sunlight[0],630*sunlight[1]);
    sea.addColorStop(0,blend(water,light?'#D8E9DB':'#609383',.28));
    sea.addColorStop(.52,water);
    sea.addColorStop(1,blend(water,'#346582',light?.19:.33));
    ctx.fillStyle=this.settings.access?water:sea;ctx.fill(this.waterArtwork);
    if(!this.settings.access){
      // The bank casts a shallow shadow into the water, not onto land.
      ctx.save();ctx.clip(this.waterArtwork);
      for(const [distance,opacity] of [[4.8,.19],[1.55,.13]]){
        ctx.save();ctx.translate(sunlight[0]*distance*size,sunlight[1]*distance*size);
        ctx.fillStyle='rgba(23,43,51,'+opacity+')';
        ctx.fill(this.artworkLand,'evenodd');ctx.restore();
      }
      ctx.translate(-sunlight[0]*1.45*size,-sunlight[1]*1.45*size);
      ctx.fillStyle=light?'rgba(246,250,242,.23)':'rgba(190,215,222,.14)';
      ctx.fill(this.artworkLand,'evenodd');
      ctx.restore();
    }
    const retiredPaint=this.retiredPaint??=new Map();
    const seen=new Set();
    for(const t of n.s.trains)for(const retired of n.retiredUnderTrain(t)){
      const key=retired.path;
      if(seen.has(key))continue;
      seen.add(key);retiredPaint.set(key,{line:t.line,until:null});
    }
    for(const [path,state] of retiredPaint){
      if(!seen.has(path))state.until??=now+380;
      const opacity=state.until===null?1:this.settings.motion?0:clamp((state.until-now)/380,0,1);
      if(opacity===0){retiredPaint.delete(path);continue;}
      ctx.globalAlpha=.39*opacity;this.stroke(path,palette[state.line],5.7*size);
    }
    ctx.globalAlpha=1;
    const preview=options.preview,lines=preview?.lines??n.geo.lines,routes=preview?.routes??n.s.routes;
    if(this.membershipInput!==routes){
      this.membershipInput=routes;
      this.membership=preview?connectedRoutes(routes):n.geo.memberships??connectedRoutes(routes);
    }
    const viewLeft=this.cam.x-w*this.anchor[0]/z,viewTop=this.cam.y-h*this.anchor[1]/z;
    const viewRight=viewLeft+w/z,viewBottom=viewTop+h/z,railWidth=paintedRailWidth(z);
    const trackVisible=p=>!p.bounds||(p.bounds[1]+12>=viewLeft&&p.bounds[0]-12<=viewRight&&
      p.bounds[3]+12>=viewTop&&p.bounds[2]-12<=viewBottom);
    const drawRoutes=underwater=>{
      ctx.save();
      ctx.clip(underwater?this.waterPath:this.landPath,underwater?'nonzero':'evenodd');
      for(const r of routes){
        const focus=options.focus===r.id||options.track?.line===r.id||preview?.line===r.id;
        for(const [a,b] of edges(r)){
          const key=edgeKey(a,b),path=lines.get(r.id)?.get(key);
          if(!path||!trackVisible(path))continue;
          const old=preview&&n.geo.lines.get(r.id)?.get(key);
          const changed=preview&&(!old||old.points.length!==path.points.length||
            old.points.some((p,i)=>dist(p,path.points[i])>.01));
          ctx.globalAlpha=changed?(preview.invalid?.42:.73):options.focus!=null&&!focus?.68:1;
          const width=railWidth,color=changed&&preview.invalid?warn:palette[r.id];
          if(underwater){
            ctx.lineCap='butt';
            ctx.setLineDash([6*size,4*size]);
            this.stroke(path,changed&&preview.invalid?warn:wetPalette[r.id],width);
            ctx.setLineDash([]);
          }else{
            this.stroke(path,land,width+Math.min(.45,.65/z));
            this.stroke(path,color,width);
          }
          if(this.settings.access&&!underwater){
            ctx.setLineDash([1.5*size,(4+r.id*2)*size]);
            this.stroke(path,land,1.35*size);
            ctx.setLineDash([]);
          }
        }
      }
      ctx.restore();
    };
    drawRoutes(false);drawRoutes(true);
    if(!options.noQueues)for(const e of this.endpointGeometry(n,routes,lines)){
      ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);
      // Each end reads as a rounded T, joined to the track behind its stop.
      ctx.strokeStyle=land;ctx.lineWidth=5.2*size;
      ctx.beginPath();ctx.moveTo(0,-5.4*size);ctx.lineTo(0,5.4*size);ctx.moveTo(0,0);ctx.lineTo(21*size,0);ctx.stroke();
      ctx.strokeStyle=palette[e.line];ctx.lineWidth=3.5*size;
      ctx.stroke();ctx.restore();
    }
    if(options.ghost?.points.length){
      ctx.globalAlpha=options.invalid?.47:.36;
      this.stroke(options.ghost,options.invalid?warn:palette[options.ghostLine]??muted,5.5*size);
      ctx.setLineDash([]);ctx.globalAlpha=1;
    }
    if(options.hoverStation!==null&&options.hoverStation!==undefined){
      const p=n.s.stations[options.hoverStation];
      ctx.strokeStyle=options.invalid||preview?.removing===p.id?warn:palette[options.ghostLine]??ink;ctx.lineWidth=1.5*size;
      ctx.beginPath();ctx.arc(p.x,p.y,22*size,0,TAU);ctx.stroke();
    }
    for(const p of n.s.stations){
      const r=this.stationRadius(n,p,size);
      if(p.crowd>0){
        const pressure=clamp(p.crowd/n.city.limit,0,1);
        ctx.beginPath();ctx.arc(p.x,p.y,r+6*size,0,TAU);ctx.strokeStyle=pressure>.78?warn:muted;ctx.lineWidth=.9*size;ctx.globalAlpha=.30;ctx.stroke();
        ctx.beginPath();ctx.arc(p.x,p.y,r+6*size,-Math.PI/2,-Math.PI/2+TAU*pressure);
        ctx.lineWidth=(2.1+2*pressure)*size;ctx.globalAlpha=.60+.4*pressure;ctx.stroke();ctx.globalAlpha=1;
      }
    }
    for(const p of n.s.stations){
      const r=this.stationRadius(n,p,size);
      const growth=this.settings.motion||p.born===0?1:.7+.3*(1-(1-clamp((n.s.time-p.born)/.36,0,1))**3);
      const adjust=stationOpticalScale[p.shape];
      const shapeRadius=r*growth*adjust;
      if(p.hub)glyph(ctx,p.shape,p.x,p.y,(r+4*size)*growth*adjust,land,ink,1.15*size);
      glyph(ctx,p.shape,p.x,p.y,shapeRadius,land,ink,2.75*size);
      const connected=this.membership.get(p.id)??[];
      for(const [i,dot] of stationMarkers(p,p.shape,shapeRadius,size,connected.length).entries()){
        ctx.fillStyle=palette[connected[i].id];ctx.beginPath();
        ctx.arc(dot.x,dot.y,dot.radius,0,TAU);ctx.fill();
      }
    }
    const flows=n.s.visualFlow.filter(f=>f.start<=n.s.time&&f.end>n.s.time);
    const moving=new Set(flows.map(f=>f.passenger));
    const queued=new Set(),queueEase=this.settings.motion?1:1-Math.exp(-renderDt*22);
    if(!options.noQueues)for(const p of n.s.stations){
      const side=this.queueSide(n,p);
      if(!p.queue.length)continue;
      const r=this.stationRadius(n,p,size);
      for(let j=0;j<Math.min(p.queue.length,queueVisible);j++){
        const rider=p.queue[j],at=queuePosition(p,j,r,size,side),old=this.queueSlots.get(rider.id);
        const previous=old?.station===p.id&&dist(old,at)<27*size?old:at;
        queued.add(rider.id);
        const speed=queueEase;
        const place={x:mix(previous.x,at.x,speed),y:mix(previous.y,at.y,speed)};
        this.queueSlots.set(rider.id,{...place,station:p.id});
        const age=n.s.time-rider.born-(rider.id%17)*.011;
        const growth=this.settings.motion||rider.born===0?1:clamp(age/.19,.05,1);
        ctx.globalAlpha=growth;
        glyph(ctx,rider.shape,place.x,place.y,3.55*size*mix(.65,1,growth),ink);
        ctx.globalAlpha=1;
      }
      if(p.queue.length>queueVisible){
        const at=queuePosition(p,queueVisible,r,size,side);
        ctx.fillStyle=muted;ctx.font=9.5*size+'px system-ui';ctx.textBaseline='middle';
        ctx.textAlign=side===0?'left':side===1?'right':'center';
        ctx.fillText('+'+(p.queue.length-queueVisible),at.x,at.y);
      }
    }
    const onboard=[];
    const stockSize=vehicleScale(z);
    this.trainAnimationUntil=0;
    const liveTrains=n.s.trains.map(t=>{
      const path=n.trainPath(t);
      if(!path)return null;
      const d=mix(t.prev,t.distance,alpha),reverses=n.reversesNext(t),next=n.pathAfter(t);
      return {t,poses:visualFormation(t,path,d,reverses,next,z),presentation:this.trainPresentation(t,now)};
    }).filter(Boolean).sort((a,b)=>a.t.id-b.t.id);
    if(!this.settings.access&&z>.23)for(const {t,poses,presentation} of liveTrains)this.trainShadows(t,poses,stockSize,presentation);
    for(const {t,poses,presentation} of liveTrains){
      this.formation(n,t,poses,palette,land,z,renderDt,onboard,presentation);
      if(t.pending&&!t.pending.storage)this.ghostFormation(n,t.pending,t.cars,palette[t.pending.line],stockSize,.32);
    }
    this.seatPositions=new Map(onboard.map(p=>[p.id,p]));
    for(const seat of onboard)if(!moving.has(seat.id))glyph(ctx,seat.shape,seat.x,seat.y,seat.radius,seat.color);
    if(!options.noQueues)for(const flow of flows){
      const p=n.s.stations[flow.station],seat=this.seatPositions.get(flow.passenger);
      const into=flow.type==='board';
      const prior=this.queueSlots.get(flow.passenger);
      const q=prior?.station===p.id?prior:queuePosition(p,flow.queueIndex,this.stationRadius(n,p,size),size,this.queueSide(n,p));
      const from=into?q:seat??p,to=into?seat??p:flow.type==='deliver'?p:q;
      const f=clamp((n.s.time-flow.start)/(flow.end-flow.start),0,1),ease=f*f*(3-2*f);
      const radius=into?mix(3.55*size,seat?.radius??2.3*size,ease):
        mix(seat?.radius??2.3*size,flow.type==='deliver'?.12:3.55*size,ease);
      if(!this.settings.motion)glyph(ctx,flow.shape,mix(from.x,to.x,ease),mix(from.y,to.y,ease),radius,
        blend(into?ink:seat?.color??ink,into?seat?.color??ink:ink,ease));
      else if(into&&seat)glyph(ctx,seat.shape,seat.x,seat.y,seat.radius,seat.color);
    }
    for(const id of this.queueSlots.keys())if(!queued.has(id)&&!moving.has(id))this.queueSlots.delete(id);
    if(!options.noQueues)for(const t of n.s.trains){
      if(!n.s.paused&&t.id!==options.selectedTrain)continue;
      const arrow=this.arrowPosition(n,t);
      if(arrow)this.direction(arrow,palette[t.line],land,size);
    }
    if(options.resource&&options.dragPoint){
      const p=options.dragPoint, target=options.resourceTarget;
      const desired=target?.line!=null?palette[target.line]:options.trainGhost?palette[options.trainGhost.line]:ink;
      if(this.dragTint!==desired){
        this.dragFrom=this.displayTint??desired;this.dragTint=desired;this.dragTintStart=now;
      }
      const tint=this.displayTint=blend(this.dragFrom,desired,this.settings.motion?1:clamp((now-this.dragTintStart)/115,0,1));
      if(options.resource==='hub'){
        const g=target??p;
        glyph(ctx,0,g.x,g.y,(target?19:10)*size, null,tint,1.35*size);
        glyph(ctx,0,g.x,g.y,(target?15:6)*size,null,tint,1.2*size);
      }else if(options.resource==='car'&&target&&n.canAttach(target)){
        const attached={...target,cars:target.cars+1};
        const path=n.trainPath(target);
        for(const [i,pose] of visualFormation(attached,path,target.distance,n.reversesNext(target),n.pathAfter(target),z,true).entries())
          this.ghostVehicle(pose,tint,stockSize,i===attached.cars?.58:.19);
      }else if(options.track){
        const hit=options.track,carriages=options.trainGhost?.cars??0;
        const fraction=n.placement(hit.line,hit.from,hit.to,hit.fraction,options.trainGhost);
        const pose=this.ghostFormation(n,{...hit,fraction:fraction??hit.fraction},carriages,
          fraction===null?warn:tint,stockSize,fraction===null?.38:.59);
        if(pose)this.direction({...pose,y:pose.y-27*size},tint,land,size);
      }else{
        const cursor={...p,angle:options.dragAngle??0},count=options.trainGhost?.cars??0;
        let span=0;
        for(let i=0;i<=count;i++){
          this.ghostVehicle({x:cursor.x-Math.cos(cursor.angle)*span,y:cursor.y-Math.sin(cursor.angle)*span,
            angle:cursor.angle},tint,stockSize,.39);
          span+=visualCouplerDistance(i+1,z,true);
        }
      }
    }else this.displayTint=null;
    if(options.suggested){
      const p=options.suggested;
      ctx.globalAlpha=.55;ctx.strokeStyle=palette[options.focus]??ink;ctx.lineWidth=1.5*size;
      ctx.beginPath();ctx.arc(p.x,p.y,11*size,0,TAU);ctx.stroke();ctx.globalAlpha=1;
    }
    this.flights=this.flights.filter(a=>now-a.start<(a.event.type==='leave'?310:220));
    for(const {event,p,start} of this.flights){
      const leaving=event.type==='leave';
      const q=queuePosition(p,event.queueIndex??0,(p.hub?18:13.8)*size,size,this.queueSide(n,p));
      const f=clamp((now-start)/(leaving?310:220),0,1),into=event.type==='board';
      const from=into||leaving?q:p, seat=this.seatPositions.get(event.passenger);
      const to=leaving?{x:q.x+4,y:q.y-3}:into?(seat??p):event.type==='deliver'?p:q;
      ctx.globalAlpha=leaving?.72*(1-f):1-f*.65;
      const ease=f*(2-f);
      glyph(ctx,event.shape,mix(from.x,to.x,ease),mix(from.y,to.y,ease),mix(3.55*size,seat?.radius??2.3*size,f),
        event.line==null?ink:palette[event.line]);
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
}

export function previewLink(a,b,c=null){
  // Use the same directions as built track, without the near-diagonal
  // shortcut while the pointer is moving. Tiny legs shrink to zero smoothly.
  if(!c)return pathOf(schematic(a,b,.5,false));
  return pathOf([...schematic(a,b,0,false).slice(0,-1),...schematic(b,c,1,false)]);
}
