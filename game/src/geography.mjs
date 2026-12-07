// Each chart starts from a hand-drawn spine and keeps its open water connected
// to the same edge both in the simulator and in the extended artwork.
export const LAND_LIMITS={left:-3150,right:3150,top:-2250,bottom:2250};
export const MAP_REVISION=3;
const river=(spine,widths)=>[
  ...spine.map(([x,y],i)=>[x,y-widths[i]/2]),
  ...spine.map(([x,y],i)=>[x,y+widths[i]/2]).reverse()
];
const coast=(edge,sign)=>[...edge,[edge.at(-1)[0],sign*1760],[edge[0][0],sign*1760]];
const lake=(x,y,w,h,angle,phase=0)=>Array.from({length:18},(_,i)=>{
  const t=i*Math.PI/9,r=1+.14*Math.sin(t*3+phase)+.07*Math.cos(t*5-phase);
  const a=Math.cos(t)*w*r,b=Math.sin(t)*h*r;
  return [x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle)];
});
const xseams=[[0,-2120,-2400],[0,2120,2400]];
const yseams=[[1,-1510,-1760],[1,1510,1760]];
const maps=[
  // Broadens into a tidal estuary at the eastern end.
  ['A tidal estuary winds through ferry towns, wooded headlands, and long northern valleys.',[
    river([[-2400,460],[-1650,490],[-1170,290],[-820,335],[-570,172],[-250,188],[20,104],[375,81],[665,238],[1040,365],[1450,270],[1840,470],[2400,550]],[105,110,88,73,71,77,76,108,155,190,258,340,480]),
    lake(-775,-420,171,89,.54,1),lake(780,-480,118,55,-.4,2),lake(-1190,645,190,87,-.25,3)
  ],xseams],
  ['An old town nestles inside a river loop, with lakes and market towns beyond the bend.',[
    river([[-2400,-125],[-1720,38],[-1250,-280],[-941,-245],[-525,40],[-286,90],[-101,23],[119,147],[346,107],[557,186],[820,-33],[1110,-243],[1500,-168],[1850,110],[2400,38]],[54,79,63,59,48,50,45,46,57,51,59,72,61,72,92]),
    lake(285,-228,107,62,.32,4),lake(-670,462,169,96,-.3,1),lake(1120,465,202,73,.47,8)
  ],xseams],
  ['Two shipping channels flare out around a long island; the quieter inland lakes sit beyond the ports.',[
    river([[-2400,550],[-1770,487],[-1110,459],[-640,342],[-275,195],[35,103],[339,38],[655,166],[984,355],[1360,325],[1880,430],[2400,608]],[205,170,135,115,119,99,124,159,189,190,232,302]),
    river([[-2400,-510],[-1680,-535],[-1250,-295],[-880,-251],[-510,-392],[-185,-239],[167,-247],[502,-188],[891,-298],[1210,-473],[1730,-626],[2400,-661]],[185,160,119,98,103,87,87,105,141,175,210,270]),
    lake(-850,675,154,65,.2,1),lake(680,-724,160,64,-.35,3)
  ],xseams],
  ['A wide alluvial valley runs between oxbow lakes and the edges of the brickmaking towns.',[
    river([[-2400,170],[-1780,214],[-1320,68],[-1000,190],[-620,154],[-342,132],[-85,212],[192,142],[450,143],[742,326],[1190,400],[1615,277],[2400,445]],[96,108,72,85,79,100,64,76,127,99,127,139,145]),
    lake(396,-220,173,63,-.27,3),lake(-667,449,196,95,.45,6),lake(-310,-457,169,84,.2,2),lake(1020,-351,125,52,.35,1)
  ],xseams],
  ['Long skerries and exposed straits shape the railway, with only one crossing permit to start.',[
    river([[-2400,437],[-1690,583],[-1257,504],[-766,383],[-440,173],[-170,147],[133,166],[403,210],[730,336],[1125,461],[1618,420],[2400,666]],[332,255,194,158,111,94,105,123,155,190,218,292]),
    river([[-2400,-653],[-1730,-567],[-1270,-651],[-846,-461],[-478,-233],[-193,-205],[190,-216],[445,-288],[780,-462],[1125,-341],[1680,-553],[2400,-488]],[220,162,165,127,118,83,98,116,117,131,176,241]),
    lake(680,8,145,54,.36,5),lake(-1363,-35,129,61,-.58,2)
  ],xseams],
  ['A hooked peninsula reaches into the bay, past deep coves, a lighthouse shore, and inland lakes.',[
    coast([[-2400,322],[-1760,384],[-1350,112],[-962,248],[-704,351],[-350,210],[-80,128],[172,146],[310,6],[489,-125],[775,-113],[947,41],[886,203],[696,303],[920,396],[1288,174],[1745,-113],[2400,-179]],1),
    lake(-755,-278,241,110,-.21,6),lake(550,-420,169,97,.55,2),lake(-1520,-527,147,72,.25,1)
  ],[...xseams,yseams[1]]],
  ['A swift river bends between narrow terraces and distant highland reservoirs.',[
    river([[-2400,-352],[-1880,-284],[-1480,-486],[-1090,-237],[-755,-255],[-465,-125],[-207,43],[46,103],[309,133],[547,37],[833,-132],[1113,-121],[1593,104],[1950,26],[2400,90]],[68,57,68,88,63,64,60,61,69,66,79,95,84,86,109]),
    lake(-588,404,217,98,-.38,7),lake(590,-420,218,95,.35,2),lake(1320,541,174,79,-.26,3)
  ],xseams],
  ['Trams link a chain of mill towns along the river, beneath a broad wooded escarpment.',[
    river([[-2400,688],[-1930,457],[-1450,465],[-1130,330],[-770,379],[-465,229],[-178,162],[99,123],[363,70],[601,174],[872,337],[1205,296],[1560,553],[1940,380],[2400,469]],[84,98,73,56,64,61,54,60,65,58,68,84,89,80,113]),
    lake(-640,-338,204,84,.47,1),lake(424,-375,185,69,-.32,7),lake(1084,-28,133,57,.44,6)
  ],xseams],
  ['A north–south shipping river splits Siltgate, fed by long lakes in the outer valleys.',[
    river([[-1760,-180],[-1310,-111],[-975,-217],[-610,-122],[-308,-18],[-73,-34],[175,-39],[468,-141],[772,-67],[1070,-216],[1430,-247],[1760,-183]],[150,142,136,135,123,128,156,182,156,158,171,185]).map(([y,x])=>[x,y]),
    lake(-671,-435,145,224,.13,2),lake(476,388,104,224,-.36,5),lake(867,-539,193,101,.36,1)
  ],yseams],
  ['A scalloped harbor cuts into the city, with industrial quays and a canal behind them.',[
    coast([[-2400,530],[-1740,389],[-1390,655],[-995,566],[-678,374],[-448,294],[-236,323],[-12,169],[214,224],[421,169],[639,360],[839,473],[1028,326],[1180,301],[1450,479],[1780,211],[2400,316]],1),
    river([[-2400,-340],[-1770,-389],[-1250,-449],[-831,-331],[-446,-279],[-48,-270],[336,-241],[664,-350],[1030,-384],[1517,-264],[1915,-317],[2400,-290]],[72,79,59,51,56,54,53,59,62,73,76,102]),
    lake(-613,-673,174,89,.33,1),lake(909,-669,174,102,-.5,4)
  ],[...xseams,yseams[1]]]
];
// Distinct lake systems at the edge of each expanded chart: upland lochs,
// kettle lakes, oxbows or lagoon pools depending on the sheet.
const hinterlandLakes=[
  [[-2440,-1250,328,128,.36],[-2180,-1570,154,79,.24],[2310,1230,300,146,-.38]],
  [[-2375,-1130,290,152,-.3],[-2250,1310,355,113,.38],[2260,1430,190,103,-.58]],
  [[-2370,-1180,380,169,.13],[2260,1260,328,113,-.41],[2540,1500,125,81,-.32]],
  [[-2250,-1380,272,140,-.36],[2280,1380,348,85,.42],[2510,1690,185,69,.41]],
  [[-2270,-1220,266,108,.58],[2300,1280,380,112,-.43],[2410,-1200,190,74,.68]],
  [[-2480,-1350,320,184,.24],[1820,-1420,329,139,-.62],[2360,-1720,171,101,-.36]],
  [[-2400,-1380,385,176,-.79],[-2200,1470,270,99,.34],[2390,1310,284,161,.37]],
  [[-2370,-1240,335,158,-.48],[2170,-1250,385,112,.25],[2670,1270,180,118,.57]],
  [[-2080,-1310,293,124,.59],[2250,1140,279,165,-.46],[490,-1690,185,86,-.1]],
  [[-2300,-1400,349,109,.42],[1900,-1370,251,133,-.48],[2300,-1200,165,84,-.63]]
];
// Keep the opening and old center scale unchanged, adding space and more
// geography toward the outer edges instead of scaling up the same artwork.
const stretch=(v,inner,oldEnd,newEnd)=>Math.sign(v)*(Math.abs(v)<=inner?
  Math.abs(v):inner+(Math.abs(v)-inner)*(newEnd-inner)/(oldEnd-inner));
const longShore=([x,y])=>[stretch(x,1200,2400,3510),stretch(y,980,1760,2530)];
const rim=([axis,seam,end])=>[axis,Math.sign(seam)*(axis?2250:3150),Math.sign(end)*(axis?2530:3510)];
// Insets on the outer bank are actual navigable geography. Make tributary
// mouths part of the parent polygon rather than overlapping polygons, so
// bridge counts and the dry-land mask see a single continuous body.
function tributary(poly,i,depth,flow){
  const [x,y]=poly[i],[ex,ey]=poly[i+1],dx=ex-x,dy=ey-y,L=Math.hypot(dx,dy);
  const mid=(t,k)=>[x+t*dx+k*dy/L,y+t*dy-k*dx/L];
  return [...poly.slice(0,i+1),mid(.23,0),mid(.32,depth*.23),mid(.37+flow*.4,depth*.58),
    mid(.50+flow,depth*.86),mid(.59+flow,depth),mid(.655+flow,depth*.73),
    mid(.52+flow*.4,depth*.56),mid(.50,depth*.25),mid(.71,0),...poly.slice(i+1)];
}
const inletSites=[[0,1,410,.13],[0,1,350,-.08],[1,1,345,.10],[0,1,358,-.10],
  [1,1,300,.08],[0,1,260,-.06],[0,1,360,.12],[0,1,406,-.10],[0,1,385,.08],[1,1,330,-.07]];
const islandSites=[
  [[1600,345,64,43,.4],[2470,390,97,47,.3]],
  [[-1120,-248,68,31,.14],[2320,39,86,33,.43],[-670,462,64,43,.2]],
  [[1570,343,104,57,-.3],[-1670,-475,101,46,.2],[2670,499,122,55,.38]],
  [[-1140,126,69,34,.5],[1980,345,88,42,.35],[-667,449,70,43,.45]],
  [[-1280,501,104,52,.28],[1480,-419,85,41,-.5],[2510,565,133,61,.38]],
  [[730,565,164,92,-.27],[1160,491,118,66,-.3],[2110,316,113,70,.41],[2650,462,160,79,.6]],
  [[-1570,-414,78,34,-.3],[2120,92,80,40,.11],[-588,404,76,45,-.38]],
  [[1590,480,91,40,.5],[-2100,497,91,41,-.11]],
  [[-217,-1060,36,95,-.14],[-145,922,55,119,-.2],[-247,1700,52,98,.32]],
  [[920,623,138,84,-.3],[1760,649,158,78,.4],[2280,539,126,59,-.3],[1010,-378,79,33,-.4]]
];
const smooth=t=>t*t*(3-2*t);
const bounded=(x,min,max)=>Math.max(min,Math.min(x,max));
const inside=(poly,x,y)=>{
  let state=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)state=!state;
  }
  return state;
};
function series(seed,id){
  let x=(seed^Math.imul(id+17,0x9e3779b9))>>>0||1;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
}
function seededWater(primary,lakes,id,seed){
  const rand=series(seed,id),phase=rand()*Math.PI*2,phase2=rand()*Math.PI*2;
  const transform=([x,y])=>{
    // Keep established opening station positions and the central basin.
    // Fade down to zero at chart seams before attaching far water.
    const normalized=Math.max(Math.abs(x)/3150,Math.abs(y)/2250);
    const weight=smooth(bounded((normalized-.24)/.28,0,1))*smooth(bounded((1-normalized)/.24,0,1));
    return [x+weight*(83*Math.sin(y/390+phase)+37*Math.sin(x/260+phase2)),
      y+weight*(91*Math.sin(x/470+phase2)+41*Math.sin(y/230+phase))];
  };
  const major=primary.map((poly,index)=>{
    const channel=poly.some(([x,y])=>Math.abs(x)>3450||Math.abs(y)>2450);
    if(!channel)return poly.map(transform);
    const width=1.14+(id%4)*.034, horizontal=id!==8;
    const seam=horizontal?0:1, span=horizontal?1:0;
    const river=index<2&&!(index===0&&(id===5||id===9));
    const getMiddle=coordinate=>{
      const cuts=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length];
        if((a[seam]>coordinate)===(b[seam]>coordinate))continue;
        cuts.push(a[span]+(b[span]-a[span])*(coordinate-a[seam])/(b[seam]-a[seam]));
      }
      return cuts.length?(Math.min(...cuts)+Math.max(...cuts))/2:null;
    };
    return poly.flatMap((p,i)=>{
      const q=poly[(i+1)%poly.length];
      const length=Math.hypot(p[0]-q[0],p[1]-q[1]);
      const steps=Math.max(1,Math.ceil(length/155));
      return Array.from({length:steps},(_,j)=>{
          const a=j/steps,at=p.map((v,k)=>v+(q[k]-v)*a),coordinate=at[seam];
          const near= smooth(bounded((Math.abs(coordinate)-610)/620,0,1));
          const rim= smooth(bounded((Math.abs(coordinate)-(horizontal?3050:2170))/440,0,1));
          if(river&&near>0&&rim<1){
            const middle=getMiddle(coordinate);
            if(middle!=null)at[span]+=(at[span]-middle)*(width-1)*near*(1-rim);
          }
          return transform(at);
        });
    });
  });
  const shifted=lakes.map(poly=>poly.map(transform));
  const islands=[],waters=[...major,...shifted];
  for(const [x,y,w,h,angle] of islandSites[id]){
    const target=[x+(rand()-.5)*95,y+(rand()-.5)*84];
    const bearing=angle+(rand()-.5)*.49;
    const phase=rand()*12;
    outer: for(const size of [1,.84,.68]){
      for(let j=0;j<26;j++){
        const d=j===0?0:37+Math.sqrt(j-1)*25,t=j*2.399963;
        const cx=target[0]+Math.cos(t)*d,cy=target[1]+Math.sin(t)*d;
        if(Math.abs(cx)>2920||Math.abs(cy)>1980||Math.hypot(cx,cy)<580||
           islands.some(other=>other.some(([a,b])=>Math.hypot(a-cx,b-cy)<w+37)))continue;
        const rim=lake(cx,cy,w*size+23,h*size+23,bearing,phase);
        // Require margin everywhere so corner smoothing and shoreline
        // details can't accidentally join the island to the real coast.
        const limit=rim.flatMap((p,k)=>{const q=rim[(k+1)%rim.length];return [p,[(p[0]+q[0])/2,(p[1]+q[1])/2]];});
        if(waters.some((poly,index)=>inside(poly,cx,cy)&&limit.every(([a,b])=>
          inside(poly,a,b)&&waters.every((other,j)=>j===index||!inside(other,a,b))))){
          islands.push(lake(cx,cy,w*size,h*size,bearing,phase));break outer;
        }
      }
    }
  }
  return {water:[...major,...shifted],islands};
}
export function cityGeography(id,seed=null){
  const [description,water,waterSeams]=maps[id];
  const [channel,bank,depth,flow]=inletSites[id];
  const primary=water.map((p,j)=>{
    if(!p.some(([x,y])=>Math.abs(x)>=2400||Math.abs(y)>=1760))return p;
    const widened=p.map(longShore);
    // Siltgate's north–south river reverses the polygon winding.
    return j===channel?tributary(widened,bank,id===8?-depth:depth,flow):widened;
  });
  const lakes=hinterlandLakes[id].map(([x,y,w,h,angle],i)=>lake(x,y,w,h,angle,id*1.7+i*.51));
  const geography=seed==null?{water:[...primary,...lakes],islands:[]}:seededWater(primary,lakes,id,seed);
  return {description,...geography,waterSeams:waterSeams.map(rim),chart:LAND_LIMITS};
}
