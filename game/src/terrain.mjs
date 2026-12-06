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

// District outlines are a cartographic layer, not simulation inputs.
// Each city has its own layout; positions never move with the camera or seed.
// Entries are x, y, half-width, half-height, and rotation.
const parkSites=[
  [[-214,82,94,57,-.15],[213,-172,103,63,.27],[-369,-198,135,76,-.38],[486,212,162,94,.22]],
  [[-244,-105,83,60,-.20],[130,210,120,56,.15],[341,-219,139,92,.31],[-428,280,134,85,-.37]],
  [[-210,-54,103,53,-.40],[208,-257,113,52,.24],[-436,-412,137,88,-.25],[369,208,147,97,.16]],
  [[-265,11,107,56,.15],[210,-182,131,84,-.28],[-412,-203,120,80,.11],[445,324,156,76,-.15]],
  [[-245,-87,96,59,.30],[174,-151,91,54,-.22],[-409,-277,130,86,.23],[350,340,143,80,.13]],
  [[-234,-56,98,57,.23],[148,-180,116,73,-.22],[-445,-280,163,91,.16],[485,-137,128,63,-.44]],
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
export function cityDistricts(city){
  return [
    ...homesSites[city].map(site=>({site,kind:'housing'})),
    ...parkSites[city].map(site=>({site,kind:'park'}))
  ].map(({site:[x,y,rx,ry,angle],kind},i)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    const point=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
    const park=kind==='park';
    const boundary=park?Array.from({length:28},(_,j)=>{
      const p=j*Math.PI/14+i*.63+city*.27;
      return point(...organic(rx*Math.cos(p),ry*Math.sin(p),p));
    }):[[-1,-.60],[-.65,-1],[.22,-1],[.86,-.73],[1,-.12],[.73,.54],
      [.16,.94],[-.65,.78],[-.98,.25]].map(([u,v])=>point(u*rx,v*ry));
    // Walkways wind through green space; a handful of offset blocks suggests
    // streets and back gardens rather than painting a prominent full grid.
    const trails=park?[
      [[-.86,.17],[-.49,-.14],[-.14,-.24],[.14,-.07],[.48,.13],[.90,-.06]],
      [[-.14,-.24],[.05,-.51],[.23,-.76]]
    ].map(line=>line.map(([u,v])=>point(u*rx,v*ry))):[];
    const buildings=park?[]:Array.from({length:3},(_,row)=>
      Array.from({length:5},(_,col)=>{
        if((row*7+col*3+i+city)%6===0)return null;
        const u=(col-2)*.28+(row-1)*.025,v=(row-1)*.37;
        const a=.064+((row*3+col+i)%3)*.016,b=.064+(col%3)*.012;
        return [[-a,-b],[a,-b],[a,b],[-a,b]].map(([du,dv])=>point((u+du)*rx,(v+dv)*ry));
      }).filter(Boolean)).flat();
    return {kind,boundary,trails,buildings};
  });
}
