
// Thin-film optics: air / SiO2 / silicon. Exact single-layer (Airy) reflectance,
// both polarizations, dispersive complex silicon index (after Green 2008),
// integrated over 400-700 nm with the CIE 1931 fit of Wyman et al. 2013.
var Optics=(function(){
var SI=[[400,5.57,0.387],[420,5.09,0.211],[440,4.79,0.108],[460,4.58,0.087],[480,4.42,0.071],[500,4.30,0.073],[520,4.19,0.056],[540,4.11,0.040],[560,4.04,0.030],[580,3.99,0.030],[600,3.94,0.025],[620,3.91,0.022],[640,3.87,0.018],[660,3.84,0.016],[680,3.81,0.014],[700,3.78,0.012]];
function g(x,m,a,b){var t=(x-m)/(x<m?a:b);return Math.exp(-0.5*t*t)}
var W=[];for(var i=0;i<SI.length;i++){var l=SI[i][0],u=l/1000,u2=u*u;
 var n=Math.sqrt(1+0.6961663*u2/(u2-0.0684043*0.0684043)+0.4079426*u2/(u2-0.1162414*0.1162414)+0.8974794*u2/(u2-9.896161*9.896161));
 W.push({l:l,n:n,nr:SI[i][1],k:SI[i][2],x:1.056*g(l,599.8,37.9,31)+0.362*g(l,442,16,26.7)-0.065*g(l,501.1,20.4,26.2),y:0.821*g(l,568.8,46.9,40.5)+0.286*g(l,530.9,16.3,31.1),z:1.217*g(l,437,11.8,36)+0.681*g(l,459,26,13.8)})}
function mul(a,b,c,d){return [a*c-b*d,a*d+b*c]}
function div(a,b,c,d){var q=c*c+d*d;return [(a*c+b*d)/q,(b*c-a*d)/q]}
function airy(r1,r2r,r2i,ph){var c=Math.cos(ph),s=Math.sin(ph);var er=r2r*c-r2i*s,ei=r2r*s+r2i*c;var nr=r1+er,ni=ei,dr=1+r1*er,di=r1*ei;return (nr*nr+ni*ni)/(dr*dr+di*di)}
// reflectance at wavelength sample w, thickness d nm, incidence cosine c0
function refl(w,d,c0){
 var s0=1-c0*c0,n1=w.n,c1=Math.sqrt(1-s0/(n1*n1));
 var rs1=(c0-n1*c1)/(c0+n1*c1),rp1=(n1*c0-c1)/(n1*c0+c1);
 // complex n cos(theta) in silicon: sqrt((n+ik)^2 - sin^2)
 var er=w.nr*w.nr-w.k*w.k-s0,ei=2*w.nr*w.k,m=Math.sqrt(er*er+ei*ei);
 var qr=Math.sqrt((m+er)/2),qi=Math.sqrt(Math.max(0,(m-er)/2));
 var a=n1*c1,rs2=div(a-qr,-qi,a+qr,qi);
 // p: (e2*c1 - n1*q)/(e2*c1 + n1*q)
 var e2r=(w.nr*w.nr-w.k*w.k)*c1,e2i=ei*c1,rp2=div(e2r-n1*qr,e2i-n1*qi,e2r+n1*qr,e2i+n1*qi);
 var ph=4*Math.PI*n1*d*c1/w.l;
 return 0.5*(airy(rs1,rs2[0],rs2[1],ph)+airy(rp1,rp2[0],rp2[1],ph))}
function pass(l,yellow){return yellow?Math.min(1,Math.max(0,(l-500)/25)):1}
var white=[0,0,0];W.forEach(function(w){white[0]+=w.x;white[1]+=w.y;white[2]+=w.z});
function rgb(X,Y,Z){return [3.2406*X-1.5372*Y-0.4986*Z,-0.9689*X+1.8758*Y+0.0415*Z,0.0557*X-0.2040*Y+1.0570*Z]}
var wr=rgb(0.9505,1,1.089);
function color(d,c0,yellow){var X=0,Y=0,Z=0;for(var i=0;i<W.length;i++){var w=W[i],r=refl(w,d,c0)*pass(w.l,yellow);X+=r*w.x;Y+=r*w.y;Z+=r*w.z}
 var o=rgb(X/white[0]*0.9505,Y/white[1],Z/white[2]*1.089);return [Math.max(0,o[0]/wr[0]),Math.max(0,o[1]/wr[1]),Math.max(0,o[2]/wr[2])]}
function srgb(v){v=Math.min(1,Math.max(0,v));return Math.round(255*(v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055))}
function css(d,c0,gain){var c=color(d,c0||1,false);gain=gain||2.2;return 'rgb('+srgb(c[0]*gain)+','+srgb(c[1]*gain)+','+srgb(c[2]*gain)+')'}
var MAXD=800,NW=256,NH=24;
// LUT: x = thickness 0..800 nm, y = cos(incidence) 1..0.08. Stored as sqrt(R) in 8 bit.
function lut(yellow){var a=new Uint8Array(NW*NH*4);for(var j=0;j<NH;j++){var c=1-j/(NH-1)*0.92;for(var i=0;i<NW;i++){var o=color(i/(NW-1)*MAXD,c,yellow),p=(j*NW+i)*4;for(var k=0;k<3;k++)a[p+k]=Math.round(255*Math.sqrt(Math.min(1,o[k])));a[p+3]=255}}return a}
return {color:color,css:css,lut:lut,refl:refl,W:W,MAXD:MAXD,NW:NW,NH:NH}})();
if(typeof module!=='undefined')module.exports=Optics;


var Scenes=(function(){
var seed=7;function R(){seed=(seed*16807)%2147483647;return seed/2147483647}
// die floorplan in uv (0..1). id 1..5
var BLOCKS=[[.06,.08,.46,.50],[.50,.08,.94,.36],[.50,.40,.94,.66],[.06,.54,.46,.92],[.50,.70,.94,.92]];
function dieTexture(){
 var w=1040,h=880,d=new Uint8Array(w*h*4);seed=11;
 function px(x,y,r,g,b,a){if(x<0||y<0||x>=w||y>=h)return;var i=(y*w+x)*4;d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=a}
 function rect(x0,y0,x1,y1,fn){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);for(var y=y0;y<y1;y++)for(var x=x0;x<x1;x++){var c=fn(x-x0,y-y0,x1-x0,y1-y0);px(x,y,c[0],c[1],c[2],c[3])}}
 var noise=new Float32Array(64*64);for(var i=0;i<4096;i++)noise[i]=R();
 function nz(x,y,s){return noise[((Math.floor(y/s)&63)*64+(Math.floor(x/s)&63))]}
 // base
 rect(0,0,w,h,function(x,y){var bus=((x%13)<2||(y%17)<2)?1:0;return [150+bus*20,0,0,120+bus*50]});
 // IO ring
 rect(0,0,w,h,function(x,y){var e=Math.min(x,y,w-1-x,h-1-y);if(e>34)return [150,0,0,((x%13)<2||(y%17)<2)?170:115];
  var t=(Math.min(x,w-1-x)<Math.min(y,h-1-y))?y:x;var pad=(t%16)>3&&e>8&&e<24;var pad2=(t%8)<4&&e>=27&&e<33;
  return [e<5?200:170,0,0,pad?250:pad2?200:e<5?60:110]});
 function G(dir,s){return Math.round((dir?128:0)+6+s*118)}
 function sram(x0,y0,x1,y1,cw,ch,base,id,dir){rect(x0,y0,x1,y1,function(x,y){var cx=x%cw,cy=y%ch,ci=Math.floor(x/cw),cj=Math.floor(y/ch);
  if(cx<3||cy<3)return [base-40,0,id,90];
  if(Math.abs(cx-cw/2)<2)return [base+30,0,id,230];
  var row=(dir?(cx%4<2):(cy%4<2))?1:0;var sub=(cy%Math.floor(ch/4))<1?1:0;
  return [base+((ci+cj)%2)*14+row*10,G(dir,.55+.3*((ci*7+cj*3)%3)/2),id,sub?120:165+row*45]})}
 function logic(x0,y0,x1,y1,base,id,depth){
  function split(a,b,c,e,k){var ww=c-a,hh=e-b;
   if(k<=0||ww<26||hh<22){var t=R(),o=base+(R()-.5)*70,s=R(),kind=t<.22;
    rect(a+1,b+1,c-1,e-1,function(x,y,W,H){if(kind){var r=(y%3)<1;return [o+20,G(0,.5),id,(x%20<2)?100:(r?150:200)]}
     var n=nz(x+a,y+b,3)*.5+nz(x+a,y+b,9)*.5;var row=(y%5===0)?-35:0;return [o+(n-.5)*40,s<.5?G(1,.15+s*.5):G(0,.12),id,120+n*110+row]});return}
   var f=.3+R()*.4;if(ww>hh*(.8+R()*.5)){var m=a+ww*f;split(a,b,m,e,k-1);split(m,b,c,e,k-1)}else{var m2=b+hh*f;split(a,b,c,m2,k-1);split(a,m2,c,e,k-1)}}
  rect(x0,y0,x1,y1,function(){return [base-30,0,id,95]});split(x0,y0,x1,y1,depth)}
 function tiles(x0,y0,x1,y1,nx,ny,fn){var cw=(x1-x0)/nx,ch=(y1-y0)/ny;for(var j=0;j<ny;j++)for(var i=0;i<nx;i++)fn(x0+i*cw+3,y0+j*ch+3,x0+(i+1)*cw-3,y0+(j+1)*ch-3,i,j)}
 var B=BLOCKS.map(function(b){return [b[0]*w,b[1]*h,b[2]*w,b[3]*h]});
 B.forEach(function(b,k){rect(b[0],b[1],b[2],b[3],function(){return [120,0,(k+1)*32,100]})});
 // 1 many small agent cores
 tiles(B[0][0],B[0][1],B[0][2],B[0][3],5,5,function(a,b,c,e){var m=a+(c-a)*.42;sram(a,b,m,e,30,22,70,32,0);seed=99;logic(m,b,c,e,120,32,3)});
 // 2 physics: interleaved capacitor fingers
 tiles(B[1][0],B[1][1],B[1][2],B[1][3],3,2,function(a,b,c,e,i,j){rect(a,b,c,e,function(x,y,W,H){
  if(x<4||y<4||x>W-5||y>H-5)return [170,0,64,110];
  if(x>W*.68){var q=((x%10)<6&&(y%10)<6);return [200,G(1,.5),64,q?220:120]}
  var f=(y%8)<5,side=(Math.floor(y/8)%2)?x<W*.62:x>12;return [f&&side?185:150,f&&side?G(0,.6):0,64,f&&side?225:115]})});
 // 3 engineering: big cores
 tiles(B[2][0],B[2][1],B[2][2],B[2][3],3,1,function(a,b,c,e){seed=5;var m=b+(e-b)*.62;logic(a,b,c,m,150,96,5);sram(a,m+3,c,e,34,26,185,96,1)});
 // 4 science: memory banks
 tiles(B[3][0],B[3][1],B[3][2],B[3][3],2,3,function(a,b,c,e,i,j){sram(a,b,c,e,50,34,40+j*18,128,(i+j)%2)});
 // 5 future: systolic array
 rect(B[4][0]+3,B[4][1]+3,B[4][2]-3,B[4][3]-3,function(x,y,W,H){var cx=x%22,cy=y%22;if(cx<2||cy<2)return [200,0,160,90];var dg=Math.abs(cx-cy)<2;var k=x/W;return [60+k*150,G((Math.floor(x/22)+Math.floor(y/22))%2,.7),160,dg?250:(cx%5<2?140:190)]});
 return {w:w,h:h,data:d}}

function mk(o){o.box=[];o.cyl=[];o.ground=[];
 o.B=function(x,y,z,sx,sy,sz,c,r,m,p,sel,mv){o.box.push(x,y,z,sx,sy,sz,c[0],c[1],c[2],r===undefined?.6:r,m||0,p||0,sel||0,mv||0)};
 o.C=function(x,y,z,dia,sy,c,r,m,p){o.cyl.push(x,y,z,dia,sy,dia,c[0],c[1],c[2],r===undefined?.4:r,m||0,p||.001,0,0)};
 o.G=function(y,s,c,m,p){o.ground.push(0,y-.5,0,s,1,s,c[0],c[1],c[2],.8,m,p||1,0,0)};
 return o}
function mix3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
var WH=[.82,.82,.80],ST=[.62,.64,.66],DK=[.06,.065,.07],GR=[.32,.34,.36];
var STUDIO={ld:[-.45,.85,.35],lc:[1.35,1.32,1.28],sky:[.82,.86,.92],gnd:[.2,.21,.23],fog:[.78,.81,.85],amb:.7};

function fab(){seed=3;
 // units: metres. wafer centre at origin, floor at y=-1
 var L=mk({fov:.95,ld:[.25,.95,.3],ss:9,sc:[0,0,-6],far:120,mirror:true,fogD:.022,amb:.95,fog:[1,1,1]});
 var F=-1.0,top=3.4;
 L.G(F,200,[.42,.42,.42],5);
 L.B(0,top+.05,-25,12,.1,90,[.7,.7,.7],.8,12);
 L.B(0,1.2,-62,12,5,.2,[.8,.8,.8],.8,0);
 for(var s=-1;s<=1;s+=2){
  L.B(s*5.2,1.2,-25,.2,4.6,90,[.75,.75,.75],.8,0);
  for(var z=8,k=0;z>-60;k++){
   var len=2.2+Math.floor(R()*3)*.6,zc=z-len/2,x=s*3.3,hgt=2.3+R()*.5;
   L.B(x+s*.4,F+hgt/2,zc,1.8,hgt,len-.08,WH,.5,0);           // body
   L.B(x-s*.52,F+.06,zc,.06,.12,len-.1,DK,.6,0);              // plinth
   L.B(x-s*.51,F+hgt-.25,zc,.03,.05,len-.2,GR,.5,0);          // trim
   L.B(x-s*.51,F+1.55,zc-len*.18,.03,.55,len*.4,DK,.1,11);    // window
   L.B(x-s*.53,F+1.55,zc-len*.18,.02,.04,len*.42,ST,.3,1);
   for(var q=0;q<2;q++){var pz=zc+len*.22-q*.0; if(q)break;
    L.B(x-s*.75,F+.48,pz,.5,.96,.62,[.7,.7,.7],.5,0);         // load port
    L.B(x-s*.75,F+.98,pz,.52,.04,.64,ST,.3,1);
    if(R()<.7){L.B(x-s*.76,F+1.17,pz,.4,.34,.42,[.25,.2,.15],.2,11);L.B(x-s*.76,F+1.36,pz,.2,.04,.2,ST,.3,1)}
    L.B(x-s*.52,F+1.5,pz,.04,.36,.46,DK,.4,0);L.B(x-s*.545,F+1.5,pz,.01,.3,.4,[.9,.85,.7],.5,2,.9);
   }
   for(var v=0;v<6;v++)L.B(x-s*.51,F+.35+v*.07,zc-len*.18,.02,.025,len*.3,GR,.6,0); // vents
   L.B(x-s*.51,F+1.1,zc+len*.02,.02,2.0,.015,GR,.6,0);
   // signal tower
   L.C(x-s*.3,F+hgt+.2,zc+len*.4,.07,.4,ST,.3,1);L.C(x-s*.3,F+hgt+.45,zc+len*.4,.09,.12,[1,.9,.6],.3,2,1.6);
   // overhead ducts
   if(k%2==0)L.B(x+s*.6,F+hgt+.6,zc,.5,1.4,.5,ST,.35,1);
   z-=len+(R()<.2?.8:0);
  }
  // rails
  L.B(s*1.7,top-.45,-25,.22,.1,90,ST,.3,1);L.B(s*1.7,top-.38,-25,.06,.06,90,DK,.5,0);
  for(var z2=10;z2>-60;z2-=3)L.B(s*1.7,top-.2,z2,.05,.45,.05,ST,.3,1);
  for(var n=0;n<6;n++){var zz=-58+n*12+(s>0?5:0),sp=s*1.6;
   L.B(s*1.7,top-.62,zz,.5,.22,.7,WH,.4,0,0,0,sp);L.B(s*1.7,top-.92,zz,.42,.36,.46,[.3,.25,.2],.2,11,0,0,sp);
   L.B(s*1.7,top-.8,zz+.33,.5,.5,.04,WH,.4,0,0,0,sp);L.B(s*1.7,top-.8,zz-.33,.5,.5,.04,WH,.4,0,0,0,sp);
   L.B(s*1.7,top-.62,zz+.36,.3,.04,.02,[1,.8,.4],.4,2,2,0,sp)}
 }
 // wafer stage
 L.B(0,F+.4,.2,1.4,.8,1.8,WH,.4,0);
 L.B(0,-.17,.2,1.44,.06,1.84,ST,.25,1);L.B(0,-.135,.2,1.24,.012,1.64,[.05,.05,.055],.3,1);
 for(var r3=-1;r3<=1;r3+=2){L.B(r3*.45,-.11,.2,.06,.04,1.56,ST,.2,1);for(var k3=0;k3<11;k3++)L.B(r3*.55,-.125,-.55+k3*.15,.05,.01,.02,GR,.5,0)}
 L.B(0,-.1,0,1.0,.03,.14,[.3,.3,.32],.3,1);
 L.C(0,-.06,0,.5,.06,[.25,.25,.27],.3,1);L.C(0,-.02,0,.34,.02,ST,.25,1);
 L.C(0,-.005,0,.3,.01,ST,.2,3);
 for(var c3=0;c3<4;c3++)L.C((c3%2?.67:-.67),-.135,(c3<2?-.67:1.07),.04,.01,DK,.4,0);
 L.state=function(fr){var y=fr.yel;
  return {yel:y,ox:fr.ox,lights:fr.lights,lc:mix3([1.3,1.3,1.3],[1.9,1.2,.12],y),sky:mix3([.7,.73,.78],[.78,.5,.06],y),gnd:mix3([.25,.26,.28],[.2,.11,.01],y),fog:mix3([.85,.88,.92],[1.25,.78,.08],y)}};
 return L}

function wafer(){
 // 1 unit = 40 mm. radius 150mm = 3.75
 var L=mk(Object.assign({},STUDIO,{fov:.6,ss:7,fogD:.03}));
 L.G(-.9,4000,[.62,.64,.67],10,.8);
 L.C(0,-.6,0,6.4,.6,[.3,.31,.33],.3,1);L.C(0,-.86,0,8.6,.08,[.35,.36,.38],.3,1);L.C(0,-.17,0,7.7,.26,[.07,.075,.08],.3,1);
 L.C(0,-.02,0,7.5,.04,ST,.2,3);
 for(var i=0;i<3;i++){var a=i*2.094+.5;L.C(Math.cos(a)*4.08,-.78,Math.sin(a)*4.08,.2,.1,ST,.3,1)}
 L.state=function(fr){return {ox:fr.ox,yel:fr.yel2,sweep:fr.sweep,vr:150}};
 return L}
function die(){
 // 1 unit = 3.2 mm. die 26x22mm = 8.125 x 6.875
 var L=mk(Object.assign({},STUDIO,{fov:.6,ss:8,fogD:.02}));
 L.G(-.25,6000,[.2,.21,.23],13,1.2);
 L.B(0,-.125,0,8.125,.25,6.875,[.3,.3,.32],.3,4);
 // neighbours
 for(var i=-3;i<=3;i++)for(var j=-3;j<=3;j++){if(!i&&!j)continue;L.B(i*8.4,-.125,j*7.15,8.125,.25,6.875,[.3,.3,.32],.3,14)}
 L.state=function(fr){return {ox:fr.ox,sel:fr.sel,vr:110}};
 return L}
function wiring(){seed=21;
 // 1 unit = 0.4 um
 var L=mk(Object.assign({},STUDIO,{fov:.6,ss:9,sc:[0,1.5,0],fogD:.012,ld:[-.5,.8,.45]}));
 L.G(-.6,20000,[.62,.64,.67],13,6);
 var E=3.2;
 L.B(0,-.3,0,E*2,.6,E*2,[.16,.17,.19],.5,0);
 var CU=[.72,.70,.68];
 var cfg=[[32,.06,.08],[24,.08,.1],[16,.12,.16],[10,.2,.26],[6,.36,.4],[4,.55,.55]],y=.05;
 for(var l=0;l<cfg.length;l++){var n=cfg[l][0],wd=cfg[l][1],th=cfg[l][2],pitch=E*2/n,lay=l+1;
  var col=mix3([.42,.44,.48],[.74,.72,.70],l/5);
  for(var i=0;i<n;i++){var o=-E+(i+.5)*pitch,a=-E;
   while(a<E-.2){var len=Math.min(E-a,.6+R()*(2+l*1.2));var c=a+len/2;
    if(R()<(l>3?.7:.86)){ if(l%2)L.B(c,y+th/2,o,len,th,wd,col,.32,7,0,lay);else L.B(o,y+th/2,c,wd,th,len,col,.32,7,0,lay);
     if(l>0&&R()<.6){var vh=.12+l*.03,vp=a+wd+R()*Math.max(0,len-2*wd);if(l%2)L.B(vp,y-vh/2,o,wd*.8,vh,wd*.8,col,.4,1,0,lay);else L.B(o,y-vh/2,vp,wd*.8,vh,wd*.8,col,.4,1,0,lay)}}
    a+=len+wd*.8+R()*.4}}
  y+=th+.15+l*.03}
 L.state=function(fr){return {ex:fr.ex,sel:fr.layer}};
 return L}
function fet(){
 // 1 unit = 16 nm. gate pitch 3 units = 48 nm
 var L=mk(Object.assign({},STUDIO,{fov:.6,ss:10,sc:[0,1,0],fogD:.015,ld:[-.5,.8,.55]}));
 L.G(-1.4,20000,[.62,.64,.67],13,.5);
 L.B(0,-.9,0,13,1.0,9,[.13,.14,.16],.4,0);L.B(0,-.2,0,13,.4,9,[.78,.79,.8],.6,0);
 var GM=[.5,.52,.56];
 for(var r=-1;r<=0;r++){var z=r===0?1.6:-2.2,main=r===0;
  L.B(0,.15,z,12.4,.3,2.2,[.3,.32,.35],.4,0);
  for(var s=0;s<3;s++){var y=.95+s*.8;
   L.B(0,y,z,12,.36,2.0,[.55,.58,.62],.28,main?8:1);
   for(var g=-1;g<=1;g++)L.B(g*3.4,y,z-(main?.3:0),1.25,.5,main?1.7:2.2,[.92,.92,.9],.5,0);}
  for(var e=-2;e<=1;e++){var x=e*3.4+1.7;
   L.B(x,1.75,z,.8,2.5,2.15,[.3,.32,.36],.35,1);
   L.B(x,1.75,z,.95,1.3,2.4,[.3,.32,.36],.35,1);
   if(!main){L.B(x,3.6,z,.6,1.0,1.4,[.8,.8,.8],.25,1)}}
 }
 for(var g2=-1;g2<=1;g2++){var gx=g2*3.4,hot=g2===0;
  // back half full height, front half cut away
  L.B(gx,1.9,-1.55,1.0,3.8,5.3,hot?[.8,.8,.82]:GM,.3,hot?9:1);
  L.B(gx-.62,1.9,-1.55,.2,3.8,5.3,[.9,.9,.88],.6,0);L.B(gx+.62,1.9,-1.55,.2,3.8,5.3,[.9,.9,.88],.6,0);
  L.B(gx,3.95,-1.55,1.44,.3,5.3,[.2,.21,.23],.4,0);
  L.B(gx,.35,2.0,1.0,.7,1.8,hot?[.8,.8,.82]:GM,.3,hot?9:1);
  for(var s2=0;s2<2;s2++)L.B(gx,1.35+s2*.8,1.9,1.0,.3,1.9,hot?[.8,.8,.82]:GM,.3,hot?9:1);
  if(hot)L.B(gx,4.5,-2.4,.6,.8,.9,[.85,.85,.85],.25,1);
 }
 L.state=function(fr){return {on:fr.on}};
 return L}
function bridge(){var L=mk(Object.assign({},STUDIO,{fov:.6,ss:4,far:4000}));L.G(0,200000,[.5,.5,.5],15,1);L.state=function(fr,cam){return {ox:fr.ox,vr:cam.h,on:fr.desat||0}};return L}
return {dieTexture:dieTexture,BLOCKS:BLOCKS,build:function(){return [fab(),wafer(),die(),wiring(),fet(),bridge()]}}})();


var Engine=(function(){
var VS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
layout(location=2) in vec3 iC; layout(location=3) in vec3 iS; layout(location=4) in vec4 iK; layout(location=5) in vec4 iM;
uniform mat4 uVP,uLVP; uniform float uT,uEx,uMirror;
out vec3 vW,vN,vL,vS; flat out vec4 vK,vM;
void main(){
 vec3 c=iC;
 if(iM.z>0.) c.y+=iM.z*uEx;
 if(iM.w!=0.){ c.z=mod(c.z+uT*iM.w+60.,72.)-60.; }
 vec3 w=c+aP*iS;
 vW=w; vN=aN; vL=aP*iS; vS=iS; vK=iK; vM=iM;
 if(uMirror>0.) w.y=2.*uMirror-w.y;
 gl_Position=uVP*vec4(w,1.);
}`;
var SVS=`#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in vec3 iC; layout(location=3) in vec3 iS; layout(location=5) in vec4 iM;
uniform mat4 uLVP; uniform float uEx;
void main(){vec3 c=iC; if(iM.z>0.) c.y+=iM.z*uEx; gl_Position=uLVP*vec4(c+aP*iS,1.);}`;
var SFS=`#version 300 es
precision mediump float; void main(){}`;
var FS=`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vL,vS; flat in vec4 vK,vM;
uniform vec3 uEye,uLd,uLc,uSky,uGnd,uFog,uTint;
uniform float uT,uFogD,uYel,uOx,uSel,uSweep,uOn,uLights,uLvl,uMirror,uAmb,uClip,uGround,uShadowOn,uVar;
uniform vec2 uLight2;
uniform sampler2D uLutW,uLutY,uDie,uRefl;
uniform sampler2DShadow uSh;
uniform mat4 uLVP; uniform vec2 uRes;
out vec4 o;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec3 spec(float l){ // wavelength nm -> linear rgb (approx)
 vec3 c=vec3(exp(-pow((l-605.)/45.,2.))+.25*exp(-pow((l-440.)/25.,2.)),exp(-pow((l-545.)/38.,2.)),exp(-pow((l-455.)/30.,2.)));
 return c;}
vec3 film(float d,float cs){vec2 uv=vec2(clamp(d/800.,0.,1.)*(255./256.)+.5/256.,clamp((1.-cs)/.92,0.,1.)*(23./24.)+.5/24.);
 vec3 a=texture(uLutW,uv).rgb,b=texture(uLutY,uv).rgb;return mix(a*a,b*b,uLvl<.5?0.:uYel);}
vec3 env(vec3 r,float rough){
 float y=r.y; vec3 c=mix(uGnd,uSky,smoothstep(-.25-rough,.35+rough,y));
 // studio softboxes
 float w=.04+rough*.5;
 vec2 q=r.xz/(abs(r.y)+.35);
 float b1=(1.-smoothstep(.25,.25+w,abs(q.x-.55)))*(1.-smoothstep(1.2,1.2+w,abs(q.y)));
 float b2=(1.-smoothstep(.12,.12+w,abs(q.y+.7)))*(1.-smoothstep(1.4,1.4+w,abs(q.x)));
 float b3=(1.-smoothstep(.5,.5+w*2.,abs(q.x+1.1)));
 float up=smoothstep(0.,.2,y);
 c+=uLc*(b1*1.3+b2*.9+b3*.35)*up*(1.-rough*.6);
 float hz=exp(-abs(y-.05)*(10.-rough*7.));
 c*=1.-.35*hz;
 return c;}
float shadow(vec3 w,vec3 n){
 if(uShadowOn<.5) return 1.;
 vec4 p=uLVP*vec4(w+n*.03,1.); vec3 s=p.xyz*.5+.5;
 if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
 float a=0.,t=1.6/2048.;
 for(int i=0;i<4;i++){vec2 k=vec2(i==0||i==3?1.:-1.,i<2?.4:-.4);if(i>1)k=k.yx;a+=texture(uSh,vec3(s.xy+k*t,s.z-.002));}
 return a*.25;}
// antialiased line
float grid(vec2 p,float w){vec2 f=fwidth(p);vec2 g=abs(fract(p-.5)-.5);vec2 l=1.-smoothstep(vec2(w)-f,vec2(w)+f,g);l*=1.-smoothstep(.25,.6,f);return max(l.x,l.y);}
float lines(float p,float w){float f=fwidth(p);float g=abs(fract(p)-.5);float l=1.-smoothstep(w-f,w+f,g);return mix(l,w*2.,smoothstep(.3,.8,f));}
vec3 silicon(vec2 uv,vec2 wp,vec3 n,vec3 v,float mask){
 // uv in die space; die texture: r thickness offset, g grating dir/strength, b block id, a brightness
 vec4 t=texture(uDie,uv);
 float cs=clamp(dot(n,v),.08,1.);
 float d=uOx+(t.r-.5)*95.+(vn(wp*.3+3.)-.5)*uVar+(wp.x*.6+wp.y*.4)*uVar*.22;
 vec3 F=film(d,cs);
 vec3 r=reflect(-v,n);
 // inspection light: broad soft source that follows the pointer
 vec2 q=r.xz-uLight2;
 float key=exp(-dot(q,q)*5.);
 float soft=.55+.45*smoothstep(-.8,.8,q.x*.6-q.y*.5);
 vec3 col=F*(1.5*soft+2.4*key)*(.25+1.05*t.a);
 // grating diffraction: m*lambda = pitch*(sin_i+sin_o) along grating vector
 float g=texelFetch(uDie,ivec2(clamp(uv,0.,.999)*vec2(textureSize(uDie,0))),0).g;float lod=log2(max(fwidth(uv.x)*1040.,1e-4));if(lod>1.5)g=t.g>.1?(t.g>.45?.8:.3):0.;
 if(g>.02){
  vec3 L=normalize(vec3(-uLight2.x*1.6+.35,.55,-uLight2.y*1.6-.75));
  vec2 u=(L+v).xz;
  float dir=step(.5,g); float str=fract(g*2.);
  float along=mix(u.x,u.y,dir), across=mix(u.y,u.x,dir);
  float pitch=1100.+500.*fract(t.r*7.);
  float lam=abs(along)*pitch;
  float lobe=exp(-across*across*2.5);
  vec3 dc=spec(lam)+.6*spec(lam*.5);
  dc*=mix(vec3(1),vec3(1.,.8,0.),uLvl<.5?0.:uYel);
  col+=dc*lobe*(.2+str)*1.3;
 }
 float lum=dot(col,vec3(.3,.6,.1));col=mix(vec3(lum),col,uLvl>1.5?.85:1.1);col=max(col,0.);return col*mask;}
void main(){
 vec3 n=normalize(vN); vec3 v=normalize(uEye-vW);
 int m=int(vM.x+.5);
 vec3 alb=vK.rgb; float rough=vK.a;
 vec3 col;
 if(uMirror>0.&&vW.y<uClip) discard;
 float sh=shadow(vW,n);
 float ndl=max(dot(n,uLd),0.);
 // edge highlight for boxes
 vec3 e=vS*.5-abs(vL);
 float bev=0.;
 if(vM.y<.5){vec3 an=abs(n);float ed=min(min(e.x+an.x*9.,e.y+an.y*9.),e.z+an.z*9.);float bw=min(.035,min(vS.x,min(vS.y,vS.z))*.18);float fw=fwidth(ed);bev=(1.-smoothstep(bw-fw,bw+fw,ed))*(1.-smoothstep(bw,bw*3.,fw));}
 vec3 amb=mix(uGnd,uSky,n.y*.5+.5)*uAmb;
 float lights=1.;
 if(uLvl<.5){lights=clamp((uLights*80.-(vW.z+60.))/8.,0.,1.);lights=mix(.05,1.,lights);}
 if(m==0||m==6){ // diffuse
  col=alb*(amb+uLc*ndl*sh*.9);
  vec3 r=reflect(-v,n);float fr=.04+.5*pow(1.-max(dot(n,v),0.),5.);
  col+=env(r,rough)*fr*(1.-rough)*.8;
  col+=bev*.10*uLc;
  if(m==6){ // emissive accent when selected / gate on
   float k=(abs(vM.z-uSel)<.5&&uSel>0.)?1.:0.;
   col=mix(col,vec3(1.,.55,.02)*(1.+.6*ndl),k*.85);
  }
 }else if(m==1||m==7||m==8){ // metal
  vec3 r=reflect(-v,n);
  float br=vn(vec2(vW.x*2.+vW.z*2.,vW.y*60.))*.5+.75;
  vec3 sp=env(r,rough)*alb;
  vec3 hv=normalize(uLd+v);
  float s=pow(max(dot(n,hv),0.),mix(120.,12.,rough));
  col=sp*(.55+.45*sh)*mix(1.,br,.35)+alb*(amb*.35+uLc*ndl*sh*.45)+uLc*s*sh*alb*1.2;
  col+=bev*.35*uLc*alb;
  if(m==7){ // selected wiring layer
   float k=abs(vM.z-uSel)<.5?1.:0.;
   float pulse=.75+.25*sin(vW.x*2.+vW.z*2.-uT*3.);
   col=mix(col,vec3(1.5,.78,.03)*(.55+.6*ndl*sh+.3)*pulse+bev*.5,k*.9);
  }
  if(m==8){ // channel current
   float fl=.6+.4*sin(vW.x*5.-uT*7.);
   float core=exp(-abs(vW.x)*.25);col=mix(col,vec3(2.0,.95,.03)*fl*(.55+.5*ndl)+bev*.4,uOn*(.6+.35*core));
  }
 }else if(m==2){col=alb*vM.y;}
 else if(m==9){ // gate metal
  vec3 r=reflect(-v,n);
  col=env(r,rough)*alb*(.6+.4*sh)+alb*(amb*.4+uLc*ndl*sh*.5)+bev*.3*uLc;
  col=mix(col,col*vec3(1.5,1.,.35),uOn*.7);
 }
 else if(m==3){ // wafer: vL in local units, radius vS.x*.5
  vec2 p=vL.xz/(vS.x*.5);
  float rr=length(p);
  // notch
  if(length(p-vec2(0.,1.))<.018) discard;
  if(n.y<.5){col=env(reflect(-v,n),.2)*.8;}
  else{
   vec2 mm=p*150.; // millimetres
   vec2 cell=vec2(26.,22.);
   vec2 g=(mm+cell*.5)/cell; vec2 id=floor(g),f=fract(g);
   vec2 far=(abs(id)+.5)*cell; float inside=step(length(far),146.);
   vec2 ed=min(f,1.-f)*cell; float fw=fwidth(mm.x);
   float street=1.-smoothstep(.25-fw,.25+fw,min(ed.x,ed.y));
   vec3 c=silicon(f,p*4.,n,v,1.);
   float cs=clamp(dot(n,v),.08,1.);
   vec3 r=reflect(-v,n);vec2 q=r.xz-uLight2;
   vec3 bare=film(uOx-60.+(vn(p*1.2+3.)-.5)*uVar+(p.x*.6+p.y*.4)*uVar*.88,cs)*(1.1+2.2*exp(-dot(q,q)*5.));
   col=mix(bare,mix(c,bare*.8,street),inside);
   col+=vec3(.5)*smoothstep(.985,1.,rr)*(.4+.6*max(dot(normalize(vec3(p.x,0,p.y)),uLd),0.));
   // process sweep
   if(uSweep>-1.5){float cx=(id.x*cell.x)/150.;float dd=cx-uSweep;float tail=smoothstep(-.6,0.,dd)*step(dd,0.)*inside;float head=step(-.17,dd)*step(dd,0.)*inside;float rim=1.-smoothstep(.4,.9+fw,min(ed.x,ed.y));col=col*(1.+tail*.35)+vec3(1.,.6,.05)*head*rim*1.6;}
  }
 }
 else if(m==4){ // single die
  vec2 f=vL.xz/vS.xz+.5;
  if(n.y<.5){col=env(reflect(-v,n),.3)*.5+alb*.2;}
  else{
   col=silicon(f,vL.xz*.5,n,v,1.);
   float id=floor(texelFetch(uDie,ivec2(clamp(f,0.,.999)*vec2(textureSize(uDie,0))),0).b*255./32.+.5);
   vec2 ed=min(f,1.-f)*vS.xz;
   if(uSel>0.){
    if(abs(id-uSel)<.5){col=col*1.35+vec3(.10,.07,.0);}
    else col*=.5;
   }
  }
 }
 else if(m==14){vec2 f=vL.xz/vS.xz+.5;col=n.y<.5?alb*.3:silicon(f,vL.xz*.5+vW.xz*.1,n,v,1.)*(uSel>0.?.3:.55);}
 else if(m==5){ // fab floor
  vec2 p=vW.xz;
  float tile=grid(p/0.6,.012);
  vec2 hp=fract(p/0.1)-.5;float fw=fwidth(p.x/0.1);
  float hole=mix(1.-smoothstep(.22-fw,.22+fw,length(hp)),.15,smoothstep(.2,.7,fw));
  float lane=step(abs(p.x),1.8);
  vec3 base=alb*(1.-tile*.35)*(1.-hole*.45*lane);
  col=base*(amb+uLc*ndl*sh*.7);
  float stripe=1.-smoothstep(.03,.03+fwidth(p.x)+.001,abs(abs(p.x)-1.95));
  col=mix(col,vec3(.9,.55,.02)*(amb+uLc*.6),stripe);
  vec4 rf=texture(uRefl,gl_FragCoord.xy/uRes);
  float fr=.12+.6*pow(1.-max(dot(n,v),0.),4.);
  col=mix(col,rf.rgb,fr*(1.-hole*.5*lane));
 }
 else if(m==10){ // studio ground with contact falloff
  float r=length(vW.xz-vec2(0.));
  col=alb*(amb*.9+uLc*ndl*mix(.45,1.,sh)*.6);
  float gl=grid(vW.xz*vM.y,.01);
  col*=1.-gl*.07;
 }
 else if(m==11){ // dark glass
  vec3 r=reflect(-v,n);float fr=.08+.8*pow(1.-max(dot(n,v),0.),4.);
  col=alb*amb+env(r,.05)*fr*.9+bev*.2;
 }
 else if(m==12){ // ceiling
  vec2 p=vW.xz/vec2(1.2,.6);
  vec2 id=floor(p),f=fract(p);
  float fr=grid(p,.03);
  float isL=step(mod(id.y,3.),.5);
  float fw=fwidth(p.y);
  float lamp=isL*(1.-smoothstep(.18,.18+fw+.02,abs(f.y-.5)))*step(.06,f.x)*step(f.x,.94);
  lamp=mix(lamp,.12,smoothstep(.4,1.,fw));
  col=alb*(amb*1.1)*(1.-fr*.4)+uLc*lamp*3.2;
 }
 else if(m==13){ // extended chip surface around geometry
  vec2 p=vW.xz;
  float a=lines(p.x*vM.y,.22), b=lines(p.y*vM.y*.25,.2);
  float blk=grid(p*vM.y*.04,.02);
  float hh=h21(floor(p*vM.y*.04));
  vec3 base=alb*(.92+.1*hh)*(1.-.12*mix(a,b,step(.5,hh)))*(1.-blk*.15);
  col=base*(amb+uLc*ndl*sh*.7);
 }
 else if(m==15){ // multi-scale circuit field for long zooms; uVar carries view height
  float lv=log2(uVar/6.)/2.; // octaves of 4x
  float base=floor(lv);float fr=lv-base;
  vec3 acc=vec3(0);float wsum=0.;
  for(int k=0;k<3;k++){float oc=base+float(k)-1.;float s=exp2(oc*2.);vec2 p=vW.xz/s;vec2 id=floor(p);vec2 f=fract(p);
   float hh=h21(mod(id,97.)+oc*3.1);float dir=step(.5,hh);
   float q=mix(f.x,f.y,dir),q2=mix(f.y,f.x,dir);
   float cnt=4.+floor(fract(hh*13.)*3.)*2.;
   float ln=lines(q*cnt,.25);
   float seg=step(.2,h21(vec2(floor(q*cnt),floor(q2*3.))+id));
   float edge=step(.04,min(min(f.x,f.y),min(1.-f.x,1.-f.y)));
   float w=k==0?1.-fr:(k==1?1.:fr);
   vec3 c=film(uOx+(hh-.5)*110.,.8)*1.5;c=mix(vec3(dot(c,vec3(.33))),c,.7);
   acc+=w*c*(.35+.9*ln*seg)*mix(.4,1.,edge);wsum+=w;}
  col=acc/wsum*1.5;
  col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.,1.02,1.05)*.9+.12,uOn);
 }
 else col=alb;
 if(uLvl<.5){if(m!=3)col*=lights;float pr=length(vW.xz);if(m!=3&&vW.y<.1&&vW.y>-.2)col+=vec3(.8,.85,.9)*exp(-pr*pr*6.)*.3;} 
 col*=uTint;
 float dist=length(uEye-vW);
 if(uFogD>0.){float fg=1.-exp(-max(dist-uGround,0.)*uFogD);col=mix(col,uFog*(uLvl<.5?max(lights,min(1.,uLights*4.)):1.),fg);}
 o=vec4(col,1.);
}`;
var QVS=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
var CFS=`#version 300 es
precision highp float;in vec2 uv;uniform sampler2D A,B;uniform float uMix,uFade,uAsp,uT,uBloom;uniform vec2 uC;out vec4 o;
vec3 tm(vec3 x){x=max(x,0.);return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 smp(sampler2D s){vec3 c=texture(s,uv).rgb;
 if(uBloom>0.){vec3 b=textureLod(s,uv,3.).rgb*.5+textureLod(s,uv,5.).rgb*.5;c+=max(b-.9,0.)*uBloom;}
 return c;}
void main(){vec3 c=smp(A);
 if(uMix>0.){vec2 d=(uv-uC)*vec2(uAsp,1.);float r=length(d);
  float k=clamp(uMix*1.8-r*.8*(1.-uMix)-.0,0.,1.);k=smoothstep(0.,1.,k);if(uMix>=1.)k=1.;
  c=mix(c,smp(B),k);}
 vec2 d=uv-.5;c*=1.-dot(d,d)*.35;
 c=tm(c);c=pow(c,vec3(1./2.2));
 c*=uFade;
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)/255.;
 o=vec4(c,1.);}`;

// math
function persp(fy,asp,n,f,ox,oy){var t=1/Math.tan(fy/2);return [t/asp,0,0,0, 0,t,0,0, -ox,-oy,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]}
function ortho(s,n,f){return [1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]}
function sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function norm(a){var l=Math.hypot(a[0],a[1],a[2]);return [a[0]/l,a[1]/l,a[2]/l]}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function look(e,t){var z=norm(sub(e,t)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]}
function mm(a,b){var o=new Float32Array(16);for(var i=0;i<4;i++)for(var j=0;j<4;j++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}

function create(cv){
 var gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
 if(!gl) return null;
 function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x}
 function prog(v,f){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}return {p:p,u:u}}
 var P=prog(VS,FS),S=prog(SVS,SFS),C=prog(QVS,CFS);
 var hdr=!!gl.getExtension('EXT_color_buffer_float');
 var fmt=hdr?gl.RGBA16F:gl.RGBA8;
 function tex(filter){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter||gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
 function lut(y){var t=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,Optics.NW,Optics.NH,0,gl.RGBA,gl.UNSIGNED_BYTE,Optics.lut(y));return t}
 var LW=lut(false),LY=lut(true);
 var D=Scenes.dieTexture();
 var DT=tex(gl.LINEAR_MIPMAP_LINEAR);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,D.w,D.h,0,gl.RGBA,gl.UNSIGNED_BYTE,D.data);gl.generateMipmap(gl.TEXTURE_2D);
 var an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);
 // meshes
 function box(){var v=[],ix=[];var F=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]];F.forEach(function(f,k){var a=f[0],s=f[1],b=(a+1)%3,c=(a+2)%3;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){var p=[0,0,0],n=[0,0,0];p[a]=s*.5;p[b]=q[0]*.5;p[c]=q[1]*.5;n[a]=s;v.push(p[0],p[1],p[2],n[0],n[1],n[2])});var o=k*4;if(s>0)ix.push(o,o+1,o+2,o,o+2,o+3);else ix.push(o,o+2,o+1,o,o+3,o+2)});return mesh(v,ix)}
 function cyl(N){var v=[],ix=[];for(var i=0;i<=N;i++){var a=i/N*Math.PI*2,x=Math.cos(a),z=Math.sin(a);v.push(x*.5,-.5,z*.5,x,0,z,x*.5,.5,z*.5,x,0,z);if(i<N){var o=i*2;ix.push(o,o+1,o+2,o+1,o+3,o+2)}}
  [1,-1].forEach(function(s){var o=v.length/6;v.push(0,s*.5,0,0,s,0);for(var i=0;i<=N;i++){var a=i/N*Math.PI*2;v.push(Math.cos(a)*.5,s*.5,Math.sin(a)*.5,0,s,0);if(i<N){if(s>0)ix.push(o,o+2+i,o+1+i);else ix.push(o,o+1+i,o+2+i)}}});return mesh(v,ix)}
 function mesh(v,ix){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);var e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);return {b:b,e:e,n:ix.length}}
 var M={box:box(),cyl:cyl(128)};
 function batch(m,arr){var vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  var ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
  [[2,3,0],[3,3,3],[4,4,6],[5,4,10]].forEach(function(a){gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[1],gl.FLOAT,false,56,a[2]*4);gl.vertexAttribDivisor(a[0],1)});
  gl.bindVertexArray(null);return {vao:vao,n:m.n,c:arr.length/14}}
 function target(w,h,depth,mips){var t=tex(mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,fmt,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);if(mips)gl.generateMipmap(gl.TEXTURE_2D);
  var f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);var r=null;
  if(depth){r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r)}
  return {t:t,f:f,r:r,w:w,h:h}}
 function free(t){if(!t)return;gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f);if(t.r)gl.deleteRenderbuffer(t.r)}
 var SM=2048,samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
 var levels=Scenes.build().map(function(L){
  L.b=[];if(L.box.length)L.b.push(batch(M.box,L.box));if(L.cyl.length)L.b.push(batch(M.cyl,L.cyl));
  L.g=L.ground.length?[batch(M.box,L.ground)]:[];
  var ld=norm(L.ld);L.ld=ld;var c=L.sc||[0,0,0],s=L.ss;
  var e=[c[0]+ld[0]*s*2,c[1]+ld[1]*s*2,c[2]+ld[2]*s*2];L.lvp=mm(ortho(s,s*.2,s*4.5),look(e,c));
  var t=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SM,SM,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  var f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  L.st=t;L.sf=f;L.sex=-1;return L});
 function draw(bs){for(var i=0;i<bs.length;i++){gl.bindVertexArray(bs[i].vao);gl.drawElementsInstanced(gl.TRIANGLES,bs[i].n,gl.UNSIGNED_SHORT,0,bs[i].c)}}
 var W=0,H=0,TA,TB,TR,ms,bloom=true;
 function resize(w,h){if(w===W&&h===H)return;W=w;H=h;cv.width=w;cv.height=h;free(TA);free(TB);free(TR);TA=target(w,h,true,true);TB=target(w,h,true,true);TR=target(w>>1,h>>1,true,false);
  if(ms){gl.deleteFramebuffer(ms.f);gl.deleteRenderbuffer(ms.c);gl.deleteRenderbuffer(ms.d)}
  ms={f:gl.createFramebuffer(),c:gl.createRenderbuffer(),d:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f);
  gl.bindRenderbuffer(gl.RENDERBUFFER,ms.c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ms.c);
  gl.bindRenderbuffer(gl.RENDERBUFFER,ms.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,ms.d);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)samples=0;}
 function bindT(i,t,loc){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,i)}
 function camera(i,cam,fr){var L=levels[i];var fy=L.fov,d=cam.h/2/Math.tan(fy/2);
  var cp=Math.cos(cam.pitch);var e=[cam.t[0]+d*cp*Math.sin(cam.yaw),cam.t[1]+d*Math.sin(cam.pitch),cam.t[2]+d*cp*Math.cos(cam.yaw)];
  var near=Math.max(d*.02,.002),far=d*4+ (L.far||60);
  return {e:e,d:d,vp:mm(persp(fy,W/H,near,far,fr.cx,fr.cy),look(e,cam.t))}}
 function renderLevel(i,cam,fr,T){
  var L=levels[i],u=P.u,st=L.state(fr,cam);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  var ex=st.ex||0;
  if(L.sex!==ex){L.sex=ex;gl.bindFramebuffer(gl.FRAMEBUFFER,L.sf);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(S.p);gl.uniformMatrix4fv(S.u.uLVP,false,L.lvp);gl.uniform1f(S.u.uEx,ex);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);draw(L.b);gl.disable(gl.POLYGON_OFFSET_FILL)}
  var c=camera(i,cam,fr);L.cam=c;
  gl.useProgram(P.p);
  var f1=function(n,v){if(u[n])gl.uniform1f(u[n],v)},f3=function(n,v){if(u[n])gl.uniform3fv(u[n],v)};
  gl.uniformMatrix4fv(u.uVP,false,c.vp);gl.uniformMatrix4fv(u.uLVP,false,L.lvp);
  f3('uEye',c.e);f3('uLd',L.ld);f3('uLc',st.lc||L.lc);f3('uSky',st.sky||L.sky);f3('uGnd',st.gnd||L.gnd);f3('uFog',st.fog||L.fog);f3('uTint',st.tint||[1,1,1]);
  f1('uT',fr.t);f1('uFogD',L.fogD||0);f1('uGround',(L.fogD&&i>0)?c.d:0);if(i>0&&L.fogD)f1('uFogD',L.fogD*Math.min(1,25/c.d));f1('uYel',st.yel||0);f1('uOx',st.ox||300);f1('uSel',st.sel||0);f1('uSweep',st.sweep===undefined?-9:st.sweep);f1('uOn',st.on||0);f1('uLights',st.lights===undefined?1:st.lights);
  f1('uLvl',i);f1('uAmb',L.amb||1);f1('uEx',ex);f1('uShadowOn',1);f1('uVar',st.vr||40);f1('uClip',.02);
  gl.uniform2f(u.uLight2,fr.lx,fr.ly);gl.uniform2f(u.uRes,W,H);
  bindT(0,LW,u.uLutW);bindT(1,LY,u.uLutY);bindT(2,DT,u.uDie);bindT(4,L.st,u.uSh);
  var bg=st.fog||L.fog,lk=st.lights===undefined?1:Math.max(.06,st.lights);
  gl.clearColor(bg[0]*lk,bg[1]*lk,bg[2]*lk,1);
  bindT(3,LW,u.uRefl);
  if(L.mirror){gl.bindFramebuffer(gl.FRAMEBUFFER,TR.f);gl.viewport(0,0,TR.w,TR.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);f1('uMirror',.001);draw(L.b)}
  f1('uMirror',0);bindT(3,TR.t,u.uRefl);
  gl.bindFramebuffer(gl.FRAMEBUFFER,samples?ms.f:T.f);gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  draw(L.b);draw(L.g);
  if(samples){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
  if(bloom){gl.bindTexture(gl.TEXTURE_2D,T.t);gl.generateMipmap(gl.TEXTURE_2D)}
  else{gl.bindTexture(gl.TEXTURE_2D,T.t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)}
 }
 var qv=gl.createVertexArray();
 function frame(fr){
  renderLevel(fr.a,fr.ca,fr,TA);if(fr.mix>0)renderLevel(fr.b,fr.cb,fr,TB);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.useProgram(C.p);gl.bindVertexArray(qv);
  bindT(0,TA.t,C.u.A);bindT(1,TB.t,C.u.B);gl.uniform1f(C.u.uMix,fr.mix);gl.uniform1f(C.u.uFade,fr.fade);gl.uniform1f(C.u.uAsp,W/H);gl.uniform1f(C.u.uBloom,bloom&&hdr?.35:0);gl.uniform2f(C.u.uC,.5+fr.cx/2,.5+fr.cy/2);
  gl.drawArrays(gl.TRIANGLES,0,3)}
 function project(i,p){var c=levels[i].cam;if(!c)return null;var m=c.vp;var x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return [(x/w*.5+.5),(1-(y/w*.5+.5))]}
 return {resize:resize,frame:frame,levels:levels,project:project,camera:camera,setBloom:function(b){bloom=b},gl:gl}}
return {create:create}})();


var Zoom=(function(){
// h: view height in metres at the stop; u: metres per scene unit
var S=[
 {h:1.6,u:1,t:[0,.12,0],a:[0,0,0],yaw:.28,pitch:.22,hand:.6},
 {h:.45,u:.04,t:[0,0,0],a:[0,0,0],yaw:.15,pitch:.85,hand:.5},
 {h:.036,u:.0032,t:[0,0,0],a:[.6,0,-1.9],yaw:.12,pitch:1.05,hand:.3},
 {h:4.5e-6,u:4e-7,t:[0,1.3,0],a:[.1,.2,.3],yaw:.65,pitch:.5,hand:.5},
 {h:2e-7,u:1.6e-8,t:[0,1.4,0],a:[0,1.4,0],yaw:.5,pitch:.45}];
S.forEach(function(s){s.L=Math.log10(s.h)});
function ss(a,b,x){x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
function lp(a,b,t){return a+(b-a)*t}
function l3(a,b,t){return [lp(a[0],b[0],t),lp(a[1],b[1],t),lp(a[2],b[2],t)]}
function cam(i,L,fit,px,py){var s=S[i],h=Math.pow(10,L)/s.u*fit;
 var c={h:h,t:s.t.slice(),yaw:s.yaw+px*.12,pitch:s.pitch+py*.05};
 if(L<s.L&&i<4){var n=S[i+1],f=(s.L-L)/(s.L-n.L),k=ss(0,s.hand+.12,f);if(i===2){k=ss(0,.25,f);c.t=l3(s.t,s.a,k);return c}c.t=l3(s.t,s.a,k);c.yaw=lp(c.yaw,n.yaw+px*.12,k);c.pitch=lp(c.pitch,n.pitch+py*.05,k)}
 if(L>s.L&&i>0){c.t=s.t.slice()}
 return c}
function bcam(L,fit,px,py,f){var a=S[2],b=S[3],k=ss(.2,.85,f);return {h:Math.pow(10,L)/1e-5*fit,t:[0,0,0],yaw:lp(a.yaw,b.yaw,k)+px*.12,pitch:lp(a.pitch,b.pitch,k)+py*.05}}
function pair(fr,a,ca,b,cb,m){if(m>=1){fr.a=b;fr.ca=cb;fr.mix=0}else{fr.a=a;fr.ca=ca;fr.b=b;fr.cb=cb;fr.mix=m}return fr}
function at(L,fr,fit,px,py){
 var i=0;while(i<3&&L<S[i+1].L)i++;
 var s=S[i],n=S[i+1],f=(s.L-L)/(s.L-n.L),w=Math.min(.12,.22/(s.L-n.L));
 if(i===2){var din=s.L-L,dout=L-n.L;fr.desat=ss(-3.2,-4.6,L);
  if(f<.5)return pair(fr,2,cam(2,L,fit,px,py),5,bcam(L,fit,px,py,f),ss(.75,1.15,din));
  return pair(fr,5,bcam(L,fit,px,py,f),3,cam(3,L,fit,px,py),ss(.75,.4,dout))}
 if(i===3){w=.16}
 var m=ss(s.hand-w,s.hand+w,f);
 if(m>=1){fr.a=i+1;fr.ca=cam(i+1,L,fit,px,py);fr.mix=0}
 else{fr.a=i;fr.ca=cam(i,L,fit,px,py);fr.mix=m;if(m>0){fr.b=i+1;fr.cb=cam(i+1,L,fit,px,py)}}
 return fr}
return {S:S,at:at,cam:cam,ss:ss,lp:lp}})();


(function(){
var $=function(s){return document.querySelector(s)},$$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var Q=new URLSearchParams(location.search),CAP=Q.has('capture');
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var S=Zoom.S,ids=['fab','wafer','die','wiring','transistor'];
var st={i:0,L:S[0].L,tw:null,t:0,intro:-1,paused:RM,px:0,py:0,tx:0,ty:0,yel:1,yelT:1,yel2:0,yel2T:0,on:1,onT:1,ex:.27,exT:.27,ox:320,oxT:320,sel:0,layer:0,layerPin:5,sweep:0,m:{T:673,P:50,F:100,S:60}};
var fr={cx:0,cy:0,fade:1};
var E=null;
try{if(!Q.has('nogl'))E=Engine.create($('#gl'))}catch(e){E=null;if(CAP||Q.has('debug'))console.error(e)}
var stage=$('#stage'),W=1,H=1,fit=1,qual=1,dirty=true;

// model from simulation.py
function rate(T,P,F){return 0.02*F*Math.exp(-0.5/(8.617e-5*T))*Math.sqrt(P/100)}
function thick(T,P,F,t){return rate(T,P,F)*0.3*t}
function sig(v){return v>=100?v.toFixed(0):v>=10?v.toFixed(1):v.toPrecision(3)}
function len(nm){var u=[['nm',1],['pm',1e-3],['fm',1e-6],['am',1e-9]];for(var i=0;i<u.length;i++)if(nm>=u[i][1]||i==3)return sig(nm/u[i][1])+' '+u[i][0]}
function fill(el){el.style.setProperty('--p',(el.value-el.min)/(el.max-el.min)*100+'%')}
var U={T:' K',P:' Pa',F:' sccm',S:' s'};
function syncM(){var m=st.m;for(var k in U){var el=$('#'+k);el.value=m[k];fill(el);$('#o-'+k).textContent=m[k]+U[k]}
 var r=rate(m.T,m.P,m.F);st.r=r;$('#rate').textContent=len(r)+'/s';$('#thick').textContent=len(thick(m.T,m.P,m.F,m.S));
 var mx=rate(800,m.P,m.F),d='';for(var i=0;i<=50;i++){var T=300+i*10;d+=(i?'L':'M')+(i*6.8).toFixed(1)+' '+(62-rate(T,m.P,m.F)/mx*58).toFixed(1)}
 $('#curve').setAttribute('d',d);$('#area').setAttribute('d',d+'L340 64L0 64Z');var x=(m.T-300)/500*340;$('#mark').setAttribute('x1',x);$('#mark').setAttribute('x2',x)}
var hint=$('#solved').textContent;
Object.keys(U).forEach(function(k){$('#'+k).addEventListener('input',function(e){st.m[k]=+e.target.value;syncM()})});
$('#reset').onclick=function(){st.m={T:673,P:50,F:100,S:60};$('#solved').textContent=hint;syncM()};
// same objective as optimize.py, solved in closed form
function solveT(nm,P,F,t){var k=nm/(t*0.3*0.02*F*Math.sqrt(P/100));return -0.5/(8.617e-5*Math.log(k))}
$('#solve').onclick=function(){var v=parseFloat($('#target').value),m=st.m,o=$('#solved');
 if(!(v>0)){o.textContent='Enter a target above 0 pm.';return}
 var T=solveT(v/1000,m.P,m.F,m.S);
 if(!(T>=300&&T<=800)){o.textContent='Out of range at these settings. The model covers '+len(thick(300,m.P,m.F,m.S))+' to '+len(thick(800,m.P,m.F,m.S))+'.';return}
 m.T=Math.round(T);syncM();o.textContent='Needs '+T.toFixed(1)+' K. Set to '+m.T+' K.'};
$('#target').addEventListener('keydown',function(e){if(e.key==='Enter')$('#solve').click()});
syncM();
var g=[];for(var d=0;d<=700;d+=20)g.push(Optics.css(d));$('#strip').style.background='linear-gradient(90deg,'+g.join(',')+')';
function syncO(){var el=$('#O');st.oxT=+el.value;fill(el);$('#o-O').textContent=el.value+' nm';var x=$('#X');st.exT=x.value/100*.6;fill(x);$('#o-X').textContent=x.value+'%'}
$('#O').addEventListener('input',syncO);$('#X').addEventListener('input',syncO);syncO();st.ex=st.exT;

function tog(id,fn){var b=$(id);b.onclick=function(){var v=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',v);fn(v,b);dirty=true};return b}
tog('#lightA',function(v){st.yelT=v?0:1});tog('#lightB',function(v){st.yel2T=v?1:0});
tog('#gate',function(v,b){st.onT=v?1:0;b.textContent=v?'Gate on':'Gate off'});
var pb=tog('#pause',function(v,b){st.paused=v;b.textContent=v?'Play motion':'Pause motion'});
if(RM){pb.setAttribute('aria-pressed','true');pb.textContent='Play motion'}

var marks=Scenes.BLOCKS.map(function(b,i){var s=document.createElement('span');s.textContent=i+1;$('#marks').appendChild(s);return {el:s,p:[((b[0]+b[2])/2-.5)*8.125,0,((b[1]+b[3])/2-.5)*6.875]}});
function setField(f){st.sel=f;$$('[data-f]').forEach(function(b){b.setAttribute('aria-pressed',+b.dataset.f===f)});marks.forEach(function(m,i){m.el.classList.toggle('on',i+1===f)});dirty=true}
$$('[data-f]').forEach(function(b){b.onclick=function(){var f=+b.dataset.f;setField(st.sel===f?0:f)}});
function setLayer(l){st.layer=l;dirty=true}
$$('[data-l]').forEach(function(a){var l=+a.dataset.l;a.onmouseenter=a.onfocus=function(){setLayer(l)};a.onmouseleave=a.onblur=function(){setLayer(st.layerPin)}});
st.layer=st.layerPin;

function fmt(m){var u=[[1,'m'],[1e-3,'mm'],[1e-6,'µm'],[1e-9,'nm']];for(var i=0;i<4;i++)if(m>=u[i][0]*.9995||i==3){var v=m/u[i][0];return (v>=99.95?v.toFixed(0):v>=9.995?(+v.toFixed(1)).toString():(+v.toFixed(2)).toString())+' '+u[i][1]}}
function nice(m){var e=Math.pow(10,Math.floor(Math.log10(m))),f=m/e;return (f>=5?5:f>=2?2:1)*e}

function layout(){W=stage.clientWidth;H=stage.clientHeight;var mob=innerWidth<960;
 var freeW=mob?W:W-$('#dock').offsetWidth-40;
 fr.cx=mob?0:(freeW/W-1);fr.cy=mob?-.02:.03;
 fit=mob?Math.max(1,1.2*H/W):1;
 if(E){var dpr=CAP?(+Q.get('dpr')||1):Math.min(devicePixelRatio||1,mob?1.5:1.75);var sc=dpr*qual;var px=W*H*sc*sc;if(!CAP&&px>3.2e6)sc*=Math.sqrt(3.2e6/px);E.resize(Math.round(W*sc),Math.round(H*sc))}
 dirty=true}
function show(i){st.i=i;$$('section').forEach(function(s,k){s.hidden=k!==i;if(k===i)s.scrollTop=0});
 $$('#ruler button').forEach(function(b,k){if(k===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
 $$('[data-for]').forEach(function(b){b.hidden=+b.dataset.for!==i});
 if(!E){$('#fb').src='assets/fb-'+i+'.jpg'}
 if(!CAP)try{history.replaceState(null,'','#'+ids[i])}catch(e){}}
function go(i,instant){i=Math.max(0,Math.min(4,i));if(st.intro>=0)endIntro();show(i);
 var to=S[i].L;if(instant||RM||!E){st.L=to;st.tw=null}else if(to!==st.L){var dist=Math.abs(to-st.L);st.tw={a:st.L,b:to,t:0,d:Math.min(3.6,1.3+dist*.42)}}
 dirty=true;if(!E)readout()}
$$('[data-go]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();go(+b.dataset.go)})});
function pos(L){for(var i=0;i<4;i++)if(L>=S[i+1].L)return i+(S[i].L-L)/(S[i].L-S[i+1].L);return 4}
var lastTxt='';
function readout(){var m=Math.pow(10,st.L)*fit,txt=fmt(m);if(txt!==lastTxt){lastTxt=txt;$('#scale').textContent=txt;$('#iscale').textContent=txt}
 var ppm=H/m,n=nice((innerWidth<960?70:100)/ppm);$('#bar').style.width=(n*ppm).toFixed(1)+'px';$('#barl').textContent=fmt(n);
 $('#prog').style.transform='scaleX('+((pos(st.L)+1)/5)+')'}

var ID=8;
function endIntro(){st.intro=-1;document.body.classList.remove('intro');$('#intro').hidden=true;st.L=S[0].L;st.on=st.onT;layout()}
$('#skipi').onclick=endIntro;
function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function appr(a,b,k){return Math.abs(b-a)<1e-3?b:a+(b-a)*k}
function step(dt,draw){
 var k=RM?1:1-Math.exp(-dt*7),moving=false;
 [['yel','yelT'],['yel2','yel2T'],['on','onT'],['ex','exT'],['ox','oxT'],['px','tx'],['py','ty']].forEach(function(p){if(st[p[0]]!==st[p[1]]){st[p[0]]=appr(st[p[0]],st[p[1]],k);moving=true}});
 if(!st.paused){st.t+=dt;var sp=.12+.5*Math.min(1,Math.max(0,(Math.log10(st.r)+7)/5));st.sweep=(st.sweep+dt*sp)%3.2;moving=true}
 fr.lights=1;fr.fade=1;
 if(st.intro>=0){st.intro+=dt;moving=true;var t=st.intro;
  // travel in stop space so each level gets similar screen time
  var x=Math.min(1,Math.max(0,(t-1.0)/5.8)),q=4*(1-(.5-.5*Math.cos(x*3.14159265)));
  var j=Math.min(3,Math.floor(q)),qq=q-j;qq=qq-.07*Math.sin(qq*6.2832);st.L=S[j].L+(S[j+1].L-S[j].L)*qq;
  fr.fade=Math.min(1,t/.6);st.on=Zoom.ss(.4,.9,t);
  var c=1-Zoom.ss(6.2,7.6,t);fr.icx=c;
  if(t>=ID)endIntro()}
 else if(st.tw){var w=st.tw;w.t+=dt;var e=Math.min(1,w.t/w.d);st.L=w.a+(w.b-w.a)*ease(e);if(e>=1){st.L=w.b;st.tw=null}moving=true}
 if(!moving&&!dirty)return;
 readout();
 if(!E||draw===false)return;dirty=false;
 var cx=fr.cx,cy=fr.cy,f=fit;
 if(st.intro>=0){fr.cx=cx*(1-fr.icx);fr.cy=cy*(1-fr.icx);f=fit+(Math.max(1,1.15*H/W)-fit)*fr.icx;fr.lights=Zoom.ss(5.6,7.4,st.intro)*.999+.0;if(st.intro>7.4)fr.lights=1}
 fr.t=st.t;fr.yel=st.yel;fr.yel2=st.yel2;fr.on=st.on;fr.ex=Math.round(st.ex*200)/200;fr.ox=st.ox;fr.sel=st.sel;fr.layer=st.intro>=0?0:st.layer;
 fr.sweep=st.intro>=0||st.i!==1?-9:st.sweep-1.4;
 fr.lx=.15+Math.sin(st.t*.35)*.25+st.px*.5;fr.ly=.35+Math.cos(st.t*.27)*.12-st.py*.4;
 Zoom.at(st.L,fr,f,st.px,st.py);
 if(st.intro>=0){var sp2=(1-st.intro/ID)*.5;fr.ca.yaw+=sp2;if(fr.cb&&fr.mix>0)fr.cb.yaw+=sp2}
 E.frame(fr);fr.cx=cx;fr.cy=cy;
 var vis=fr.a===2&&!st.tw&&st.intro<0&&st.i===2;$('#marks').style.display=vis?'block':'none';
 if(vis)marks.forEach(function(m){var p=E.project(2,m.p);m.el.style.transform='translate('+(p[0]*W).toFixed(1)+'px,'+(p[1]*H).toFixed(1)+'px)'});
}
stage.addEventListener('pointermove',function(e){if(e.pointerType!=='mouse'||RM)return;var r=stage.getBoundingClientRect();st.tx=(e.clientX/r.width-.5)*2;st.ty=(e.clientY/r.height-.5)*2});
stage.addEventListener('click',function(e){if(st.i!==2||!E)return;var best=0,bd=90;marks.forEach(function(m,i){var p=E.project(2,m.p),d=Math.hypot(p[0]*W-e.clientX,p[1]*H-e.clientY);if(d<bd){bd=d;best=i+1}});setField(best===st.sel?0:best)});
var acc=0,lock=0;
stage.addEventListener('wheel',function(e){if(e.ctrlKey)return;e.preventDefault();var n=performance.now();if(n<lock){lock=Math.max(lock,n+150);return}acc+=e.deltaY;if(Math.abs(acc)>40){go(st.i+(acc>0?1:-1));acc=0;lock=n+900}},{passive:false});
addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(st.intro>=0){if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();endIntro()}return}
 if(e.target.tagName==='INPUT')return;
 var m=/^Digit([1-5])$/.exec(e.code);if(m){go(m[1]-1);return}
 if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();go(st.i+1)}
 if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();go(st.i-1)}
 if(e.key==='Escape')go(0)});
document.querySelector('.skip').addEventListener('click',function(e){e.preventDefault();var t=document.querySelector(this.getAttribute('href'));if(!t.hasAttribute('tabindex'))t.tabIndex=-1;t.focus()});
addEventListener('hashchange',function(){var i=ids.indexOf(location.hash.slice(1));if(i>=0&&i!==st.i)go(i)});
addEventListener('resize',layout);
function fallback(){E=null;document.body.classList.add('nogl');$('#gl').hidden=true;$('#fb').hidden=false;if(st.intro>=0)endIntro();go(st.i,true)}
$('#gl').addEventListener('webglcontextlost',function(e){e.preventDefault();fallback()});
var h0=ids.indexOf(location.hash.slice(1));
if(!E)fallback();
if(E&&!RM&&h0<1&&!Q.has('skip')){st.intro=0;st.L=S[4].L;document.body.classList.add('intro');$('#intro').hidden=false}
layout();go0();function go0(){if(st.intro>=0)show(0);else go(Math.max(0,h0),true)}
window.APP={st:st,go:go,step:step,syncM:syncM,syncO:syncO,setField:setField,setLayer:setLayer,rate:rate,solveT:solveT,endIntro:endIntro,q:function(){return qual},dirty:function(){dirty=true}};
if(CAP||!E)return;
var last=performance.now(),slow=0,cnt=0,sum=0;
function loop(n){requestAnimationFrame(loop);if(!E)return;var dt=Math.min(.25,Math.max(0,(n-last)/1000));var raw=(n-last)/1000;last=n;
 if((!st.paused||st.tw)&&raw<1){cnt++;sum+=raw;if(cnt>=40||(sum>1.5&&cnt>=4)){var avg=sum/cnt;cnt=0;sum=0;if(avg>1/32&&qual>.5){qual=Math.max(.5,qual-(avg>.08?.25:.15));if(qual<.7)E.setBloom(false);layout()}}}
 step(dt)}
requestAnimationFrame(loop);
})();
