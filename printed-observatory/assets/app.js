
const GLX = (() => {
const PI=Math.PI, TAU=PI*2;
// ---------- math ----------
const v3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}};
function qAxis(ax,an){const s=Math.sin(an/2);return[ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(an/2)]}
function qMul(a,b){return[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
function qSlerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];let s=1;if(d<0){d=-d;s=-1}
 let k0=1-t,k1=t;if(d<0.9995){const th=Math.acos(d),sn=Math.sin(th);k0=Math.sin((1-t)*th)/sn;k1=Math.sin(t*th)/sn}
 const q=[a[0]*k0+b[0]*k1*s,a[1]*k0+b[1]*k1*s,a[2]*k0+b[2]*k1*s,a[3]*k0+b[3]*k1*s];const l=Math.hypot(...q);return q.map(x=>x/l)}
const qX=a=>qAxis([1,0,0],a),qY=a=>qAxis([0,1,0],a),qZ=a=>qAxis([0,0,1],a),QI=[0,0,0,1];
function m4(q,p,s){const[x,y,z,w]=q;const sx=s[0],sy=s[1],sz=s[2];
 return new Float32Array([(1-2*(y*y+z*z))*sx,(2*(x*y+z*w))*sx,(2*(x*z-y*w))*sx,0,(2*(x*y-z*w))*sy,(1-2*(x*x+z*z))*sy,(2*(y*z+x*w))*sy,0,(2*(x*z+y*w))*sz,(2*(y*z-x*w))*sz,(1-2*(x*x+y*y))*sz,0,p[0],p[1],p[2],1])}
function mmul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
function lookAt(e,c,u){const z=v3.norm(v3.sub(e,c)),x=v3.norm(v3.cross(u,z)),y=v3.cross(z,x);
 return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-v3.dot(x,e),-v3.dot(y,e),-v3.dot(z,e),1])}
function persp(f,asp,n,fa,ox,oy){return new Float32Array([f/asp,0,0,0,0,f,0,0,-ox,-oy,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0])}
function ortho(r,n,f){return new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
function xform(m,p){return[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14],m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15]]}

// ---------- geometry ----------
// stride 12: pos3 nrm3 uv2 ext4
function Geo(){return{v:[],i:[]}}
function vert(g,p,n,u,w,e){g.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,w,e?e[0]:0,e?e[1]:0,e?e[2]:0,e?e[3]:0);return g.v.length/12-1}
function quad(g,a,b,c,d){g.i.push(a,b,c,a,c,d)}
// lathe around Y. profile: list of [r,y] segments, each segment flat. uv.x = angle 0..1, uv.y across segment, ext.w = segment kind
function lathe(g,prof,seg,kinds,a0=0,a1=1){
 for(let k=0;k<prof.length-1;k++){const[r0,y0]=prof[k],[r1,y1]=prof[k+1];const dr=r1-r0,dy=y1-y0,l=Math.hypot(dr,dy)||1;
  const nr=dy/l,ny=-dr/l;const kind=kinds?kinds[k]:0;let prev=-1;
  for(let s=0;s<=seg;s++){const t=a0+(a1-a0)*s/seg,c=Math.cos(t*TAU),sn=Math.sin(t*TAU);
   const i0=vert(g,[r0*c,y0,r0*sn],[nr*c,ny,nr*sn],t,0,[0,0,0,kind]);vert(g,[r1*c,y1,r1*sn],[nr*c,ny,nr*sn],t,1,[0,0,0,kind]);
   if(prev>=0)quad(g,prev,prev+1,i0+1,i0);prev=i0}}}
// ring with chamfered rectangular section. w radial, h axial
function ring(R,w,h,kind=1,seg=160){const g=Geo();const a=w/2,b=h/2,c=Math.min(a,b)*0.28;
 const P=[[R-a+c,-b],[R+a-c,-b],[R+a,-b+c],[R+a,b-c],[R+a-c,b],[R-a+c,b],[R-a,b-c],[R-a,-b+c],[R-a+c,-b]];
 const face=w>=h?[kind,0,0,0,kind,0,0,0]:[0,0,kind,0,0,0,kind,0];
 lathe(g,P,seg,face);return g}
function cyl(r,y0,y1,seg=96,kind=0){const g=Geo();lathe(g,[[0,y0],[r,y0],[r,y1],[0,y1]],seg,[kind,0,kind]);return g}
function sphere(r,nu=64,nv=40){const g=Geo();for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const th=j/nv*PI,ph=i/nu*TAU;const n=[Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];vert(g,v3.mul(n,r),n,i/nu,j/nv)}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;quad(g,a,a+1,a+nu+2,a+nu+1)}return g}
function merge(dst,src,off){const base=dst.v.length/12;for(let k=0;k<src.v.length;k+=12){for(let m=0;m<12;m++)dst.v.push(src.v[k+m]+(m<3?off[m]:0))}for(const i of src.i)dst.i.push(i+base)}
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
// Goldberg shell
function shell(R,freq){const t=(1+Math.sqrt(5))/2;const V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v3.norm);
 const F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 const map=new Map();const key=p=>p.map(x=>Math.round(x*1e4)).join(',');
 const add=(p,c)=>{const k=key(p);if(!map.has(k))map.set(k,{p,c:[]});map.get(k).c.push(c)};
 for(const f of F){const[A,B,C]=f.map(i=>V[i]);const pt=(i,j)=>v3.norm(v3.add(v3.add(v3.mul(A,1-(i+j)/freq),v3.mul(B,i/freq)),v3.mul(C,j/freq)));
  const tri=(a,b,c)=>{const m=v3.norm(v3.add(v3.add(a,b),c));add(a,m);add(b,m);add(c,m)};
  for(let i=0;i<freq;i++)for(let j=0;j<freq-i;j++){tri(pt(i,j),pt(i+1,j),pt(i,j+1));if(i+j<freq-1)tri(pt(i+1,j),pt(i+1,j+1),pt(i,j+1))}}
 const g=Geo();
 for(const{p,c}of map.values()){const up=Math.abs(p[1])<.9?[0,1,0]:[1,0,0];const tx=v3.norm(v3.cross(up,p)),ty=v3.cross(p,tx);
  c.sort((a,b)=>Math.atan2(v3.dot(a,ty),v3.dot(a,tx))-Math.atan2(v3.dot(b,ty),v3.dot(b,tx)));
  const ctr=v3.mul(p,R),e=[ctr[0],ctr[1],ctr[2],rnd()];
  const at=(q,k,r)=>v3.mul(v3.norm(v3.add(v3.mul(p,1-k),v3.mul(q,k))),r);
  const n=c.length;
  const band=(k0,r0,k1,r1,u0,u1)=>{for(let i=0;i<n;i++){const a=c[i],b=c[(i+1)%n];const A0=at(a,k0,r0),B0=at(b,k0,r0),B1=at(b,k1,r1),A1=at(a,k1,r1);
   let nn=v3.norm(v3.cross(v3.sub(B0,A0),v3.sub(A1,A0)));const out=v3.sub(v3.mul(v3.add(A1,B1),.5),ctr);if(v3.dot(nn,v3.add(out,v3.mul(p,0.02)))<0)nn=v3.mul(nn,-1);
   const uv=q=>[v3.dot(q,tx),v3.dot(q,ty)];
   const i0=vert(g,A0,nn,...uv(A0),e);vert(g,B0,nn,...uv(B0),e);vert(g,B1,nn,...uv(B1),e);vert(g,A1,nn,...uv(A1),e);quad(g,i0,i0+1,i0+2,i0+3)}};
  const cap=(k,r,s)=>{const uv=q=>[v3.dot(q,tx),v3.dot(q,ty)];const nn=v3.mul(p,s);const c0=vert(g,v3.mul(p,r),nn,0,0,e);const i0=g.v.length/12;
   for(let i=0;i<n;i++){const q=at(c[i],k,r);vert(g,q,nn,...uv(q),e)}for(let i=0;i<n;i++)g.i.push(c0,i0+i,i0+(i+1)%n)};
  cap(0.80,R+0.012,1);band(0.80,R+0.012,0.93,R-0.006);band(0.93,R-0.006,0.93,R-0.05);cap(0.93,R-0.05,-1);
 }
 g.count=map.size;return g}

// ---------- shaders ----------
const VS='#version 300 es\nprecision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aE;'+
'uniform mat4 uM,uVP;uniform vec3 uShell;uniform float uTime;out vec3 vW;out vec3 vN;out vec2 vU;out float vK;out vec3 vL;'+
'void main(){vec3 p=aP;vec3 n=aN;if(uShell.z>0.5){vec3 c=aE.xyz;vec3 d=normalize(c);float s=aE.w;'+
'float fly=clamp(uShell.y*1.6-s*0.6,0.,1.);fly=1.-pow(1.-fly,3.);float o=uShell.x*(0.55+0.9*s)+(1.-fly)*(1.2+1.6*s);'+
'float wave=0.5+0.5*sin(uTime*1.2-d.y*4.+s);o+=uShell.x*0.25*wave;vec3 q=(p-c)*mix(0.2,1.,fly);'+
'float an=(1.-fly)*5.+uShell.x*0.8*(s-.5);vec3 ax=normalize(cross(d,vec3(.3,1.,.2)));float cs=cos(an),sn=sin(an);'+
'q=q*cs+cross(ax,q)*sn+ax*dot(ax,q)*(1.-cs);n=n*cs+cross(ax,n)*sn+ax*dot(ax,n)*(1.-cs);p=c+d*o+q;}'+
'vL=aP;vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(uM)*n);vU=aU;vK=aE.w;gl_Position=uVP*w;}';
const FSD='#version 300 es\nprecision highp float;in vec2 vU;uniform float uSweep;void main(){if(vU.x>uSweep)discard;}';
const FS='#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vW;in vec3 vN;in vec2 vU;in float vK;in vec3 vL;'+
'uniform vec3 uEye,uL;uniform mat4 uLVP;uniform sampler2DShadow uSh;uniform vec4 uMat;uniform float uSweep,uPx;uniform int uType;'+
'layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;'+
'float line(float x,float w){float f=abs(fract(x)-.5);float aa=max(fwidth(x),1e-4);float l=1.-smoothstep(w*.5-aa*.6,w*.5+aa*.6,f);return mix(w,l,clamp((w+0.0)/aa*2.,0.,1.)*step(0.002,w));}'+
'float shadow(vec3 p,vec3 n){vec4 c=uLVP*vec4(p+n*0.02,1.);vec3 s=c.xyz*.5+.5;s.z-=0.004;float a=0.;float o=1.5/1024.;'+
'a+=texture(uSh,s);a+=texture(uSh,s+vec3(o,o,0));a+=texture(uSh,s+vec3(-o,o,0));a+=texture(uSh,s+vec3(o,-o,0));a+=texture(uSh,s+vec3(-o,-o,0));return a/5.;}'+
'void main(){if(vU.x>uSweep)discard;vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);if(dot(n,V)<0.)n=-n;'+
'float dif=max(dot(n,uL),0.);float sh=shadow(vW,n);float lit=dif*mix(0.25,1.,sh);'+
'vec3 H=normalize(uL+V);float spec=pow(max(dot(n,H),0.),40.);float rim=1.-max(dot(n,V),0.);'+
'float bounce=0.5+0.5*dot(n,normalize(vec3(.6,-.5,.4)));'+
'float dark=clamp(0.92-lit*1.05-bounce*0.22-spec*0.8+rim*0.25+uMat.y,0.,1.);'+
'float mark=0.;float hc,hc2;'+
'if(uType==0){float ang=vU.x;hc=vU.y*uMat.z+0.;hc2=ang*uMat.w;'+
' if(vK>0.5&&vK<1.5){float t=ang*120.;float f=abs(fract(t)-.5);float aa=min(fwidth(t),.25);float big=step(mod(floor(t),5.),.5);float len=mix(.32,.62,big);'+
'  mark=(1.-smoothstep(.07,.07+aa,f))*(1.-smoothstep(len,len+.04,vU.y));mark=max(mark,line(vU.y*1.+.5-0.0,.0));}'+
' if(vK>1.5){float t=ang*28.;float f=abs(fract(t)-.5);float aa=min(fwidth(t),.1);mark=(1.-smoothstep(.46-aa,.46,f));mark=1.-mark;float t2=ang*140.;mark=max(mark,(1.-smoothstep(.12,.12+min(fwidth(t2),.3),abs(fract(t2)-.5)))*step(vU.y,.18));}'+
'}else if(uType==1){hc=vU.y*46.;hc2=vU.x*70.;}'+
'else if(uType==2){hc=vU.y*80.;hc2=(vU.x+vU.y)*60.;}'+
'else{float r=length(vL.xz);hc=vK>0.5?vL.x*34.:vU.x*160.;hc2=vL.z*34.;if(vK>0.5){vec2 g=abs(fract(vL.xz*7.)-.5);float aa=fwidth(vL.x*7.);mark=(1.-smoothstep(.03,.03+aa,.5-max(g.x,g.y)))*.55*step(r,uMat.z*.9);}}'+
'float w=smoothstep(0.22,1.0,dark)*0.9;float e=line(hc*.7,w);float x2=line(hc2*.8,smoothstep(.7,1.,dark)*.5);e=max(e,x2);'+
'float acc=uMat.x;if(acc>0.5){dark=clamp(0.78+0.22*lit-0.0,0.,1.);e=clamp(1.-(1.-lit)*0.0,0.,1.);float sh2=0.;e=1.-sh2;dark=1.-smoothstep(.4,1.,1.-lit)*.45;}'+
'o0=vec4(dark,e,mark,acc>0.5?1.:0.5);'+
'float z=clamp((length(uEye-vW)-2.)/14.,0.,.9999)*255.;o1=vec4(n.x*.5+.5,n.y*.5+.5,floor(z)/255.,fract(z));}';
const VQ='#version 300 es\nout vec2 vT;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vT=p;gl_Position=vec4(p*2.-1.,0,1);}';
const FP='#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec2 vT;out vec4 o;'+
'uniform sampler2D t0,t1,tG;uniform sampler2DShadow uSh;uniform mat4 uLVP;uniform vec2 uRes,uOff,uC,uShift;uniform float uF,uDpr,uInk,uAcc,uGround,uGy,uWipe,uModeA,uModeB,uTime,uR;uniform vec3 uEye,uRx,uRy,uRz,uPaper,uInkC,uBlue;uniform vec4 uLens;'+
'float dz(vec4 s){return (s.b*255.+s.a)/255.*14.;}'+
'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}'+
'float edge(vec2 uv){vec2 px=vec2(max(1.,uDpr*0.85))/uRes;vec4 c=texture(t1,uv);float a=texture(t0,uv).a;float z=dz(c);float e=0.;'+
' for(int i=0;i<4;i++){vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);vec2 q=uv+d*px;vec4 s=texture(t1,q);float b=texture(t0,q).a;'+
'  if((a>0.)!=(b>0.)){e=1.;break;}if(a>0.){float dd=abs(dz(s)-z);e=max(e,smoothstep(.035,.07,dd));e=max(e,smoothstep(.16,.3,length(s.rg-c.rg))*.85);if(a!=b)e=max(e,.8);}}return e;}'+
'float dots(vec2 p,float v,float sz,float an){float c=cos(an),s=sin(an);vec2 q=mat2(c,-s,s,c)*p/sz;vec2 f=fract(q)-.5;float r=sqrt(clamp(v,0.,1.))*0.72;float aa=0.9/sz;return (1.-smoothstep(r-aa,r+aa,length(f)))*step(.02,v);}'+
// returns vec3(ink, blue, cover)
'vec3 shade(vec2 fc,float mode){vec2 uv=fc/uRes;vec2 uvb=(fc-uOff)/uRes;'+
' if(mode>1.5){vec2 cs=vec2(6.,9.)*uDpr;vec2 cell=floor(fc/cs);vec2 cc=(cell+.5)*cs;vec2 cu=cc/uRes;vec4 g=texture(t0,cu);'+
'  vec4 l=texture(t0,(cc-vec2(cs.x*.5,0))/uRes),r=texture(t0,(cc+vec2(cs.x*.5,0))/uRes),d=texture(t0,(cc-vec2(0,cs.y*.5))/uRes),u=texture(t0,(cc+vec2(0,cs.y*.5))/uRes);'+
'  float cov=(step(.1,g.a)*2.+step(.1,l.a)+step(.1,r.a)+step(.1,d.a)+step(.1,u.a))/6.;if(cov<.2)return vec3(0);'+
'  vec4 best=g.a>0.?g:(l.a>0.?l:(r.a>0.?r:(d.a>0.?d:u)));float acc=step(.75,best.a);float v=acc>0.5?best.r*.8:.18+best.r*.75+best.b*.4;'+
'  float gi=floor(clamp(v,0.,.999)*10.);'+
'  if(cov<.8){float gx=step(.1,r.a)-step(.1,l.a),gy=step(.1,u.a)-step(.1,d.a);gi=gx==0.&&gy!=0.?10.:(gy==0.&&gx!=0.?11.:(gx*gy>0.?13.:12.));}'+
'  vec2 f=fract(fc/cs);float m=clamp(texture(tG,vec2((gi+f.x)/14.,1.-f.y)).r*1.5,0.,1.)*uInk;return vec3(m*(1.-acc),m*acc*uAcc,1.);}'+
' vec4 g=texture(t0,uv);vec4 gb=texture(t0,uvb);float e=edge(uv);float cov=step(.1,g.a);float acc=step(.75,g.a);'+
' float ink=0.,bl=0.;'+
' if(cov>0.&&acc<.5){ink=mode<.5?max(g.g,g.b):max(dots(fc,g.r*1.05,4.2*uDpr,.785),g.b*.9);}'+
' if(gb.a>.75){bl=mode<.5?gb.g:dots(fc,gb.r,4.2*uDpr,.26);bl*=1.-gb.b*.85;bl*=uAcc;}'+
' ink*=uInk;ink=max(ink,e);return vec3(ink,bl,max(cov,e));}'+
'void main(){vec2 fc=gl_FragCoord.xy;'+
' float wd=length(fc-uC)/(uRes.y);float mode=wd<uWipe?uModeB:uModeA;'+
' if(uLens.w>0.01&&length(fc-uLens.xy)<uLens.z*uLens.w)mode=2.;'+
' vec3 s=shade(fc,mode);'+
' float gr=0.;if(uGround>0.&&s.z<.99){vec2 nd=(fc/uRes)*2.-1.-uShift;vec3 rd=normalize(uRx*nd.x*(uRes.x/uRes.y)/uF+uRy*nd.y/uF-uRz);'+
'  if(rd.y<-.001){float t=(uGy-uEye.y)/rd.y;vec3 p=uEye+rd*t;float fall=1.-smoothstep(.7,1.6,length(p.xz-vec2(.35,-.3)));'+
'   if(fall>0.){vec3 q=(uLVP*vec4(p,1.)).xyz*.5+.5;float a=0.;for(int i=0;i<8;i++){float an=float(i)*2.4;float rr=.012*sqrt((float(i)+.5)/8.);a+=1.-texture(uSh,vec3(q.xy+vec2(cos(an),sin(an))*rr,q.z));}a/=8.;'+
'   float ao=(1.-smoothstep(.0,1.3,length(p.xz)))*.35;fall*=1.-smoothstep(uR*.95,uR*1.3,length(fc-uC));gr=dots(fc,(a*.5+ao)*fall*uGround,4.*uDpr,.4);}}}'+
' float ring=0.;if(uWipe>0.&&uWipe<3.)ring=1.-smoothstep(0.,1.5*uDpr,abs(wd-uWipe)*uRes.y);'+
' if(uLens.w>0.01)ring=max(ring,(1.-smoothstep(.5*uDpr,1.5*uDpr,abs(length(fc-uLens.xy)-uLens.z*uLens.w)))*uLens.w);'+
' float n=(hash(floor(fc))-.5)*.035;'+
' vec3 col=uPaper+n;col=mix(col,uBlue,s.y*.96);col=mix(col,uInkC,s.x*.97);'+
' float alpha=s.z;vec3 outc=col*alpha;'+
' float ga=gr*.4*(1.-alpha);outc+=uInkC*ga;alpha+=ga;'+
' outc=mix(outc,uBlue,ring);alpha=max(alpha,ring);'+
' o=vec4(outc,alpha);}';

function hex(h){return[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)}
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=t=>{t=clamp(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2};
const eout=t=>1-Math.pow(1-clamp(t),4);
const seg=(t,a,b)=>clamp((t-a)/(b-a));

function create(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,powerPreference:'high-performance'});
 if(!gl)return null;
 function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const nm=gl.getActiveUniform(p,i).name;U[nm]=gl.getUniformLocation(p,nm)}return{p,U}}
 const P=prog(VS,FS),PD=prog(VS,FSD),PP=prog(VQ,FP);
 function mesh(g){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.v),gl.STATIC_DRAW);
  [[3,0],[3,3],[2,6],[4,8]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,o*4)});
  const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(g.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:g.i.length}}
 function tex(w,h,depth){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  if(depth)gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);else gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
  const f=depth?gl.LINEAR:gl.NEAREST;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
 const SM=1024;const shT=tex(SM,SM,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 const shF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 // glyph atlas
 const glyphs='.:-=+*xo#@-|/\\';const gc=document.createElement('canvas');gc.width=14*32;gc.height=50;const gx=gc.getContext('2d');gx.fillStyle='#000';gx.fillRect(0,0,gc.width,50);gx.fillStyle='#fff';gx.font='900 44px "Geist Mono",monospace';gx.textAlign='center';gx.textBaseline='middle';
 [...glyphs].forEach((c,i)=>gx.fillText(c,i*32+16,27));
 const gT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,gT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,gc);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const emptyVao=gl.createVertexArray();
 let W=0,H=0,fb,t0,t1,rb;
 function resize(w,h){if(w===W&&h===H)return;W=canvas.width=w;H=canvas.height=h;if(fb){gl.deleteFramebuffer(fb);gl.deleteTexture(t0);gl.deleteTexture(t1);gl.deleteRenderbuffer(rb)}
  t0=tex(w,h);t1=tex(w,h);rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
  fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t0,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,t1,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])}

 // ---------- parts ----------
 const OBL=23.44*PI/180, TILT=qZ(-0.42);
 const parts=[];
 const add=(name,g,o)=>{const p=Object.assign({name,m:mesh(g),type:0,acc:0,bias:0,hz:6,hz2:200,spin:0,R:1},o);parts.push(p);return p};
 const tr=Math.cos(OBL)*1.0, ty=Math.sin(OBL)*1.0;
 add('meridian',ring(1.36,0.11,0.035,1,200),{R:1.36,hz:9});
 add('horizon',ring(1.27,0.12,0.03,1,200),{R:1.27,hz:9});
 add('equator',ring(1.0,0.025,0.07,1),{R:1.0,hz:6,spin:1});
 add('tropicN',ring(tr,0.022,0.04,0),{R:tr,hz:4,spin:1});
 add('tropicS',ring(tr,0.022,0.04,0),{R:tr,hz:4,spin:1});
 add('colureA',ring(1.0,0.022,0.05,0),{R:1.0,hz:5,spin:1});
 add('colureB',ring(1.0,0.022,0.05,0),{R:1.0,hz:5,spin:1});
 add('polarN',ring(ty,0.018,0.03,0,96),{R:ty,hz:3,spin:1});
 add('polarS',ring(ty,0.018,0.03,0,96),{R:ty,hz:3,spin:1});
 add('ecliptic',ring(1.03,0.025,0.17,2,200),{R:1.03,hz:12,acc:1,spin:1});
 const ax=Geo();lathe(ax,[[0,0.5],[0.016,0.5],[0.016,1.36],[0,1.36]],16);lathe(ax,[[0,-1.36],[0.016,-1.36],[0.016,-0.5],[0,-0.5]],16);lathe(ax,[[0,1.40],[0.05,1.44],[0.05,1.47],[0,1.56]],24);lathe(ax,[[0,-1.50],[0.04,-1.45],[0,-1.40]],24);
 add('axis',ax,{hz:40,hz2:20,spin:1});
 const sh=shell(0.54,2);add('shell',sh,{type:2});
 add('core',sphere(0.44),{type:1,acc:1});
 const bodies=Geo();for(let i=0;i<7;i++){const a=i/28*TAU;merge(bodies,sphere(0.042,20,12),[Math.cos(a)*1.03,0.14,Math.sin(a)*1.03])}
 add('bodies',bodies,{type:1,spin:1,bias:.2});
 add('wafer',cyl(0.95,-0.5,0.5,128,1),{type:3,hz:0.95});
 add('film',cyl(0.93,0,1,128,1),{type:3,hz:0.93,acc:1});
 const byName=Object.fromEntries(parts.map(p=>[p.name,p]));

 const pose=(q=QI,p=[0,0,0],s=1)=>({q,p,s:typeof s==='number'?[s,s,s]:s});
 const rot=(q,v)=>{const m=m4(q,[0,0,0],[1,1,1]);return xform(m,v).slice(0,3)};
 const HIDE=0.0001;
 function layout(view,S){
  const L={};const sp=qY(S.spin);const T=qMul(TILT,sp);
  const ecl=qMul(T,qX(OBL));
  const base={meridian:pose(qX(PI/2)),horizon:pose(qY(0.3)),equator:pose(T),tropicN:pose(T,rot(T,[0,ty,0])),tropicS:pose(T,rot(T,[0,-ty,0])),
   colureA:pose(qMul(T,qX(PI/2))),colureB:pose(qMul(T,qZ(PI/2))),polarN:pose(T,rot(T,[0,tr,0])),polarS:pose(T,rot(T,[0,-tr,0])),
   ecliptic:pose(ecl),axis:pose(T),shell:pose(qMul(TILT,qY(-S.spin*1.6))),core:pose(qY(S.spin)),bodies:pose(qMul(ecl,qY(-S.spin*2.2))),
   wafer:pose(QI,[0,0,0],[HIDE,HIDE,HIDE]),film:pose(QI,[0,0,0],[HIDE,HIDE,HIDE])};
  Object.assign(L,base);L._open=0.05;
  const order=['meridian','horizon','ecliptic','equator','colureA','colureB','tropicN','tropicS','polarN','polarS'];
  if(view==='flat'){order.forEach((n,i)=>{const r=1.36-i*0.085;L[n]=pose(qMul(qX(PI/2),qY(i*0.7)),[0,0,-i*0.01],[r/byName[n].R,1,r/byName[n].R])});
   L.axis=pose(QI,[0,0,0],[1,HIDE,1]);L.core=pose(QI,[0,0,0],HIDE);L.bodies=pose(QI,[0,0,0],HIDE)}
  if(view==='work'){
   const up=['polarN','tropicN','colureA','horizon'],dn=['equator','colureB','ecliptic','tropicS','polarS','meridian'];
   const lift=S.film;
   up.forEach((n,i)=>{const r=[0.42,0.62,0.82,1.02][i];L[n]=pose(qY(S.spin*(i%2?1:-1)*(1+i*.2)),[0,1.12-i*0.2+lift,0],[r/byName[n].R,1.2,r/byName[n].R])});
   dn.forEach((n,i)=>{const r=[0.98,0.86,0.98,0.72,0.5,1.22][i];const y=[-0.5,-0.68,-0.88,-1.08,-1.24,-1.24][i];L[n]=pose(qY(-S.spin*(i%2?1:-1)),[0,y,0],[r/byName[n].R,n==='ecliptic'?0.45:1.2,r/byName[n].R])});
   L.wafer=pose(qY(S.spin*.5),[0,-0.2,0],[1,0.12,1]);L.film=pose(qY(S.spin*.5),[0,-0.14,0],[1,Math.max(0.012,S.film),1]);
   L.axis=pose(QI,[0,0,0],[1,HIDE,1]);L.shell=pose(QI,[0,-0.1,0],HIDE);L.core=pose(QI,[0,-0.1,0],HIDE);L.bodies=pose(QI,[0,0,0],HIDE)}
  if(view==='study'){const k=1.0;L._open=0.22;
   L.meridian=pose(qMul(qY(0.5),qX(PI/2)),[0,0,0],1.08);L.horizon=pose(qY(S.spin*.3),[0,-0.55,0],1.05);
   L.equator=pose(T,[0,0,0],1.12);L.tropicN=pose(T,rot(T,[0,ty+0.42,0]));L.tropicS=pose(T,rot(T,[0,-ty-0.42,0]));
   L.polarN=pose(T,rot(T,[0,tr+0.3,0]),HIDE);L.polarS=pose(T,rot(T,[0,-tr-0.3,0]),HIDE);
   L.colureA=pose(qMul(T,qX(PI/2)),[0,0,0],1.2);L.colureB=pose(qMul(qY(-S.spin),qZ(1.1)),[0,0,0],0.86);
   L.ecliptic=pose(ecl,[0,0,0],1.3);L.bodies=pose(qMul(ecl,qY(-S.spin*2.2)),[0,0,0],1.3);L.axis=pose(T,[0,0,0],[1,HIDE,1]);L.core=pose(qY(S.spin),[0,0,0],0.9)}
  if(view==='contact'){const keep=['meridian','horizon','ecliptic','equator','colureA','tropicN'];order.forEach(n=>L[n]=pose(qX(PI/2),[0,0,-0.3],HIDE));keep.forEach((n,i)=>{const r=[1.36,1.2,1.08,0.98,0.86,0.74][i];const wob=qMul(qX(0.10*Math.sin(S.spin*2+i)),qZ(0.10*Math.cos(S.spin*1.7+i*.8)));
    L[n]=pose(qMul(wob,qMul(qX(PI/2),qY(S.spin*(i%2?1.5:-1.2)+i))),[0,0,0.3-i*0.1],[r/byName[n].R,1,r/byName[n].R])});
   L.axis=pose(qX(PI/2),[0,0,0],[1,HIDE,1]);L.shell=pose(qY(S.spin),[0,0,0],0.95);L.core=pose(QI,[0,0,0],0.95);L._open=0.06;
   L.bodies=pose(qMul(qX(PI/2),qY(S.spin*1.5)),[0,0,0.1],1.08)}
  return L}
 const mix=(a,b,t)=>({q:qSlerp(a.q,b.q,t),p:a.p.map((x,i)=>x+(b.p[i]-x)*t),s:a.s.map((x,i)=>x+(b.s[i]-x)*t)});
 const S={t:0,intro:0,spin:0,yaw:0.35,pitch:0.32,tyaw:0.35,tpitch:0.32,view:'index',from:null,tr:1,open:0,topen:0,film:0.08,tfilm:0.08,
  cx:0.6,cy:0.5,rad:0.35,tcx:0.6,tcy:0.5,trad:0.35,lx:0,ly:0,tlx:0,tly:0,modeA:0,modeB:0,wipe:9,dpr:1,paused:false,lens:[0,0,0,0],tlens:0,cur:null};
 const CAM={index:[0.35,0.30],work:[0.35,0.36],study:[0.6,0.26],contact:[0,0.06]};
 let VP=null,eye=[0,0,8];
 function go(v,instant){if(v===S.view&&!instant)return;S.from=S.cur;S.view=v;S.tr=instant?1:0;S.tyaw=CAM[v][0]+Math.round((S.yaw-CAM[v][0])/TAU)*TAU;S.tpitch=CAM[v][1];S.topen=0;if(instant){S.yaw=S.tyaw;S.pitch=S.tpitch}}
 function mode(m){if(m===S.modeB)return;S.modeA=S.modeB;S.modeB=m;S.wipe=0}
 function update(dt){
  S.t+=dt;S.intro+=dt;if(!S.paused)S.spin+=dt*0.12;
  const k=1-Math.exp(-dt*5),k2=1-Math.exp(-dt*4);
  S.yaw+=(S.tyaw-S.yaw)*k;S.pitch+=(S.tpitch-S.pitch)*k;S.open+=(S.topen-S.open)*k2;S.film+=(S.tfilm-S.film)*k;
  S.cx+=(S.tcx-S.cx)*k2;S.cy+=(S.tcy-S.cy)*k2;S.rad+=(S.trad-S.rad)*k2;S.lx+=(S.tlx-S.lx)*k2;S.ly+=(S.tly-S.ly)*k2;
  S.lens[3]+=(S.tlens-S.lens[3])*k*1.5;
  S.tr=Math.min(1,S.tr+dt/1.6);if(S.wipe<9){S.wipe+=dt*1.1;if(S.wipe>2.5){S.wipe=9;S.modeA=S.modeB}}}
 function snap(){S.cx=S.tcx;S.cy=S.tcy;S.rad=S.trad;S.yaw=S.tyaw;S.pitch=S.tpitch;S.film=S.tfilm;S.open=S.topen}
 function render(){
  const I=S.intro;const target=layout(S.view,S);let cur={};
  const flat=I<4.2?layout('flat',S):null;
  parts.forEach((p,i)=>{let c=target[p.name];
   if(S.from&&S.tr<1)c=mix(S.from[p.name],c,ease(seg(S.tr,i*0.018,0.72+i*0.018)));
   if(flat){const d=i*0.07;c=mix(flat[p.name],c,ease(seg(I,1.5+d,3.2+d)))}
   cur[p.name]=c});
  cur._open=S.from&&S.tr<1?S.from._open+(target._open-S.from._open)*ease(S.tr):target._open;S.cur=cur;
  const camK=ease(seg(I,1.4,3.8));
  const yaw=S.yaw*camK-Math.sin(camK*PI)*0.9+S.lx*0.08,pitch=S.pitch*camK+S.ly*0.05;const dist=9;
  eye=[Math.sin(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist];
  const V=lookAt(eye,[0,0,0],[0,1,0]);
  const f=S.rad*2*dist/1.45*(0.9+0.1*camK);const ox=S.cx*2-1,oy=1-S.cy*2;
  VP=mmul(persp(f,W/H,2,20,ox,oy),V);
  const L=v3.norm([-0.5+S.lx*0.45,1.0+S.ly*0.25,0.45]);
  const LVP=mmul(ortho(2.4,1,14),lookAt(v3.mul(L,7),[0,0,0],[0,0,-1]));
  const fly=seg(I,1.7,3.9);
  const draw=(pr,vp,depthOnly)=>{gl.useProgram(pr.p);const U=pr.U;gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform1f(U.uTime,S.t);
   if(!depthOnly){gl.uniform3fv(U.uEye,eye);gl.uniform3fv(U.uL,L);gl.uniformMatrix4fv(U.uLVP,false,LVP);gl.uniform1i(U.uSh,0)}
   parts.forEach((p,i)=>{const c=cur[p.name];if(c.s[1]<0.002||c.s[0]<0.002)return;if(p.name==='shell'&&fly<=0)return;
    gl.uniformMatrix4fv(U.uM,false,m4(c.q,c.p,c.s));
    gl.uniform3f(U.uShell,cur._open+S.open*0.3,fly,p.name==='shell'?1:0);
    gl.uniform1f(U.uSweep,p.type===0&&p.name!=='axis'&&I<2.5?ease(seg(I,0.5+i*0.07,1.5+i*0.07))*1.001:2);
    if(!depthOnly){gl.uniform4f(U.uMat,p.acc,p.bias,p.hz,p.hz2);gl.uniform1i(U.uType,p.type)}
    gl.bindVertexArray(p.m.vao);gl.drawElements(gl.TRIANGLES,p.m.n,gl.UNSIGNED_INT,0)})};
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);draw(PD,LVP,true);
  gl.bindTexture(gl.TEXTURE_2D,shT);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);draw(P,VP,false);
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(PP.p);const U=PP.U;
  [[t0,'t0'],[t1,'t1'],[gT,'tG']].forEach(([t,n],i)=>{gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(U[n],i+1)});gl.uniform1i(U.uSh,0);
  gl.uniformMatrix4fv(U.uLVP,false,LVP);gl.uniform2f(U.uRes,W,H);
  const reg=1-eout(seg(I,3.3,4.8));const kick=S.tr<1?Math.sin(S.tr*PI)*5:0;
  gl.uniform2f(U.uOff,(reg*26+kick+0.8)*S.dpr,(-reg*14-kick*0.5-0.6)*S.dpr);
  gl.uniform2f(U.uC,S.cx*W,(1-S.cy)*H);gl.uniform2f(U.uShift,ox,oy);gl.uniform1f(U.uF,f);gl.uniform1f(U.uR,S.rad*H);gl.uniform1f(U.uDpr,S.dpr);
  gl.uniform1f(U.uInk,ease(seg(I,2.3,3.8)));gl.uniform1f(U.uAcc,eout(seg(I,3.2,3.8)));
  gl.uniform1f(U.uGround,ease(seg(I,3,4.5))*clamp((pitch-.1)*5));gl.uniform1f(U.uGy,-1.5);
  gl.uniform1f(U.uWipe,S.wipe);gl.uniform1f(U.uModeA,S.modeA);gl.uniform1f(U.uModeB,S.modeB);
  gl.uniform3fv(U.uEye,eye);gl.uniform3f(U.uRx,V[0],V[4],V[8]);gl.uniform3f(U.uRy,V[1],V[5],V[9]);gl.uniform3f(U.uRz,V[2],V[6],V[10]);
  gl.uniform3fv(U.uPaper,hex('#E9E7E0'));gl.uniform3fv(U.uInkC,hex('#121316'));gl.uniform3fv(U.uBlue,hex('#2638E2'));
  gl.uniform4f(U.uLens,S.lens[0]*S.dpr,H-S.lens[1]*S.dpr,S.lens[2]*S.dpr,S.lens[3]);
  gl.bindVertexArray(emptyVao);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);
 }
 function project(name,local){if(!VP||!S.cur)return null;const c=S.cur[name];const w=xform(mmul(VP,m4(c.q,c.p,c.s)),local);return[(w[0]/w[3]*.5+.5)*W/S.dpr,(.5-w[1]/w[3]*.5)*H/S.dpr]}
 return{S,resize,update,render,go,mode,snap,project,plates:sh.count};
}
return{create,clamp,ease,eout,seg};
})();


(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const Q=new URLSearchParams(location.search),CAP=Q.has('capture');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const VIEWS=['index','work','study','contact'];
const {clamp,ease,eout,seg}=GLX;
const glc=$('#gl'),ov=$('#ov'),ox=ov.getContext('2d');
let G=null;try{G=GLX.create(glc)}catch(e){G=null}
if(!G)document.documentElement.classList.add('nogl');
glc.addEventListener('webglcontextlost',e=>{e.preventDefault();G=null;document.documentElement.classList.add('nogl');ov.style.display='none';endIntro();vt=9;animateUI()});
const desk=matchMedia('(min-width:1100px) and (min-height:640px)');
let view='index',vt=0,clock=0,intro=true,quality=1,cw=1,ch=1,dirty=true;

// ---------- model ----------
const D={T:673,P:50,F:100,S:60},M={...D},U={T:'K',P:'Pa',F:'sccm',S:'s'};
const rate=(T,P,F)=>0.02*F*Math.exp(-0.5/(8.617e-5*T))*Math.sqrt(P/100);
const dep=(T,P,F,S)=>rate(T,P,F)*0.3*S;
function fmt(nm,suf){const pre=[[1,'nm'],[1e-3,'pm'],[1e-6,'fm'],[1e-9,'am']];for(const[k,u]of pre)if(nm>=k*0.9995)return[+(nm/k).toPrecision(3)+'',u+suf];return[nm.toExponential(1),'nm'+suf]}
function fill(el){el.style.setProperty('--p',(el.value-el.min)/(el.max-el.min)*100+'%')}
function fit(c){const r=c.getBoundingClientRect();if(!r.width)return null;const d=Math.min(devicePixelRatio||1,2);const w=Math.round(r.width*d),h=Math.round(r.height*d);if(c.width!==w||c.height!==h){c.width=w;c.height=h}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,r.width,r.height);return[x,r.width,r.height]}
function chart(c,full){const f=fit(c);if(!f)return;const[x,w,h]=f;const L=full?44:4,B=full?18:4,T=6,R=8;
 const lo=Math.log10(rate(300,M.P,M.F)),hi=Math.log10(rate(800,M.P,M.F));
 const X=t=>L+(t-300)/500*(w-L-R),Y=r=>T+(1-(Math.log10(r)-lo)/(hi-lo))*(h-T-B);
 x.font='500 10.5px "Geist Mono",monospace';x.fillStyle='#55575E';x.strokeStyle='rgba(18,19,22,.15)';x.lineWidth=1;
 if(full){for(let e=Math.ceil(lo/2)*2;e<=hi-0.6;e+=2){const y=Math.round(Y(10**e))+.5;x.beginPath();x.moveTo(L,y);x.lineTo(w-R,y);x.stroke();x.textAlign='right';x.fillText('1e'+e,L-6,y+4)}
  x.textAlign='center';[300,400,500,600,700,800].forEach(t=>{x.textAlign=t===300?'left':t===800?'right':'center';x.fillText(t===800?'800 K':t,X(t),h-3)});x.textAlign='right';x.fillText('nm/s, log scale',w-R-4,h-B-6);x.textAlign='left'}
 x.beginPath();for(let t=300;t<=800;t+=10)x.lineTo(X(t),Y(rate(t,M.P,M.F)));x.strokeStyle='#121316';x.lineWidth=1.6;x.stroke();
 x.lineTo(X(800),h-B);x.lineTo(X(300),h-B);x.closePath();x.fillStyle='rgba(38,56,226,.10)';x.fill();
 const px=X(M.T),py=Y(rate(M.T,M.P,M.F));x.setLineDash([3,3]);x.strokeStyle='#2638E2';x.lineWidth=1;x.beginPath();x.moveTo(px,py);x.lineTo(px,h-B);x.stroke();x.setLineDash([]);
 x.fillStyle='#2638E2';x.fillRect(px-5,py-5,10,10)}
function sync(){for(const k in M){const el=$('#'+k);el.value=M[k];fill(el);$('#'+k+'o').textContent=M[k]+' '+U[k]}
 const mt=$('#m-T');mt.value=M.T;fill(mt);$('#m-To').textContent=M.T+' K';
 const r=rate(M.T,M.P,M.F),d=dep(M.T,M.P,M.F,M.S);const[a,au]=fmt(r,'/s'),[b,bu]=fmt(d,'');
 $('#rate').textContent=a;$('#rateu').textContent=au;$('#dep').textContent=b;$('#depu').textContent=bu;
 $('#m-rate').textContent=a;$('#m-rate').nextElementSibling.textContent=au+' etch rate';
 $('#chart').setAttribute('aria-label','Etch rate against temperature on a logarithmic scale. At '+M.T+' K it is '+a+' '+au+'.');
 if(G)G.S.tfilm=0.015+0.26*clamp((Math.log10(d)+5)/5.5);
 chart($('#chart'),true);chart($('#m-chart'),false)}
for(const k in M)$('#'+k).addEventListener('input',e=>{M[k]=+e.target.value;sync()});
$('#m-T').addEventListener('input',e=>{M.T=+e.target.value;sync()});
$('#reset').onclick=()=>{Object.assign(M,D);sync()};
$('#solve').addEventListener('submit',e=>{e.preventDefault();const t=parseFloat($('#target').value),o=$('#solved');
 if(!(t>0)){o.textContent='Enter a thickness above zero.';return}
 const a=dep(300,M.P,M.F,M.S),b=dep(800,M.P,M.F,M.S);
 if(t<a||t>b){o.textContent='Out of range. Between 300 and 800 K these inputs give '+fmt(a,'').join(' ')+' to '+fmt(b,'').join(' ')+'.';return}
 let lo=300,hi=800;for(let i=0;i<50;i++){const m=(lo+hi)/2;dep(m,M.P,M.F,M.S)<t?lo=m:hi=m}
 M.T=Math.round(lo);sync();o.textContent='Set to '+M.T+' K (exact value '+lo.toFixed(1)+' K).'});

// ---------- flock ----------
let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const NB=desk.matches?90:60;$('#nb').textContent=NB;
const B=[...Array(NB)].map(()=>{const a=rnd()*6.283;return{x:rnd(),y:rnd(),vx:Math.cos(a),vy:Math.sin(a)}});
const R={sep:1,ali:1,coh:1};let pol=0;
function flock(dt){const n=B.length,sp=0.16,rad=0.14;let sx=0,sy=0;
 for(const b of B){let ax=0,ay=0,cx=0,cy=0,px=0,py=0,k=0;
  for(const o of B){if(o===b)continue;let dx=o.x-b.x,dy=o.y-b.y;if(dx>.5)dx--;else if(dx<-.5)dx++;if(dy>.5)dy--;else if(dy<-.5)dy++;const d2=dx*dx+dy*dy;
   if(d2<rad*rad){ax+=o.vx;ay+=o.vy;cx+=dx;cy+=dy;k++;if(d2<.003){px-=dx;py-=dy}}}
  let fx=(rnd()-.5)*2.5,fy=(rnd()-.5)*2.5;{const dx=b.x-.5,dy=b.y-.5,d=Math.hypot(dx,dy);if(d<.16){fx+=dx/(d+.01)*6;fy+=dy/(d+.01)*6}}
  if(k){if(R.ali){fx+=ax/k*3;fy+=ay/k*3}if(R.coh){fx+=cx/k*5;fy+=cy/k*5}if(R.sep){fx+=px*60;fy+=py*60}}
  b.vx+=fx*dt;b.vy+=fy*dt;const l=Math.hypot(b.vx,b.vy)||1;b.vx/=l;b.vy/=l;sx+=b.vx;sy+=b.vy}
 for(const b of B){b.x=(b.x+b.vx*sp*dt+1)%1;b.y=(b.y+b.vy*sp*dt+1)%1}pol=Math.hypot(sx,sy)/n}
function ox2(x,w,h){x.strokeStyle='#2638E2';x.lineWidth=1.2;x.beginPath();x.ellipse(w/2,h/2,w*.1,h*.1,0,0,6.2832);x.stroke();x.fillStyle='rgba(38,56,226,.15)';x.fill()}
function drawFlock(){const f=fit($('#flock'));if(!f)return;const[x,w,h]=f;
 ox2(x,w,h);B.forEach((b,i)=>{const X=b.x*w,Y=b.y*h,a=Math.atan2(b.vy,b.vx);x.save();x.translate(X,Y);x.rotate(a);x.fillStyle=i%9?'#121316':'#2638E2';x.beginPath();x.moveTo(6,0);x.lineTo(-4,-3);x.lineTo(-2,0);x.lineTo(-4,3);x.fill();x.restore()});
 $('#polb').style.width=(pol*100).toFixed(0)+'%';$('#pol').textContent=Math.round(pol*100)+'%'}
for(let i=0;i<150;i++)flock(1/30);
$$('[data-r]').forEach(b=>b.onclick=()=>{R[b.dataset.r]^=1;b.setAttribute('aria-pressed',!!R[b.dataset.r])});
$$('.fields button').forEach((b,i)=>b.onclick=()=>{$$('.fields button').forEach(o=>{const on=o===b;o.setAttribute('aria-expanded',on);o.nextElementSibling.hidden=!on});if(G){G.S.tyaw+=0.6;G.S.topen=[0,.5,.15,.8,.3][i];$('#openb').setAttribute('aria-pressed',G.S.topen>0)}});

// ---------- layout ----------
function dprNow(){const base=Math.min(devicePixelRatio||1,2);return (Q.get('dpr')?+Q.get('dpr'):Math.max(base,desk.matches?1.25:1))*quality}
const dock=$('.dock');let home=[.5,.5,.3];function layout(snap){const slot=$('#'+view+' .slot');if(desk.matches){if(dock.parentNode!==document.body)document.body.insertBefore(dock,$('noscript'))}else if(slot.nextElementSibling!==dock)slot.after(dock);const r=slot.getBoundingClientRect();
 if(desk.matches){cw=innerWidth;ch=innerHeight;for(const c of[glc,ov]){c.style.top='0';c.style.width=cw+'px';c.style.height=ch+'px'}}
 else{cw=innerWidth;ch=Math.round(r.height)||300;for(const c of[glc,ov]){c.style.top=(r.top+scrollY)+'px';c.style.width=cw+'px';c.style.height=ch+'px'}}
 const d=dprNow();if(G){G.S.dpr=d;G.resize(Math.max(2,Math.round(cw*d)),Math.max(2,Math.round(ch*d)))}
 const od=Math.min(devicePixelRatio||1,2);ov.width=cw*od;ov.height=ch*od;ox.setTransform(od,0,0,od,0,0);
 if(G){const sc=+slot.dataset.scale;const px=Math.min(r.width*(desk.matches?0.47:0.42),r.height*(desk.matches?0.41:0.42))*sc;
  home=[(r.left+r.width/2)/cw,desk.matches?(r.top+r.height*0.47)/ch:0.5,px/ch];[G.S.tcx,G.S.tcy,G.S.trad]=home;if(snap||!desk.matches||RM)G.snap()}
 dirty=true}
addEventListener('resize',()=>{layout(true);sync()});

// ---------- navigation ----------
function show(v,first){if(!VIEWS.includes(v))v='index';if(v===view&&!first)return;view=v;vt=0;
 VIEWS.forEach(n=>$('#'+n).hidden=n!==v);$$('nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 document.title=v==='index'?'玄武':v[0].toUpperCase()+v.slice(1)+' - 玄武';
 $('#openb').disabled=v==='work';$('#openb').setAttribute('aria-pressed','false');
 $('#hint').textContent=v==='work'?'Illustration. The blue layer follows film thickness on a log scale.':(matchMedia('(hover:none)').matches?'Drag sideways to rotate. Tap to open the shell.':'Drag to rotate. Click to open the shell.');
 if(!desk.matches)scrollTo(0,0);
 if(G){G.go(v,first||RM);if(RM)G.snap()}
 layout(first);sync();if(!first&&!CAP)$('#h-'+v).focus({preventScroll:true});animateUI()}
document.querySelector('.skip').addEventListener('click',function(e){e.preventDefault();var t=document.querySelector(this.getAttribute('href'));if(!t.hasAttribute('tabindex'))t.tabIndex=-1;t.focus()});
addEventListener('hashchange',()=>{const v=location.hash.slice(1)||'index';if(VIEWS.includes(v)){endIntro();show(v)}});
function endIntro(){if(!intro)return;intro=false;if(G)G.S.intro=Math.max(G.S.intro,10);$('#skipintro').hidden=true;$('#iris').hidden=true;if(G){[G.S.tcx,G.S.tcy,G.S.trad]=home;G.S.cx=home[0];G.S.cy=home[1];G.S.rad=home[2]}vt=Math.max(vt,0);animateUI()}
$('#skipintro').onclick=endIntro;

const chrome=[$('.top'),$('.dock')];
function animateUI(){const I=G&&intro?G.S.intro:99;const t=RM?99:(intro?I-3.6:vt);
 chrome.forEach((el,i)=>{const k=eout(seg(I,3.4+i*.5,4.4+i*.5));el.style.opacity=k<1?k:'';el.style.transform=k<1?'translateY('+((i?1:-1)*(1-k)*16)+'px)':''});
 $$('#'+view+' [data-in]').forEach((el,i)=>{const k=eout(seg(t,i*0.09,i*0.09+0.8));
  if(k>=1){if(el.style.opacity){el.style.opacity='';el.style.transform='';el.style.clipPath=''}return}
  el.style.opacity=k;el.style.transform='translateY('+((1-k)*22)+'px)';el.style.clipPath='inset(-14px -14px '+((1-k)*100-14)+'% -14px)'});
 const m=$('.mark');const r=intro?1-eout(seg(I,3.7,5.2)):0;const lx=G?G.S.lx:0,ly=G?G.S.ly:0;
 m.style.setProperty('--mx',(4+r*30-lx*3)+'px');m.style.setProperty('--my',(3+r*16+ly*2)+'px')}

// ---------- controls ----------
function setMode(m){if(!G)return;G.mode(m);if(RM){G.S.modeA=m;G.S.wipe=9}$$('[data-m]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===m));dirty=true}
$$('[data-m]').forEach(b=>b.onclick=()=>setMode(+b.dataset.m));
const turn=a=>{if(G){G.S.tyaw+=a;dirty=true}};
$('#rl').onclick=()=>turn(-Math.PI/6);$('#rr').onclick=()=>turn(Math.PI/6);
function toggleOpen(){if(!G||view==='work')return;G.S.topen=G.S.topen>0?0:1;$('#openb').setAttribute('aria-pressed',G.S.topen>0);dirty=true}
$('#openb').onclick=toggleOpen;
function setLens(on){if(!G)return;G.S.tlens=on?1:0;G.S.lens[2]=Math.min(110,G.S.trad*ch*0.45);if(on&&!G.S.lens[0]){G.S.lens[0]=G.S.cx*cw;G.S.lens[1]=G.S.cy*ch}$('#lensb').setAttribute('aria-pressed',on);dirty=true}
$('#lensb').onclick=()=>setLens(!(G&&G.S.tlens));
function setPause(p){if(!G)return;G.S.paused=p;$('#pauseb').setAttribute('aria-pressed',p);$('#pauseb').textContent=p?'Play':'Pause'}
$('#pauseb').onclick=()=>setPause(!G.S.paused);
addEventListener('keydown',e=>{if(e.target.closest('input')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'||e.key==='Enter'&&intro)endIntro();
 if(e.key>='1'&&e.key<='4')location.hash=VIEWS[e.key-1];
 if(e.key==='ArrowLeft')turn(-0.3);if(e.key==='ArrowRight')turn(0.3)});
let drag=null;
$$('.slot').forEach(s=>{s.addEventListener('pointerdown',e=>{if(!G)return;endIntro();drag={x:e.clientX,y:e.clientY,d:0,s,touch:e.pointerType==='touch'};s.setPointerCapture(e.pointerId);s.classList.add('drag')});
 s.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.abs(dx)+Math.abs(dy);G.S.tyaw-=dx*0.008;if(!drag.touch)G.S.tpitch=clamp(G.S.tpitch+dy*0.006,-0.2,1.1);dirty=true});
 const up=e=>{if(!drag)return;if(e.type==='pointerup'&&drag.d<6)toggleOpen();drag.s.classList.remove('drag');drag=null};s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up)});
addEventListener('pointermove',e=>{if(!G||RM)return;G.S.tlx=e.clientX/innerWidth*2-1;G.S.tly=1-e.clientY/innerHeight*2;if(G.S.tlens){const r=glc.getBoundingClientRect();G.S.lens[0]=e.clientX-r.left;G.S.lens[1]=e.clientY-r.top;dirty=true}});

// ---------- overlay ----------
function overlay(){ox.clearRect(0,0,cw,ch);if(!G)return;const S=G.S,I=S.intro,cx=S.cx*cw,cy=S.cy*ch,r=S.rad*ch;
 const k=eout(seg(I,0,1.2)),fade=1-0.65*ease(seg(I,3,4.5));
 ox.lineWidth=1;ox.strokeStyle='rgba(18,19,22,'+(0.5*fade)+')';
 const ext=desk.matches?Math.max(cw,ch)*(1-ease(seg(I,3,4.5)))+r*1.25:r*1.1;const L=Math.min(ext,Math.max(cw,ch))*k;
 ox.beginPath();ox.moveTo(cx-L,cy+.5);ox.lineTo(cx+L,cy+.5);ox.moveTo(cx+.5,cy-L);ox.lineTo(cx+.5,cy+L);ox.stroke();
 const R2=r*1.13;if(view!=='work'||S.tr<1){ox.globalAlpha=view==='work'?1-S.tr:1;ox.beginPath();ox.arc(cx,cy,R2,-Math.PI/2,-Math.PI/2+k*6.2832);ox.stroke();
  ox.beginPath();const n=Math.floor(72*k);for(let i=0;i<n;i++){const a=i/72*6.2832-Math.PI/2+S.yaw*0.5,l=i%6?4:10;ox.moveTo(cx+Math.cos(a)*R2,cy+Math.sin(a)*R2);ox.lineTo(cx+Math.cos(a)*(R2+l),cy+Math.sin(a)*(R2+l))}
  ox.strokeStyle='rgba(18,19,22,.45)';ox.stroke();
  const a=-Math.PI/2;ox.fillStyle='#2638E2';ox.beginPath();ox.moveTo(cx,cy-R2-2);ox.lineTo(cx-5,cy-R2-11);ox.lineTo(cx+5,cy-R2-11);ox.fill();ox.globalAlpha=1}
 if(intro&&I<4){ox.globalAlpha=1-seg(I,3.2,3.9);ox.font='500 11.5px "Geist Mono",monospace';ox.fillStyle='#121316';ox.textAlign='center';
  const st=I<1.5?'Tracing rings':I<3.2?'Assembling':'Registering ink';ox.fillText(st.toUpperCase()+'  '+String(Math.round(clamp(I/4)*100)).padStart(3,'0')+'%',cx,Math.min(ch-24,cy+R2+34));ox.globalAlpha=1}
 if(view==='work'&&desk.matches&&S.tr>0.8){ox.globalAlpha=seg(S.tr,0.8,1);ox.font='500 11px "Geist Mono",monospace';
  const lab=(p,txt,col,dy,s)=>{if(!p)return;const y=p[1]+dy,x0=cx+s*r*0.5,x1=cx+s*r*0.98;ox.strokeStyle=col;ox.fillStyle=col;ox.beginPath();ox.moveTo(x0,p[1]);ox.lineTo(x0+s*r*0.3,y);ox.lineTo(x1,y);ox.stroke();ox.fillStyle='#F2F1EC';ox.fillRect(x0-3,p[1]-3,6,6);ox.fillStyle=col;ox.fillRect(x0-2,p[1]-2,4,4);ox.textAlign=s>0?'right':'left';const tw=ox.measureText(txt).width;ox.fillStyle='#E9E7E0';ox.fillRect(s>0?x1-tw-3:x1-3,y-17,tw+6,15);ox.fillStyle=col;ox.fillText(txt,x1,y-6)};
  lab(G.project('film',[0,1,0]),'FILM','#2638E2',-r*0.3,1);lab(G.project('wafer',[0,0,0]),'WAFER','#121316',r*0.2,-1);ox.globalAlpha=1}}

const iris=$('#iris'),ix=iris.getContext('2d');
function drawIris(){if(iris.hidden)return;const I=G.S.intro;if(I>1.3){iris.hidden=true;return}
 const w=innerWidth,h=innerHeight;if(iris.width!==w||iris.height!==h){iris.width=w;iris.height=h}
 const r=glc.getBoundingClientRect(),cx=r.left+G.S.cx*cw,cy=r.top+G.S.cy*ch,R=Math.hypot(w,h);
 ix.globalCompositeOperation='source-over';ix.fillStyle='#2638E2';ix.fillRect(0,0,w,h);
 const k=ease(seg(I,0.25,1.3)),rad=k*R;
 ix.globalCompositeOperation='destination-out';ix.beginPath();ix.arc(cx,cy,rad,0,6.2832);ix.fill();
 // halftone fringe
 const g=18,band=160;for(let y=0;y<h+g;y+=g)for(let x=(y/g%2)*g/2;x<w+g;x+=g){const d=Math.hypot(x-cx,y-cy)-rad;if(d>0&&d<band&&k>0){ix.beginPath();ix.arc(x,y,(1-d/band)*g*0.62,0,6.2832);ix.fill()}}
 ix.globalCompositeOperation='source-over';if(k<0.05){ix.strokeStyle='#F2F1EC';ix.lineWidth=1.5;const s=eout(seg(I,0,.3))*60;ix.beginPath();ix.moveTo(cx-s,cy);ix.lineTo(cx+s,cy);ix.moveTo(cx,cy-s);ix.lineTo(cx,cy+s);ix.stroke()}}
// ---------- loop ----------
let lastRot=-1;
function step(dt,draw=true){clock+=dt;vt+=dt;
 if(G&&desk.matches&&intro){const k=ease(seg(G.S.intro,3.3,4.9));G.S.cx=G.S.tcx=.5+(home[0]-.5)*k;G.S.cy=G.S.tcy=.48+(home[1]-.48)*k;G.S.rad=G.S.trad=.4+(home[2]-.4)*k}
 if(G){if(intro&&G.S.intro>5.3)endIntro();if(RM){G.snap();G.S.lens[3]=G.S.tlens}G.update(dt);
  const deg=Math.round(((G.S.spin*180/Math.PI)%360+360)%360);if(deg!==lastRot){lastRot=deg;$('#rotv').textContent=deg+'°'}}
 if(view==='study'&&!(G?G.S.paused:RM))flock(Math.min(dt,1/20));
 if(!draw)return;animateUI();drawIris();if(view==='study')drawFlock();
 if(G){const still=G.S.paused&&!intro&&G.S.tr>=1&&G.S.wipe>=9&&vt>3&&Math.abs(G.S.yaw-G.S.tyaw)<1e-3&&Math.abs(G.S.open-G.S.topen)<1e-3&&Math.abs(G.S.lx-G.S.tlx)<1e-2&&Math.abs(G.S.film-G.S.tfilm)<1e-3&&Math.abs(G.S.lens[3]-G.S.tlens)<1e-2;
  if(!still||dirty){G.render();overlay();dirty=false}}}
const start=location.hash.slice(1);
if(G)$('#plates').textContent=G.plates;
if(!G||RM||Q.has('nointro')||(VIEWS.includes(start)&&start!=='index')){intro=false;if(G)G.S.intro=10}
if(intro){$('#skipintro').hidden=false;$('#iris').hidden=false}
if(RM)setPause(true);
show(VIEWS.includes(start)?start:'index',true);
if(document.fonts)document.fonts.ready.then(()=>{layout(true);sync()});
let last=performance.now(),acc=0,cnt=0,warm=0;
function frame(now){const raw=(now-last)/1000,dt=Math.min(raw,0.1);last=now;
 if(G&&!G.S.paused){warm+=raw;if(warm>1&&raw<1){acc+=raw;cnt++;if(cnt>=40||acc>1.5){if(acc/cnt>1/32&&quality>0.55){quality=Math.max(0.55,quality*0.75);layout(false)}acc=0;cnt=0}}}
 step(dt);requestAnimationFrame(frame)}
window.APP={G,step,show:v=>show(v),setMode,toggleOpen,setLens,setPause,endIntro,M,sync,q:()=>quality,setQ:q=>{quality=q;layout(true)}};
if(!CAP)requestAnimationFrame(t=>{last=t;frame(t)});else step(0);
})();
