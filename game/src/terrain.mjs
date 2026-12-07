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
export function reliefLandforms(city){
  const relief=[...ridges[city],
    ...[1,3].map((j,i)=>{
      const [x,y,w,h]=regionalLandmarks[city][j];
      const width=w*(i?.46:.59),height=h*(i?.55:.72);
      return [x+(i?-.12:.12)*w,y-h*.09,width,height];
    })];
  // Distant hills follow each atlas belt but sit off its axis. Keep the
  // open coastal side clear, and avoid copying the same crest profile.
  const [a,b]=atlasBelts[city];
  relief.push([a[0]*2.05,a[1]*1.66,430+city%3*70,172+city%4*36],
    [b[0]*2.08,b[1]*(city===5||city===9?-1.28:1.75),296+city%4*52,142+city%5*24]);
  return relief.map(([x,y,rx,ry],k)=>({center:[x,y], reach:Math.max(rx,ry), rings:Array.from({length:8},(_,level)=>{
    const scale=1-level*.104;
    return Array.from({length:64},(_,i)=>{
      const a=i/64*Math.PI*2;
      const r=scale*(1+.11*Math.cos(3*a+k+.17*level)+.055*Math.sin(5*a+city));
      const u=rx*r*Math.cos(a),v=ry*r*Math.sin(a);
      return [x+level*3+u*.924-v*.382,y-level*2+u*.382+v*.924];
    });
  })}));
}
export function reliefContours(city){return reliefLandforms(city).flatMap(hill=>hill.rings);}

// District outlines are a cartographic layer, not simulation inputs.
// Each city has its own layout; positions never move with the camera or seed.
// Entries are x, y, half-width, half-height, and rotation.
const parkSites=[
  [[-214,82,94,57,-.15],[213,-172,103,63,.27],[-369,-198,135,76,-.38],[486,212,162,94,.22]],
  [[-244,-105,83,60,-.20],[130,210,120,56,.15],[341,-219,139,92,.31],[-428,280,134,85,-.37]],
  [[-210,-54,103,53,-.40],[208,-257,113,52,.24],[-436,-412,137,88,-.25],[369,208,147,97,.16]],
  [[-265,11,107,56,.15],[210,-182,131,84,-.28],[-412,-203,120,80,.11],[445,324,156,76,-.15]],
  [[-245,-87,96,59,.30],[174,-151,91,54,-.22],[-409,-277,130,86,.23],[350,340,143,80,.13]],
  [[-234,-56,98,57,.23],[148,-180,116,73,-.22],[-445,-280,163,91,.16],[485,-320,128,63,-.44]],
  [[-231,-95,96,56,-.30],[140,163,104,68,.22],[-366,-244,149,74,.24],[381,-146,176,77,-.32]],
  [[-231,-122,101,55,-.34],[204,72,104,60,.23],[-400,256,142,88,.19],[379,-219,150,82,-.21]],
  [[-212,-44,93,61,.19],[158,112,97,62,-.25],[-372,-245,143,103,.42],[388,281,140,108,-.45]],
  [[-252,-120,108,58,-.38],[181,19,103,60,-.22],[-425,-354,145,85,.12],[381,-156,144,72,.25]]
];
const homesSites=[
  [[-84,-87,89,61,-.12],[198,62,104,60,-.39],[-420,45,104,69,.20],[334,250,109,66,.21]],
  [[-141,133,91,65,.19],[74,-97,98,57,-.20],[362,32,104,67,.33],[-393,-185,103,75,-.10]],
  [[-116,-137,81,49,-.39],[162,61,97,61,.25],[-381,62,113,68,-.10],[387,-146,117,64,.10]],
  [[-140,-102,96,63,.11],[132,74,99,66,-.16],[-405,74,108,67,.36],[401,-90,105,66,-.14]],
  [[-116,161,96,63,.24],[126,-36,94,57,-.22],[-380,-32,102,61,.18],[363,98,106,63,.33]],
  [[-118,-85,91,60,-.22],[116,-53,93,55,-.32],[-395,-69,104,67,.11],[341,-243,113,65,-.20]],
  [[-110,100,88,60,.29],[136,-61,95,59,-.19],[-375,12,105,64,.12],[385,93,107,65,-.27]],
  [[-133,8,90,54,.36],[134,-129,95,63,-.17],[-356,-51,107,70,.20],[406,61,105,67,-.23]],
  [[-173,143,71,77,.18],[174,-66,88,63,-.14],[-331,171,101,66,-.18],[333,-179,107,68,.22]],
  [[-105,22,93,62,-.26],[104,-127,93,59,.19],[-375,-54,103,65,.21],[365,77,104,62,-.17]]
];
const organic=(x,y,p)=>[x*(1+.11*Math.cos(3*p+.42)+.055*Math.sin(5*p-1.6)),
  y*(1+.09*Math.sin(4*p-.64))];
const districtCache=new Map(),districtBounds=new Map();
const boundsOf=ring=>ring.reduce(([l,t,r,b],[x,y])=>
  [Math.min(l,x),Math.min(t,y),Math.max(r,x),Math.max(b,y)],[Infinity,Infinity,-Infinity,-Infinity]);
const overlap=(a,b,gap=0)=>a[0]<b[2]+gap&&a[2]>b[0]-gap&&a[1]<b[3]+gap&&a[3]>b[1]-gap;

export function cityDistricts(city){
  if(districtCache.has(city))return districtCache.get(city);
  const scale=([x,y,w,h,a],u,v=u)=>[x,y,w*u,h*v,a];
  const start=homesSites[city],green=parkSites[city];
  const layout=[
    {site:scale(start[0],1.43,1.35),kind:'downtown'},
    ...start.slice(1).map((site,j)=>({site:scale(site,[1.44,.76,1.22][j],[1.22,.68,1.30][j]),kind:'housing'})),
    ...green.map((site,j)=>({site:scale(site,[.54,1.55,1.35,1.22][j],[.71,1.2,1.3,1.15][j]),kind:'park'})),
    {site:scale([green[2][0]*1.65,green[2][1]*1.55,170,75,green[2][4]],1.3),kind:'woods'},
    {site:[start[1][0]*.78+18,start[1][1]*.83+46,27,17,0],kind:'park'},
    {site:[start[2][0]*1.48,start[2][1]*1.65-23,91,46,start[2][4]],kind:'housing'}
  ];
  const occupied=[];
  const districts=layout.flatMap(({site:[x,y,rx,ry,angle],kind},i)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    const point=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
    const normalized=(u,v)=>point(u*rx,v*ry);
    const park=kind==='park'||kind==='woods',dense=kind==='downtown';
    const boundary=park?Array.from({length:36},(_,j)=>{
      const p=j*Math.PI/18+i*.63+city*.27;
      return point(...organic(rx*Math.cos(p),ry*Math.sin(p),p));
    }):[[-1,-.60],[-.65,-1],[.22,-1],[.86,-.73],[1,-.12],[.73,.54],
      [.16,.94],[-.65,.78],[-.98,.25]].map(([u,v])=>normalized(u,v));
    const trails=(kind==='woods'?[
      [[-.87,.04],[-.48,-.22],[.08,.12],[.38,.29],[.76,.07]]
    ]:park?[
      [[-.86,.17],[-.49,-.14],[-.14,-.24],[.14,-.07],[.48,.13],[.90,-.06]],
      [[-.14,-.24],[.05,-.51],[.23,-.76]]
    ]:dense?[
      [[-.92,.04],[-.27,-.11],[.28,-.05],[.91,-.16]],[[.05,-.87],[-.06,-.2],[.02,.52],[.03,.86]]
    ]:[]).map(line=>line.map(([u,v])=>normalized(u,v)));
    const columns=dense?8:rx<90?5:7,rows=dense?5:3;
    const buildings=park?[]:Array.from({length:rows},(_,row)=>
      Array.from({length:columns},(_,col)=>{
        if((row*7+col*3+i+city)%6===0 || (dense&&row===2&&col>=3&&col<=4))return null;
        const u=(col/(columns-1)-.5)*1.48+(row-1)*.025,v=(row/(rows-1)-.5)*.90;
        const a=(.30+((row*3+col+i)%3)*.035)/columns,b=(.26+(col%3)*.045)/rows;
        return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([du,dv])=>normalized(u+du,v+dv));
      }).filter(Boolean)).flat();
    // Uneven grove clusters keep the extra low-contrast detail out of grids.
    const trees=!park||rx<46?[]:Array.from({length:kind==='woods'?36:18},(_,j)=>{
      const p=j*2.399963+i, r=.78*Math.sqrt((j+.5)/(kind==='woods'?36:18));
      const [tx,ty]=normalized(Math.cos(p)*r,Math.sin(p)*r*.90);
      return [tx,ty,2.1+(j*11+i+city)%5*.65];
    });
    const box=boundsOf(boundary);
    // Keep an actual gap between neighborhoods. Prefer the authored
    // location; look outward only when two footprints would overlap.
    const offsets=[[0,0]];
    const bearing=Math.atan2(y,x);
    for(const distance of [25,50,80,115,155,205,265,335]){
      for(const delta of [0,.62,-.62,1.25,-1.25,Math.PI]){
        offsets.push([Math.cos(bearing+delta)*distance,Math.sin(bearing+delta)*distance]);
      }
    }
    const offset=offsets.find(([dx,dy])=>!occupied.some(o=>
      overlap([box[0]+dx,box[1]+dy,box[2]+dx,box[3]+dy],o,10)));
    if(!offset)return [];
    const [dx,dy]=offset;
    occupied.push([box[0]+dx,box[1]+dy,box[2]+dx,box[3]+dy]);
    const shift=([x,y])=>[x+dx,y+dy];
    return [{kind,boundary:boundary.map(shift),trails:trails.map(l=>l.map(shift)),
      buildings:buildings.map(l=>l.map(shift)),trees:trees.map(([x,y,r])=>[x+dx,y+dy,r])}];
  });
  districtCache.set(city,districts);districtBounds.set(city,occupied);
  return districts;
}

// Paint identifiable metropolitan and countryside belts behind the
// street-scale districts. These are continuous footprints, not clusters of
// the small procedurally distributed patches used beyond the city.
const regionalLandmarks=[
  // Urban basin                 First hinterland                Second hinterland         Third hinterland
  [[35,-104,510,211,-.13],[-1200,-854,650,334,.19],[1022,596,634,328,-.16],[-1000,639,489,283,.35]],
  [[-31,-49,547,222,.09],[1190,-902,640,325,-.31],[-1020,580,668,340,.12],[1150,660,550,266,.15]],
  [[-86,-44,489,200,-.35],[-972,-724,660,349,.32],[1060,640,670,343,-.18],[1110,-677,525,245,.21]],
  [[-68,-93,541,221,.13],[-1200,-920,690,360,-.22],[963,650,646,350,.27],[-1062,710,598,256,-.11]],
  [[5,-19,488,181,.10],[-952,-684,633,345,.28],[1028,631,718,366,-.06],[1150,-671,494,277,-.14]],
  [[-162,-114,524,181,-.21],[-1200,-890,644,285,.22],[1170,-838,667,292,-.21],[1160,-230,475,190,.07]],
  [[65,-121,544,237,.11],[-1200,-850,712,287,-.31],[1061,630,678,306,.25],[-1079,725,515,285,.11]],
  [[30,-71,516,217,-.28],[1160,-906,720,381,.19],[-1006,626,681,319,-.31],[1141,654,516,274,-.11]],
  [[-150,-61,297,511,.20],[-1190,-927,613,318,-.27],[1084,648,702,310,.15],[1198,-645,563,275,-.27]],
  [[10,-114,559,201,.09],[-1230,-890,701,330,-.23],[1091,-649,644,302,.20],[-1310,113,555,159,.11]]
];
const landscapeCache=new Map();
export function cityLandscape(city){
  if(landscapeCache.has(city))return landscapeCache.get(city);
  const types=['urban','forest','fields',city%3===0?'heath':'forest'];
  const used=[];
  const regions=regionalLandmarks[city].flatMap(([x,y,w,h,angle],i)=>{
    const type=types[i],c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,v)=>[x+u*w*c-v*h*s,y+u*w*s+v*h*c];
    const phase=city*.78+i*1.57;
    const ring=Array.from({length:44},(_,k)=>{
      const p=k*Math.PI/22;
      const shape=1+.14*Math.sin(3*p+phase)+.055*Math.cos(5*p-phase)+.06*Math.sin(2*p-phase);
      const flatten=type==='fields'?.77:1, d=type==='urban'?1.04:1;
      return at(Math.cos(p)*shape*d,Math.sin(p)*shape*flatten);
    });
    const bounds=boundsOf(ring);
    if(used.some(previous=>overlap(previous,bounds,18)))return [];
    used.push(bounds);
    const strokes=[],marks=[];
    if(type==='urban'){
      // Group streets into connected strips, leaving space for local artwork.
      for(let j=-2;j<=2;j++){
        const a=j*.245,b=.74-Math.abs(j)*.065;
        strokes.push([at(-b,a+.07),at(-.31,a+.02),at(.16,a-.045),at(b,a+.045)]);
      }
      for(const u of [-.49,-.19,.15,.46])strokes.push([at(u-.18,-.62),at(u-.06,-.18),at(u+.01,.19),at(u+.20,.60)]);
      for(let row=-2;row<=2;row++)for(let col=-3;col<=3;col++){
        if((row*13+col*7+city)%6===0)continue;
        const u=col*.17+.035*row,v=row*.22+.09,du=.039+(city+col*col)%4*.006,dv=.031;
        marks.push([[u-du,v-dv],[u+du,v-dv],[u+du,v+dv],[u-du,v+dv]].map(([a,b])=>at(a,b)));
      }
    }else if(type==='fields'){
      for(const u of [-.47,-.22,.13,.43])strokes.push([at(u-.08,-.51),at(u+.01,-.14),at(u+.13,.45)]);
      for(let j=-2;j<=2;j++){
        const v=j*.168;
        strokes.push([at(-.65,v-.08),at(-.21,v+.015),at(.29,v-.045),at(.58,v+.01)]);
      }
    }else{
      for(let j=0;j<3;j++){
        const left=-.6+j*.52, t=.16*Math.sin(phase+j);
        strokes.push([at(left-.18,-.41+t),at(left-.09,-.18+t),at(left+.09,.03+t),at(left+.19,.39+t)]);
      }
      // A few organically spaced groups of tree crowns, not a dot grid.
      const groves=[[-.42,-.22],[.30,-.20],[-.07,.24],[.48,.24]];
      for(let j=0;j<(type==='heath'?18:52);j++){
        const [u,v]=groves[j%4],p=j*2.399963+phase,d=.20*Math.sqrt((j+.5)/(type==='heath'?18:52));
        const [px,py]=at(u+Math.cos(p)*d,v+Math.sin(p)*d);
        marks.push([px,py,3.8+j%5*1.25]);
      }
    }
    return [{type,ring,bounds,strokes,marks}];
  });
  landscapeCache.set(city,regions);return regions;
}

// A stable, viewport-driven regional layer. The authored city sits inside
// it, rather than at its edge. No procedural features feed the simulation.
export const REGION_TILE=520;
const unit=(x,y,n)=>{
  let v=Math.imul(x^0x12f3a5b7,0x27d4eb2d)^Math.imul(y,0x165667b1)^Math.imul(n,0x9e3779b9);
  v=Math.imul(v^(v>>>15),0x85ebca6b);return ((v^(v>>>13))>>>0)/4294967296;
};
// A distinct backdrop for each atlas sheet. These soft landforms read even
// when individual fields and blocks become too small to see.
const atlasBelts=[
  [[-1060,-420,1150,480,.32,'forest'],[970,540,1210,510,.20,'fields'],[200,-770,880,380,-.25,'heath']],
  [[780,-830,1330,420,-.63,'forest'],[-990,710,978,625,.15,'fields'],[-1080,-350,760,370,-.46,'heath']],
  [[-920,-730,1340,480,.54,'heath'],[810,650,1040,580,-.44,'fields'],[1190,-530,975,425,.32,'forest']],
  [[-1260,-260,1130,625,.16,'forest'],[1060,640,1110,580,-.41,'fields'],[350,-970,675,330,.18,'heath']],
  [[-660,-650,1150,552,-.65,'heath'],[1040,670,1260,420,.15,'fields'],[-1240,670,770,350,-.25,'forest']],
  [[-1160,-820,1390,380,.24,'forest'],[1110,-430,975,450,-.59,'heath'],[280,780,1195,477,.37,'fields']],
  [[-940,-850,1290,430,-.31,'forest'],[990,455,1390,530,.41,'fields'],[-960,810,869,415,.15,'heath']],
  [[1070,-800,1190,520,.52,'forest'],[-1040,460,1130,520,.22,'fields'],[960,755,815,320,-.38,'heath']],
  [[-1330,-180,1120,626,-.79,'forest'],[790,670,1240,430,-.16,'fields'],[1140,-620,837,426,.36,'heath']],
  [[-1280,-660,1360,485,.12,'forest'],[1030,-570,1080,655,-.48,'fields'],[-750,735,985,295,.32,'heath']]
];
const atlasCache=new Map();
export function atlasBackdrop(city){
  if(atlasCache.has(city))return atlasCache.get(city);
  const local=atlasBelts[city],outer=local.map(([x,y,w,h,angle,type],i)=>{
    const stretch=1.94+(city+i)%4*.17,high=(city===5||city===9)&&y>0?-1:1;
    return [x*stretch+(i===2?124:0),y*1.83*high,w*(1.46+(city+i)%3*.22),h*1.48,
      angle+(i===2?.18:-.14),type];
  });
  const scene=[...local,...outer];atlasCache.set(city,scene);return scene;
}
const smooth=t=>t*t*(3-2*t);
function regionalField(city,x,y,scale,salt){
  const u=x/scale,v=y/scale,i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
  const n=(dx,dy)=>unit(i+dx,j+dy,salt+city*997);
  return (1-b)*((1-a)*n(0,0)+a*n(1,0))+b*((1-a)*n(0,1)+a*n(1,1));
}
export function regionTileBounds(left,top,right,bottom,stride=1){
  const guard=460*stride;
  return [left-guard,top-guard,right+guard,bottom+guard].map(n=>Math.floor(n/(REGION_TILE*stride)));
}
export function regionalTerrain(city,tx,ty,seed=null,stride=1,withDetail=true){
  const salt=seed==null?0:Math.imul(seed,0x3564f8ad);
  const rnd=n=>unit(tx,ty,city*431+n+salt),out=[];
  const size=REGION_TILE*stride;
  // Hierarchical parcels allocate disjoint land before choosing the shapes.
  // Reserve some entire parcels for a large woodland/field; other parcels
  // are divided unevenly into separate small or medium plots.
  const density=regionalField(city,(tx+.5)*size,(ty+.5)*size,1350*stride,149+salt);
  // Broad quiet areas between developed basins are intentional.
  if(density<.26||(density<.40&&rnd(196)<.58))return out;
  const large=rnd(192)<.15+density*.22;
  const tileX=tx*size,tileY=ty*size;
  const splitX=.42+rnd(193)*.16,splitY=.42+rnd(194)*.16;
  const slots=large?[[0,0,1,1]]:[[0,0,splitX,splitY],[splitX,0,1,splitY],
    [0,splitY,splitX,1],[splitX,splitY,1,1]];
  cityDistricts(city);
  const downtown=districtBounds.get(city),largeRegions=cityLandscape(city);
  const fieldBearing=atlasBelts[city].find(([, , , , ,type])=>type==='fields')[4];
  for(const [j,[l,t,r,b]] of slots.entries()){
    const i=j*21, parcelW=(r-l)*size,parcelH=(b-t)*size;
    if(!large&&j!==0&&rnd(i+4)<.44)continue;
    const x=tileX+(l+r)*size/2+(rnd(i+1)-.5)*parcelW*.14;
    const y=tileY+(t+b)*size/2+(rnd(i+2)-.5)*parcelH*.14;
    const radius=Math.hypot(x,y), town=!large&&radius<2100&&rnd(i+3)<Math.max(.16,.88-radius/2550);
    if(radius<250)continue;
    const cover=regionalField(city,x,y,1000*stride,212+salt)*.72+rnd(i+5)*.28;
    const type=town?'settlement':cover<.47?'farmland':'woodland';
    // The usual small patch has ~78 world-unit half-width. Large parcels
    // use 180–218 units (roughly 5–8x the land area at equal aspect ratio).
    const w=large?(180+rnd(i+6)*38)*stride:
      Math.min((78+rnd(i+6)*25)*stride,Math.min(parcelW,parcelH)*.42);
    const h=(.40+rnd(i+7)*.53)*w;
    const angle=type==='farmland'?fieldBearing+(rnd(i+8)-.5)*.83:rnd(i+8)*Math.PI*2;
    const c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
    const ring=type==='farmland'?[
      [-.93,-.62],[-.37,-.91],[.09,-.78],[.90,-.88],[1,-.28],[.77,-.19],
      [.70,.70],[.08,.88],[-.40,.73],[-.90,.87]
    ].map(([u,v],k)=>at((u+(rnd(i+93+k)-.5)*.15)*w,(v+(rnd(i+113+k)-.5)*.15)*h)):
      Array.from({length:28},(_,k)=>{
        const p=k*Math.PI/14,phase=rnd(i+9)*Math.PI*2;
        const g=1+.12*Math.cos(p*2-phase)+(.10+.13*rnd(i+78))*Math.sin(p*3+phase)+.055*Math.cos(p*5-phase);
        return at(Math.cos(p)*w*g,Math.sin(p)*h*g);
      });
    const bounds=boundsOf(ring);
    const parcel=[tileX+l*size,tileY+t*size,tileX+r*size,tileY+b*size];
    if(bounds[0]<parcel[0]+8||bounds[1]<parcel[1]+8||bounds[2]>parcel[2]-8||bounds[3]>parcel[3]-8||
       downtown.some(box=>overlap(box,bounds,16))||
       largeRegions.some(region=>overlap(region.bounds,bounds,14)))continue;
    const detail=[];
    if(withDetail&&town){
      for(let row=-1;row<=1;row++)for(let col=-2;col<=2;col++){
        const a=col*w*.33,b=row*h*.45, bw=w*(.07+rnd(i+10+col*3+row)*.045),bh=h*.13;
        detail.push([[a-bw,b-bh],[a+bw,b-bh],[a+bw,b+bh],[a-bw,b+bh]].map(([u,v])=>at(u,v)));
      }
    }else if(withDetail&&type==='farmland'){
      for(let k=-2;k<=2;k++)detail.push([at(-.68*w,k*.22*h),at(.68*w,k*.22*h)]);
    }else if(withDetail){
      for(let k=0;k<11;k++){
        const p=k*2.399963, f=.82*Math.sqrt((k+.5)/11);
        const [u,v]=at(Math.cos(p)*w*f,Math.sin(p)*h*f);
        detail.push([u,v,3+rnd(i+k)*4]);
      }
    }
    out.push({type,ring,detail});
  }
  return out;
}
