// Each chart starts from a hand-drawn spine and keeps its open water connected
// to the same edge both in the simulator and in the extended artwork.
export const LAND_LIMITS={left:-2120,right:2120,top:-1510,bottom:1510};
export const MAP_REVISION=2;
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
export function cityGeography(id){
  const [description,water,waterSeams]=maps[id];
  return {description,water,waterSeams,chart:LAND_LIMITS};
}
