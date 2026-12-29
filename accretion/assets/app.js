
const ENG=(()=>{try{
const cv=document.getElementById('gl');
const Q=new URLSearchParams(location.search);
let gl=null;
try{ if(!Q.has('nogl')) gl=cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:Q.has('capture')}); }catch(e){}
if(!gl) return null;
const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');
const IF=hdr?gl.RGBA16F:gl.RGBA8, TY=hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;
const ENC=hdr?'1.0':'0.25';
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
function prog(v,f){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return {p,u}}
const FSV='out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}';
const OUT='vec4 enc(vec3 c){return vec4(c*'+ENC+',1.);}vec3 dec(vec4 c){return c.rgb/'+ENC+';}';
const R0=26.0, NB=512, NP=256, NL=8, BMAX=22.0, PMAX=Math.PI*3;
// Each gravity level has its own impact-parameter axis, dense at that level's critical curve,
// so neighbouring texels and neighbouring levels always compare like rays with like.
const BC=Math.sqrt(27/4), V0=.25, WC=.08, K1=Math.log(1+BC/WC)/V0;
const bcOf=l=>BC*Math.max(l/(NL-1),.05);
const k2Of=l=>Math.log(1+(BMAX-bcOf(l))/WC)/(1-V0);
const bOf=(v,l)=>{const c=bcOf(l);return v<V0?c-WC*(Math.exp(K1*(V0-v))-1)*c/BC:c+WC*(Math.exp(k2Of(l)*(v-V0))-1)};
const lut=new Float32Array(NB*NL*NP), esc=new Float32Array(NB*NL*2);
for(let l=0;l<NL;l++){const g=l/(NL-1);
 for(let i=0;i<NB;i++){const b=Math.max(bOf((i+.5)/NB,l),0.01);
  let u=1/R0; let du=Math.sqrt(Math.max(0,1/(b*b)-u*u*(1-g*u))); let phi=0, dead=false, pe=-1;
  const dp=PMAX/(NP-1), sub=Math.abs(b-bcOf(l))<2.5?8:3, h=dp/sub;
  const acc=x=>-x+1.5*g*x*x;
  for(let j=0;j<NP;j++){
   lut[(l*NB+i)*NP+j]=dead?1.2:Math.max(u,0);
   for(let k=0;k<sub;k++){ if(dead||pe>=0)break;
    const k1u=du,k1d=acc(u),k2u=du+.5*h*k1d,k2d=acc(u+.5*h*k1u),k3u=du+.5*h*k2d,k3d=acc(u+.5*h*k2u),k4u=du+h*k3d,k4d=acc(u+h*k3u);
    const nu=u+h/6*(k1u+2*k2u+2*k3u+k4u); du+=h/6*(k1d+2*k2d+2*k3d+k4d);
    if(nu<=0){pe=phi+h*u/(u-nu);u=0}
    else if(nu>1.2){dead=true}
    else u=nu; phi+=h;}
  }
  if(pe<0&&!dead&&du<0&&u>0){pe=phi+Math.atan(u/(-du))}
  esc[(l*NB+i)*2]=dead||pe<0?0:pe; esc[(l*NB+i)*2+1]=dead||pe<0?0:1;
 }
 let first=-1;for(let i=0;i<NB;i++)if(esc[(l*NB+i)*2+1]>0){first=i;break}
 for(let i=0;i<first;i++)esc[(l*NB+i)*2]=esc[(l*NB+first)*2];}
function tex(w,h,ifmt,fmt,type,data,wrap){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,data);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap||gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap||gl.CLAMP_TO_EDGE);return t}
let seed=1234567;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const tLut=tex(NP,NB*NL,gl.R16F,gl.RED,gl.FLOAT,lut);
const tEsc=tex(NB,NL,gl.RG16F,gl.RG,gl.FLOAT,esc);
const NS=256,nd=new Uint8Array(NS*NS*4);for(let i=0;i<nd.length;i++)nd[i]=rnd()*255;
const tN=tex(NS,NS,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,nd,gl.REPEAT);

// Disk texture in polar coordinates. x spans exactly one revolution and every
// octave has a whole number of cells per turn, so the pattern has no seam.
const DW=1024,DH=1024;
const bake=prog(FSV,`
in vec2 vUv;out vec4 o;uniform sampler2D tN;
float h2(vec2 c,float s){vec3 p=fract(vec3(c,s)*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(float turn,float y,float per,float s){
 vec2 p=vec2(turn*per,y);vec2 i=floor(p),t=p-i;t=t*t*(3.-2.*t);
 float x0=mod(i.x,per),x1=mod(i.x+1.,per);
 return mix(mix(h2(vec2(x0,i.y),s),h2(vec2(x1,i.y),s),t.x),mix(h2(vec2(x0,i.y+1.),s),h2(vec2(x1,i.y+1.),s),t.x),t.y);}
float fbm(float a,float r,float s){return vn(a,r*1.3,16.,s)*.5+vn(a,r*5.,48.,s+1.)*.32+vn(a,r*13.,128.,s+2.)*.18;}
void main(){float r=vUv.y*16.;
 float rings=textureLod(tN,vec2(.3,r*3.1/256.),0.).a*.6+textureLod(tN,vec2(.7,r*9./256.),0.).r*.4;
 float fine=.5+.5*sin(r*11.+rings*6.);
 float fil=smoothstep(.25,.85,rings*.65+fine*.35);
 o=vec4(fbm(vUv.x,r,3.),fbm(vUv.x,r,11.),fil*fil,1.);}`);
const tD=tex(DW,DH,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,null,gl.REPEAT);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
{const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tD,0);
 gl.viewport(0,0,DW,DH);gl.useProgram(bake.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tN);gl.uniform1i(bake.u.tN,0);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteProgram(bake.p);
 gl.bindTexture(gl.TEXTURE_2D,tD);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));}
const CAM='uniform vec3 uC,uR,uU,uF;uniform vec4 uP;uniform vec2 uRes;';
const bg=prog(FSV,OUT+CAM+`
in vec2 vUv;out vec4 o;
uniform sampler2D tLut,tEsc,tN,tD;
uniform float uT,uG,uHole,uDisk,uStars,uHor,uFlare,uGlow;
uniform vec3 uGlowC;
const float PI=3.14159265;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
const float BC=2.598076;
float lv;
float cOf(float l){return BC*max(l/7.,.05);}
float vOf(float b,float l){float c=cOf(l),x=b-c;
 if(x<0.)return 0.250000-log(1.-x*BC/c/0.080000)/14.043309;
 return 0.250000+log(1.+x/0.080000)*(1.-0.250000)/log(1.+(22.-c)/0.080000);}
float U(float phi,float bv,float l){float x=(clamp(phi/(3.*PI),0.,1.)*255.+.5)/256.;float y=(l*512.+clamp(bv*512.,.5,511.5))/(512.*8.);return textureLod(tLut,vec2(x,y),0.).r;}
float Ul(float phi,vec2 bv){float l0=floor(lv),f=lv-l0;float a=U(phi,bv.x,l0);if(f<.001)return a;return mix(a,U(phi,bv.y,min(l0+1.,7.)),f);}
vec2 E(float l,float bv){return textureLod(tEsc,vec2(clamp(bv,.5/512.,1.-.5/512.),(l+.5)/8.),0.).rg;}
float nz(vec2 p){return textureLod(tN,p/256.,0.).r;}
float stars(vec3 d,float sc,float th){
 vec3 p=d*sc;vec3 c=floor(p);vec3 r=h33(c);
 if(r.x<th)return 0.;
 vec3 q=c+.3+.4*h33(c+7.1);
 float dd=length(p-q);
 float m=pow(r.y,5.);
 float w=clamp(sc/uP.x*.8,.06,.16);
 return exp(-dd*dd/(w*w))*(.08+1.6*m);
}
vec3 sky(vec3 d){
 float s=stars(d,60.,.95)*.8+stars(d,130.,.965)*.45;
 vec3 n=normalize(vec3(.3,1.,.2));float bd=dot(d,n)*3.;float band=exp(-bd*bd);
 vec2 uv=vec2(atan(d.z,d.x),d.y)*vec2(40.7437,30.);
 float neb=nz(uv)*.6+nz(uv*vec2(2.,2.7))*.3+nz(uv*vec2(6.,7.))*.1;
 neb=smoothstep(.4,.9,neb)*band;
 return vec3(s)*vec3(1.,.96,.92);
}

const float RI=2.200,RO=13.,RREF=2.7;
vec3 E1;
struct Ray{vec3 e2;float b,phi;vec2 bv;};
Ray ray(vec3 d){Ray q;float cth=-dot(d,E1);vec3 pp=d+E1*cth;float sth=length(pp);q.e2=pp/max(sth,1e-6);q.b=26.*sth;float bb=min(q.b,21.9),l0=floor(lv);q.bv=vec2(vOf(bb,l0),0.);if(lv-l0>=.001)q.bv.y=vOf(bb,min(l0+1.,7.));q.phi=mod(atan(-E1.y,q.e2.y),PI);return q;}
vec3 at(Ray q,float ph,float u){return (cos(ph)*E1+sin(ph)*q.e2)/u;}
// offset on the disk plane to the same crossing of a neighbouring ray
vec2 foot(Ray n,float ph){float pn=ph+mod(n.phi-ph+PI*.5,PI)-PI*.5;float u=clamp(Ul(pn,n.bv),.05,.6);return at(n,pn,u).xz;}
vec4 disk(vec3 p,vec3 rd,vec2 fx,vec2 fy,float k,float ph){
 float r=length(p.xz);
 if(r>RO+1.)return vec4(0);
 vec2 er=p.xz/r,et=vec2(-er.y,er.x);
 vec2 gx=vec2(dot(fx,et)/r,dot(fx,er)),gy=vec2(dot(fy,et)/r,dot(fy,er));
 float fr=max(length(vec2(gx.y,gy.y)),1e-4);
 if(r<RI-.3-fr)return vec4(0);
 float a=atan(p.z,p.x);
 float om=3.5/pow(r,1.5);
 float per=16.;
 float t1=mod(uT,per),t2=mod(uT+per*.5,per);
 float w1=1.-abs(t1/per*2.-1.);
 float f=0.,fil2=0.;
 for(int i=0;i<2;i++){
  float tt=i==0?t1:t2;float ww=i==0?w1:1.-w1;
  float sh=om*tt+r*.3,dsh=(.3-1.5*om/r*tt);
  vec2 uv=vec2((a+sh)/(2.*PI)+float(i)*.37,r/16.);
  vec2 dx=vec2((gx.x+dsh*gx.y)/(2.*PI),gx.y/16.),dy=vec2((gy.x+dsh*gy.y)/(2.*PI),gy.y/16.);
  vec3 s=textureGrad(tD,uv,dx,dy).rgb;
  f+=ww*(i==0?s.r:s.g);fil2=s.b;
 }
 float x=(r-RREF)/(RO-RREF);
 float w=max(.3,fr*.8);
 float inner=smoothstep(RI-w,RI+w+.1,r);
 float outer=1.-smoothstep(.45,1.,x);
 float rr=max(r,RREF);float prof=inner*pow(RREF/rr,2.3)*mix(.55,1.,smoothstep(RI,RREF+.3,r))*outer;
 float dens=smoothstep(.3,.72,f);
 float I=prof*(.12+1.5*dens*dens+1.0*fil2)*2.3;
 vec3 v=normalize(vec3(p.z,0.,-p.x));
 float beta=min(.6,.75/sqrt(r));
 float dop=1./(1.-beta*dot(v,-rd)*.7);
 I*=pow(dop,2.4);
 // optical depth: the body of the disk hides what lies behind it
 float mu=max(abs(rd.y),.12);
 float body=inner*(1.-smoothstep(.35,1.,x));
 float tau=3.000*body*(.8+.5*dens)*(.35/mu+.4);
 float al=min(1.-exp(-tau),.97);
 float hk=mix(1.,.9*(1.-.7*smoothstep(5.,10.,r)),k)*(1.-smoothstep(1.8*PI,2.*PI,ph));
 vec3 col=mix(vec3(1.,.80,.60),vec3(1.,.97,.93),clamp(I*.6,0.,1.));
 return vec4(col*I*hk,al);
}
void main(){
 vec2 fc=gl_FragCoord.xy-uRes*.5-uP.yz;
 vec3 d=normalize(uF*uP.x+uR*fc.x+uU*fc.y);
 vec3 col=vec3(0);float tr=1.;vec3 sd=d;float skyK=1.,skyM=0.;
 if(uHole>.001){
  E1=normalize(uC);float cth=-dot(d,E1);
  if(cth>0.){
   lv=clamp(uG,0.,1.)*7.;
   Ray q=ray(d);float b=q.b;
   if(b<21.5){
    float px=26.*cth/uP.x;
    if(uDisk>.001){
     Ray nx=ray(normalize(uF*uP.x+uR*(fc.x+1.)+uU*fc.y)),ny=ray(normalize(uF*uP.x+uR*fc.x+uU*(fc.y+1.)));
     for(int k=0;k<3;k++){
      float ph=q.phi+float(k)*PI;if(ph>2.*PI||tr<.04||(k>0&&uG<.7))break;
      float u=Ul(ph,q.bv);
      if(u<.074||u>.56)continue;
      vec3 p=at(q,ph,u);
      float u2=Ul(ph+.03,q.bv);vec3 p2=at(q,ph+.03,clamp(u2,.02,.9));
      vec2 fx=foot(nx,ph)-p.xz,fy=foot(ny,ph)-p.xz;
      fx*=min(1.,3./max(length(fx),1e-5));fy*=min(1.,3./max(length(fy),1e-5));
      // continuous weight: higher-order images are those seen after more than ~3/4 turn
      float hi=smoothstep(.75*PI,1.05*PI,ph);
      vec4 dc=disk(p,normalize(p2-p),fx,fy,hi,ph)*uDisk*(k==0?1.:smoothstep(.7,1.,uG));
      col+=tr*dc.rgb;tr*=1.-dc.a;
     }
    }
    float l0=floor(lv),f=lv-l0;vec2 A=E(l0,q.bv.x),B=E(min(l0+1.,7.),q.bv.y);
    float vis=mix(A.g,B.g,f);
    float pe=(A.g>.5&&B.g>.5)?mix(A.r,B.r,f):(A.g>.5?A.r:B.r);
    float full=smoothstep(.97,1.,uG);
    vis=mix(vis,smoothstep(BC-px,BC+px,b),full);
    vec3 ed=cos(pe)*E1+sin(pe)*q.e2;
    float edge=smoothstep(14.,21.5,b);
    float defl=pe-(PI-acos(clamp(cth,-1.,1.)));float ps=pe-.8*max(defl,0.);sd=cos(ps)*E1+sin(ps)*q.e2;skyK=mix(1.,vis,uHole)*mix(1.,smoothstep(BC+.3,BC+2.5,b),full);skyM=max(edge,1.-uHole);
    float rw=max(.025,px*1.1);
    float rx=(b-BC-rw*.6)/rw;
    float ring=(exp(-rx*rx)*(.035/max(rw,.035))+.12*exp(-max(b-BC,0.)*7.)*step(BC-rw,b))*0.900*smoothstep(.8,1.,uG);
    col+=vec3(1.,.93,.84)*ring*uDisk*tr;
   }
  }
 }
 vec3 sk=sky(sd)*skyK;if(skyM>0.)sk=mix(sk,sky(d),skyM);col+=sk*tr*uStars;
 float rr=length(fc)/uP.x;
 col+=uGlowC*uGlow*exp(-rr*rr*40.);
 col+=vec3(1.,.95,.88)*uFlare*(exp(-rr*rr*9000.)*6.+exp(-rr*rr*500.)*.5+exp(-abs(fc.y)/uP.x*500.)*exp(-abs(fc.x)/uP.x*9.)*.6);
 if(uHor>.001){
  vec2 q=fc/uP.x;float R=2.2;vec2 c=vec2(0.,-R);
  float dist=length(q-c)-R;
  float ang=atan(q.x,q.y+R);
  float sun=exp(-ang*ang*25.);
  float atm=exp(-abs(dist)*(dist>0.?30.:120.));
  float limb=exp(-abs(dist)*420.);
  vec3 hc=mix(vec3(.9,.9,.92),vec3(1.,.82,.6),sun);
  vec3 H=hc*(atm*(.06+.5*sun)+limb*(.3+2.5*sun));
  if(dist<0.){col*=1.-uHor;H+=hc*exp(dist*14.)*.08*sun;}
  H+=vec3(1.,.9,.78)*exp(-length(q*vec2(1.,2.2))*9.)*.35;
  col+=H*uHor;
 }
 o=enc(col);
}`);
const down=prog(FSV,OUT+`in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float th;
void main(){vec3 c=dec(texture(t,vUv))*4.;c+=dec(texture(t,vUv+px*vec2(-1,-1)));c+=dec(texture(t,vUv+px*vec2(1,-1)));c+=dec(texture(t,vUv+px*vec2(-1,1)));c+=dec(texture(t,vUv+px*vec2(1,1)));c/=8.;c=min(c,vec3(30.));if(th>0.)c=max(c-th,0.);o=enc(c);}`);
const up=prog(FSV,OUT+`in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float k;
void main(){vec3 c=vec3(0);c+=dec(texture(t,vUv+vec2(-2,0)*px));c+=dec(texture(t,vUv+vec2(2,0)*px));c+=dec(texture(t,vUv+vec2(0,2)*px));c+=dec(texture(t,vUv+vec2(0,-2)*px));
c+=2.*(dec(texture(t,vUv+px))+dec(texture(t,vUv-px))+dec(texture(t,vUv+px*vec2(1,-1)))+dec(texture(t,vUv+px*vec2(-1,1))));o=enc(c/12.*k);}`);
const comp=prog(FSV,OUT+`in vec2 vUv;out vec4 o;uniform sampler2D t,tb;uniform float uB,uT,uFade;uniform vec4 uShade;
void main(){vec3 c=dec(texture(t,vUv))+dec(texture(tb,vUv))*uB;
c*=uFade;c=1.-exp(-c*1.25);c=pow(c,vec3(.92));
vec2 q=vUv-.5;c*=1.-dot(q,q)*.6;
c*=mix(uShade.y,1.,smoothstep(uShade.x-.2,uShade.x+.1,vUv.y));
float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.,vec2(12.9898,78.233)))*43758.5453);
c+=(n-.5)/255.*1.5*step(.002,c.r);o=vec4(c,1.);}`);
const mobile=Math.min(innerWidth,innerHeight)<600;
const N=mobile?40000:90000;
const pd=new Float32Array(N*4);for(let i=0;i<N;i++){pd[i*4]=rnd();pd[i*4+1]=rnd();pd[i*4+2]=rnd();pd[i*4+3]=(i+.5)/N}
const vao=gl.createVertexArray();gl.bindVertexArray(vao);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,pd,gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
const pts=prog(CAM+`
layout(location=0) in vec4 s;
uniform float uT,uM,uIn,uForm,uCnt,uPx,uGain,uArm,uArmK;
uniform int uA,uB;
uniform vec4 uS,uW;
out vec3 vC;
const float PI=3.14159265,TAU=6.2831853;
float hs(float n){vec3 p=fract(vec3(s.xy,s.z+n*.137)*vec3(.1031,.1030,.0973)+n*.618);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float gs(float a,float b){return (a+b-1.)*1.2;}
const vec3 WH=vec3(1.,.98,.95),GD=vec3(1.,.74,.45);
float lossH(vec2 uv){float n=7.5+5.*uv.x,d=8.8+5.*uv.y;
 float r=482.01*pow(10.,-.3478*n)+2085.43*pow(10.,-.3658*d);return pow(r,.55)*8.;}
vec3 surf(vec2 uv){vec2 q=(uv-.5)*15.;return vec3(q.x,lossH(uv)-3.5,q.y);}
void shape(int k,out vec3 p,out vec3 c,out float z){
 float a=s.x,b=s.y,e=s.z,w=hs(1.),w2=hs(2.),w3=hs(3.);
 z=1.;c=WH*.5;
 if(k==0){
  float r=7.+pow(a,1.8)*16.;
  float an=b*TAU-uT*3.5/pow(r,1.5);
  float sp=.5+.5*sin(an*2.+r*.8);
  p=vec3(cos(an)*r,gs(e,w)*(.12+r*.025),sin(an)*r);
  c=mix(WH,GD,.35)*(.05+.4*w2*w2)*smoothstep(8.,12.,r)*(1.-smoothstep(13.,21.,r))*(.3+sp)*step(.4,w)*smoothstep(3.,6.,length(cross(normalize(p-uC),-uC)));
  if(w3>.8){float th=b*TAU+uT*.01,ph=acos(2.*e-1.);float R=30.+a*40.;p=vec3(sin(ph)*cos(th),cos(ph)*.7,sin(ph)*sin(th))*R;c=WH*.2*w2*w2*step(.93,w3);}
 }else if(k==1){
  vec2 uv=vec2(0);
  if(w<.62){float L=24.;float i=floor(a*(L+1.))/L;uv=w2<.5?vec2(i,b):vec2(b,i);c=mix(WH*.42,WH*.22,smoothstep(0.,1.,(uv.x+uv.y)*.5));p=surf(uv);}
  else if(w<.80){
   float lev=floor(a*10.);float target=exp(mix(-3.0,1.2,lev/9.));
   float n=7.5+5.*b;float rem=target-482.01*pow(10.,-.3478*n);
   float d=log(2085.43/max(rem,1e-4))/log(10.)/.3658;uv=vec2(b,(d-8.8)/5.);
   p=surf(clamp(uv,0.,1.));c=WH*.45*step(0.,rem)*step(0.,uv.y)*step(uv.y,1.);
  }else if(w<.88){
   float t=a;float C6=18.4+8.2*t-.77815;float G=-.92216;
   float n=G+C6*.51261;float d=C6-n;uv=vec2((n-7.5)/5.,(d-8.8)/5.);
   p=surf(uv)+vec3(gs(b,e),w2-.5,gs(e,b))*.03;
   c=GD*.8*(.75+.25*sin(t*40.-uT*3.));z=1.3;
  }else if(w<.95){
   float t=(a-.5)*1.6;uv=uS.xy+vec2(t,-t);p=surf(clamp(uv,0.,1.));
   z=1.3;c=GD*.8*step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.)*(1.-smoothstep(.5,.8,abs(t)));
  }else{
   vec3 m=surf(uS.xy);
   if(w2<.6){float th=a*TAU,ph=acos(2.*b-1.);p=m+vec3(sin(ph)*cos(th),cos(ph),sin(ph)*sin(th))*.25*sqrt(e);c=vec3(1.,.9,.75)*1.2;z=1.6;}
   else{p=vec3(m.x,mix(-5.,m.y,a),m.z);c=GD*.5*step(.5,fract(a*14.));}
  }
  if(w<.8){float dd=length(uv-uS.xy);c*=1.+2.5*exp(-dd*dd*40.);}
 }else if(k==2){
  float R=8.;vec3 hot=mix(WH,GD,uW.x);
  if(w<.42){
   float g=1.25;float i=floor(a*14.)-6.5;float t=(b-.5)*2.*R;
   vec2 q=w2<.5?vec2(i*g,t):vec2(t,i*g);
   p=vec3(q.x,-2.,q.y);
   float wave=.5+.5*sin(length(q)*1.2-uT*2.);
   c=hot*(.3+.6*uW.x*(.4+wave))*step(length(q),R-.5);
  }else if(w<.52){float an=a*TAU;p=vec3(cos(an)*R,-2.-b*.5,sin(an)*R);c=WH*(b<.3||b>.9?.7:.15);}
  else if(w<.64){float an=a*TAU,r=w2<.5?R-.4:sqrt(b)*(R-.4);float hh=.08+uW.w*1.6;p=vec3(cos(an)*r,-2.+(w2<.5?hh*(w3<.5?1.:b):hh),sin(an)*r);c=GD*(w2<.5?.7:.25+.3*uW.w)*(.5+e);}
  else if(w<.70){float an=a*TAU;float r=w2<.4?6.5:w2<.55?4.5:w2<.7?2.5:sqrt(b)*6.5;p=vec3(cos(an)*r,6.,sin(an)*r);c=WH*(w2<.7?.45:.06);}
  else{
   float sp=.12+uW.z*.35;float t=fract(b+uT*sp*(.7+.6*hs(7.)));
   float an=a*TAU+t*1.2;float r=sqrt(e)*6.*mix(1.,mix(1.25,.7,uW.y),t);
   float y=mix(6.,-1.9+uW.w*1.6,min(t/.85,1.));
   if(t>.85)r+=(t-.85)*18.;
   p=vec3(cos(an)*r,y,sin(an)*r);
   c=mix(WH,hot,t)*.9*step(w3,.15+uW.z*.85)*smoothstep(0.,.1,t)*(1.-smoothstep(.85,1.,t));z=1.2;
  }
 }else if(k==3){
  float arm=floor(w*5.);float sel=1.-step(.5,abs(arm-uArm));
  if(w3<.16){float th=a*TAU,ph=acos(2.*b-1.);float r=pow(e,2.2)*3.2;p=vec3(sin(ph)*cos(th),cos(ph)*.5,sin(ph)*sin(th))*r;c=mix(GD,WH,.5)*.3;}
  else{float r=.8+pow(a,.75)*10.;
   float scat=gs(b,w2)*(.6+.05*r)/(r*.35+.6);
   float an=arm*TAU/5.+r*.5+scat*(w3>.8?3.:1.)+uT*.05;
   p=vec3(cos(an)*r,gs(e,hs(4.))*(.5-.035*r),sin(an)*r);
   float base=(.3+1.3*pow(hs(5.),5.))*(1.5-r/10.)*(1.-smoothstep(7.,11.,r));
   c=mix(mix(GD,WH,smoothstep(1.,6.,r)),GD,sel*uArmK*.7)*base*mix(1.,mix(.55,2.4,sel),uArmK);}
 }else{
  p=vec3(mod(a*120.+uT*.3,120.)-60.,(b-.3)*60.,-20.-e*60.);
  c=WH*(.1+.8*pow(w,8.));
 }
}
void main(){
 vec3 p,c,p2,c2;float z,z2;
 if(uForm<1.){
  float th=s.y*TAU,ph=acos(2.*s.z-1.);float R=5.+pow(s.x,.6)*24.;
  R=3.+pow(s.x,.8)*17.;float st=floor(hs(11.)*14.);float sa=st*2.39996+R*.16+uT*.08,sy=(fract(st*.618)*2.-1.)*.55;
  vec3 cl=vec3(cos(sa)*R,sy*R*.7,sin(sa)*R)+vec3(gs(s.y,hs(12.)),gs(s.z,hs(13.)),gs(hs(14.),hs(15.)))*(.25+R*.06);
  float f=clamp(uForm*1.5-hs(8.)*.5,0.,1.);f=f*f*(3.-2.*f);
  float r=3.+pow(s.x,1.5)*11.;float an=sa+gs(s.y,hs(12.))*.5-uT*7./pow(r,1.5)-f*3.;
  vec3 dk=vec3(cos(an)*r,(s.z-.5)*.15,sin(an)*r);
  float boost=clamp(.06/max(uCnt,1e-5),1.,30.);
  c=mix(WH,GD,.25)*(.35+1.8*pow(hs(6.),3.))*min(boost,5.)*mix(1.5,.6,f)*step(s.w,uCnt);z=1.+boost*.06;
  p=mix(cl,dk,f);
  float a2=an-uIn*2.,r2=r+uIn*6.;
  p=mix(p,vec3(cos(a2)*r2,p.y,sin(a2)*r2),uIn);
  shape(0,p2,c2,z2);c=mix(c,c2,uIn);p=mix(p,p2,smoothstep(.5,1.,uIn));z=mix(z,z2,uIn);
 }else{
  shape(uA,p,c,z);
  if(uM>0.){shape(uB,p2,c2,z2);
   float m=clamp((uM-hs(9.)*.4)/.6,0.,1.);m=m*m*(3.-2.*m);
   float sw=sin(m*PI);p=mix(p,p2,m);
   float an=sw*(1.2+s.x);p.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*p.xz;
   p.y+=sw*(s.y-.5)*5.;c=mix(c,c2,m)+WH*sw*.1;z=mix(z,z2,m);}
 }
 vec3 q=p-uC;float zz=dot(q,uF);
 vec2 sc=vec2(dot(q,uR),dot(q,uU))*uP.x/max(zz,.1)+uP.yz;
 gl_Position=vec4(sc/(uRes*.5),0.,zz<.5?-1.:1.);
 float sz=z*uPx*clamp(26./zz,.6,2.2);
 gl_PointSize=max(sz*1.6,1.5);
 vC=c*uGain*min(1.,sz*sz/2.25+.3);
}`,OUT+`in vec3 vC;out vec4 o;void main(){vec2 d=gl_PointCoord-.5;o=enc(vC*exp(-dot(d,d)*14.));}`);
function fbo(w,h){const t=tex(w,h,IF,gl.RGBA,TY,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,f,w,h}}
let F=null,BL=[];
const S={t:0,W:1,H:1,scale:1,count:1,yaw:0,pitch:.15,dist:R0,fov:1.1,cx:0,cy:0,ty:0,g:1,hole:1,disk:1,stars:1,hor:0,flare:0,glow:0,glowC:[1,.85,.7],A:0,B:0,m:0,form:1,inn:0,cnt:1,gain:1,arm:0,armK:0,s:[.5,.5,0,0],w:[.7,.3,.5,.3],bloom:.9,fade:1,shade:[-1,1]};
function free(x){gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f)}
function resize(){S.W=innerWidth;S.H=innerHeight;const dpr=Math.min(+(Q.get('dpr')||devicePixelRatio||1),2);
 let k=dpr*S.scale;const cap=2.4e6;if(S.W*S.H*k*k>cap)k=Math.sqrt(cap/(S.W*S.H));
 const w=Math.max(2,Math.round(S.W*k)),h=Math.max(2,Math.round(S.H*k));
 if(F&&F.w===w&&F.h===h)return;cv.width=w;cv.height=h;if(F){free(F);BL.forEach(free)}
 F=fbo(w,h);BL=[];let bw=w>>1,bh=h>>1;for(let i=0;i<5;i++){BL.push(fbo(Math.max(2,bw),Math.max(2,bh)));bw>>=1;bh>>=1}}
const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
let cam={};
function camera(){const cp=Math.cos(S.pitch);const C=[Math.sin(S.yaw)*cp*S.dist,Math.sin(S.pitch)*S.dist+S.ty,Math.cos(S.yaw)*cp*S.dist];
 const f=norm([-C[0],S.ty-C[1],-C[2]]);const r=norm(cross(f,[0,1,0]));const u=cross(r,f);
 cam={C,f,r,u,foc:S.fov*Math.min(S.H,S.W*1.25)};}
function project(p){const q=[p[0]-cam.C[0],p[1]-cam.C[1],p[2]-cam.C[2]];const z=dot(q,cam.f);return [S.W/2+S.cx+dot(q,cam.r)*cam.foc/z,S.H/2+S.cy-dot(q,cam.u)*cam.foc/z]}
function use(P){gl.useProgram(P.p);return P.u}
function setCam(u){const k=F.w/S.W;gl.uniform3fv(u.uC,cam.C);gl.uniform3fv(u.uR,cam.r);gl.uniform3fv(u.uU,cam.u);gl.uniform3fv(u.uF,cam.f);gl.uniform4f(u.uP,cam.foc*k,S.cx*k,-S.cy*k,0);gl.uniform2f(u.uRes,F.w,F.h)}
function bind(i,t,loc){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,i)}
function tgt(x){gl.bindFramebuffer(gl.FRAMEBUFFER,x?x.f:null);gl.viewport(0,0,x?x.w:cv.width,x?x.h:cv.height)}
const tri=()=>gl.drawArrays(gl.TRIANGLES,0,3);
function draw(){camera();gl.disable(gl.BLEND);tgt(F);
 let u=use(bg);setCam(u);bind(0,tLut,u.tLut);bind(1,tEsc,u.tEsc);bind(2,tN,u.tN);bind(3,tD,u.tD);
 const f1=(n,v)=>{if(u[n])gl.uniform1f(u[n],v)};
 f1('uT',S.t);f1('uG',S.g);f1('uHole',S.hole);f1('uDisk',S.disk);f1('uStars',S.stars);f1('uHor',S.hor);f1('uFlare',S.flare);f1('uGlow',S.glow);gl.uniform3fv(u.uGlowC,S.glowC);tri();
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 if(S.gain>0.001){u=use(pts);setCam(u);f1('uT',S.t);f1('uM',S.m);f1('uIn',S.inn);f1('uForm',S.form);f1('uCnt',S.cnt);
  f1('uPx',F.h/S.H*Math.max(.8,Math.min(1.3,S.H/900)));f1('uGain',S.gain*(mobile?1.5:1)/Math.sqrt(S.count));f1('uArm',S.arm);f1('uArmK',S.armK);
  gl.uniform1i(u.uA,S.A);gl.uniform1i(u.uB,S.B);gl.uniform4fv(u.uS,S.s);gl.uniform4fv(u.uW,S.w);
  gl.bindVertexArray(vao);gl.drawArrays(gl.POINTS,0,Math.floor(N*(S.form<1?1:S.count)));gl.bindVertexArray(null);}
 gl.disable(gl.BLEND);
 u=use(down);let src=F;BL.forEach((b,i)=>{tgt(b);bind(0,src.t,u.t);gl.uniform2f(u.px,1/src.w,1/src.h);gl.uniform1f(u.th,i?0:.35);tri();src=b});
 gl.enable(gl.BLEND);u=use(up);for(let i=BL.length-1;i>0;i--){tgt(BL[i-1]);bind(0,BL[i].t,u.t);gl.uniform2f(u.px,.5/BL[i].w,.5/BL[i].h);gl.uniform1f(u.k,.85);tri()}
 gl.disable(gl.BLEND);tgt(null);u=use(comp);bind(0,F.t,u.t);bind(1,BL[0].t,u.tb);f1('uB',S.bloom*.35);f1('uT',S.t);f1('uFade',S.fade);gl.uniform4f(u.uShade,S.shade[0],S.shade[1],0,0);tri();}
resize();camera();
return {S,N,draw,resize,project,camera,hdr};
}catch(e){console.error(e);return null}})();


(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const Q=new URLSearchParams(location.search),CAP=Q.has('capture');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches||Q.has('rm');
const B=document.body;
const VIEWS=['home','scaling','work','about','contact'];
const NAMES={home:'',scaling:'Scaling',work:'Work',about:'About',contact:'Contact'};
const ASK={home:['Back to the start','Home'],scaling:['How do models scale?','Scaling'],work:['What have you built?','Work'],about:['What do you study?','About'],contact:['How can I reach you?','Contact']};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;

/* models */
const K={A:482.01,B:2085.43,E:1.8172,a:.3478,b:.3658};
const G=Math.pow(K.a*K.A/(K.b*K.B),1/(K.a+K.b));
function scale(lc){const c=Math.pow(10,lc)/6,N=G*Math.pow(c,K.b/(K.a+K.b)),D=c/N;return {N,D,L:K.E+K.A/Math.pow(N,K.a)+K.B/Math.pow(D,K.b)}}
const rate=(T,P,F)=>.02*F*Math.exp(-.5/(8.617e-5*T))*Math.sqrt(P/100);
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup=n=>String(n).split('').map(d=>SUP[d]).join('');
function sci(lc){let e=Math.floor(lc+1e-9),m=Math.pow(10,lc-e);if(m>=9.95){m=1;e++}return m.toFixed(1)+' × 10'+sup(e)}
function big(x){const u=[[1e12,'T'],[1e9,'B'],[1e6,'M']];for(const [v,s] of u)if(x>=v){const y=x/v;return (y>=100?y.toFixed(0):y>=10?y.toFixed(1):y.toFixed(2))+' '+s}return x.toFixed(0)}
function len(nm){const u=[[1,'nm'],[1e-3,'pm'],[1e-6,'fm'],[1e-9,'am']];for(const [v,s] of u)if(nm>=v*.9995||s==='am'){const y=nm/v;return (y>=100?y.toFixed(0):y>=10?y.toFixed(1):y.toFixed(2))+' '+s}}
const fill=i=>i.style.setProperty('--v',((i.value-i.min)/(i.max-i.min)*100)+'%');

const st={view:'home',lc:22,lcs:22,m:{T:673,P:50,F:100,S:60},field:0,paused:RM,intro:false,it:0,clock:0,yaw:0,pitch:0,mx:0,my:0,sx:0,sy:0};
const C=$('#C');
const cx=lc=>8+(lc-19)/7*284,cy=L=>10+(3.0-L)/(3.0-1.75)*104;
let path='';for(let i=0;i<=70;i++){const lc=19+i/10;path+=(i?'L':'M')+cx(lc).toFixed(1)+' '+cy(scale(lc).L).toFixed(1)}
$('#chart').innerHTML='<line x1="8" x2="292" y1="'+cy(K.E)+'" y2="'+cy(K.E)+'" stroke="#55534e" stroke-dasharray="3 4"/><text x="10" y="'+(cy(K.E)-6)+'" fill="#A8A6A0" font-size="11" font-family="Geist Mono">floor 1.82</text><path d="'+path+'" fill="none" stroke="#F4F3EF" stroke-width="1.5"/><circle id="cd" r="5" fill="#E9D2AE"/>';
function syncC(){const r=scale(st.lc);C.value=st.lc;fill(C);$('#Co').innerHTML=sci(st.lc).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/,s=>'<sup>'+[...s].map(c=>SUP.indexOf(c)).join('')+'</sup>');C.setAttribute('aria-valuetext',sci(st.lc)+' FLOP');
 $('#No').textContent=big(r.N)+' params';$('#Do').textContent=big(r.D);$('#Lo').textContent=r.L.toFixed(3);
 const out=r.N>16e9||r.D>500e9||r.N<70e6||r.D<5e9;const f=$('#fit');f.classList.toggle('x',out);
 f.textContent=out?'Extrapolation: beyond the sizes of the models used to fit this law.':'Within the range of models used in the original study.';
 const d=$('#cd');d.setAttribute('cx',cx(st.lc));d.setAttribute('cy',cy(r.L));dirty=true}
const UN={T:' K',P:' Pa',F:' sccm',S:' s'};
function syncM(){const m=st.m;for(const k in m){const i=$('#'+k);i.value=m[k];fill(i);$('#'+k+'o').textContent=m[k]+UN[k]}
 const r=rate(m.T,m.P,m.F);$('#Ro').textContent=len(r)+'/s';$('#Fo2').textContent=len(r*.3*m.S);dirty=true}
let dirty=true;
C.addEventListener('input',()=>{st.lc=+C.value;syncC()});
for(const k in st.m)$('#'+k).addEventListener('input',e=>{st.m[k]=+e.target.value;syncM()});
$('#reset').onclick=()=>{st.m={T:673,P:50,F:100,S:60};syncM()};
function setField(i){st.field=i;$$('.fields button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));dirty=true}
$$('.fields button').forEach((b,i)=>b.onclick=()=>setField(i));
syncC();syncM();

/* scene direction */
const S=ENG&&ENG.S;
const CAMS=[{yaw:0,pitch:.1,dist:26,ty:0,size:21,hole:1,hor:0,glow:0,gain:innerWidth<600?.45:1},{yaw:1.25,pitch:.32,dist:34,ty:.5,size:27,hole:0,hor:0,glow:.0,gain:1.15},{yaw:.4,pitch:.33,dist:30,ty:1.8,size:20,hole:0,hor:0,glow:.05,gain:1.1},{yaw:0,pitch:.8,dist:30,ty:0,size:21,hole:0,hor:0,glow:.12,gain:1.15},{yaw:0,pitch:.05,dist:26,ty:0,size:22,hole:0,hor:1,glow:0,gain:1}];
let cur={...CAMS[0],fov:1,cy:0},from=null,tr=1;
const narrow=()=>innerWidth<1100;
function frame(i){const c=CAMS[i],W=innerWidth,H=innerHeight,base=Math.min(H,W*1.25);let w,h,y;
 if(i===0){const top=$('#main').offsetTop+($('#v-home').hidden?H*.6:$('.hero').offsetTop);const avail=Math.max(120,top-60);w=narrow()?W*1.45:W*.62;h=avail*1.7;y=60+avail*(narrow()?.58:.5);if(narrow()&&H<=520){const a=Math.max(60,top-36);h=a*1.9;y=36+a*.5}}
 else if(i===4){w=W;h=H;y=narrow()?H*.86:H*.73}
 else if(narrow()){w=W*.95;h=H*.36;y=60+H*.17-Math.min($('#main').scrollTop,H*.5)}
 else{const col=$('#v-'+VIEWS[i]+' .col').getBoundingClientRect();w=(W-2*col.right)*.98;const up=$('#ans').hidden?0:$('#ans').offsetHeight;h=(H-230-up)*1.05;y=(H-130-up+72)/2}
 const px=Math.min(w,h)/c.size; // px per world unit
 return {fov:i===4?1.1:px*c.dist/base,cy:y-H/2}}
function target(i){const c={...CAMS[i],...frame(i)};
 if(i!==4){c.yaw+=st.yaw+st.sx*.06;c.pitch=cl(c.pitch+st.pitch+st.sy*.03,i===0?.04:-.2,1.35)}
 if(i===1||i===2)c.yaw+=Math.sin(S.t*.15)*.18;return c}
function apply(c){Object.assign(S,{yaw:c.yaw,pitch:c.pitch,dist:c.dist,ty:c.ty,fov:c.fov,cy:c.cy,hor:c.hor,glow:c.glow,gain:c.gain,disk:c.hole,hole:c.hole>.001?1:0})}

/* intro */
const INTRO=7.6;
function endIntro(){if(!st.intro)return;st.intro=false;B.classList.remove('intro');if(S){S.form=1;S.g=1;S.flare=0;S.stars=1;S.inn=0;S.fade=1;cur=target(0);apply(cur)}dirty=true}
$('#skipi').onclick=endIntro;
function introStep(dt){st.it+=dt;const t=st.it,c=target(0);
 const lg=cl((t-.9)/2.6)*Math.log10(ENG.N);const n=Math.round(Math.pow(10,lg));
 S.cnt=t<.9?0:n/ENG.N+1e-7;
 const f=cl((t-3.0)/2.4);S.inn=sm(4.6,6.6,t);S.form=S.inn>=1?1:Math.min(f,.999);
 S.g=sm(4.8,6.8,t);S.hole=1;S.disk=sm(4.4,6.2,t);
 S.flare=sm(0,.5,t)*(1-sm(1.0,2.2,t))+.5*Math.exp(-Math.pow((t-4.9)/.35,2));
 S.stars=sm(2,6,t);
 const e=sm(1,7.4,t);
 Object.assign(S,{yaw:c.yaw-(1-e)*1.6,pitch:mix(.62,c.pitch,sm(3.2,7.2,t)),dist:26,ty:0,fov:mix(c.fov*.85,c.fov,e),cy:mix(-innerHeight*.06,c.cy,sm(5.6,7.6,t)),gain:1,hor:0,glow:0});
 $('#cnt').textContent=n.toLocaleString('en-US');
 $('#cntl').textContent=n===1?'point of light':t<3.2?'points of light':t<4.8?'gathering into a disk':'gravity bends the light';
 $('.count').style.opacity=sm(.2,.8,t)*(1-sm(6.4,7.2,t));
 if(t>=INTRO)endIntro()}

function measure(){const d=$('#dock'),a=$('#ans');const h=d.offsetHeight-(a.hidden?0:a.offsetHeight+10)+(st.view==='home'&&!narrow()?36:narrow()?14:20);B.style.setProperty('--dock',h+'px')}
/* navigation */
function show(v,instant){if(!VIEWS.includes(v))v='home';const prev=st.view;st.view=v;B.dataset.v=v;
 $$('.view').forEach(s=>s.hidden=s.dataset.v!==v);$('#crumb').textContent=NAMES[v];$('#main').scrollTop=0;
 document.title=NAMES[v]?NAMES[v]+' - 玄武':'玄武';
 $('#chips').innerHTML=VIEWS.filter(x=>x!==v).map(x=>'<button data-go="'+x+'" aria-label="'+ASK[x][0]+'"><span class="long">'+(v==='home'?ASK[x][0]:ASK[x][1])+'</span><span class="short">'+ASK[x][1]+'</span></button>').join('');
 if(location.hash!=='#'+v&&!(v==='home'&&!location.hash))history.replaceState(null,'','#'+v);
 measure();
 if(S){const i=VIEWS.indexOf(v);st.yaw=0;st.pitch=0;
  if(instant||RM||st.paused){S.A=S.B=i;S.m=0;tr=1;cur=target(i);apply(cur)}
  else if(prev!==v){if(tr<1)S.A=S.m>.5?S.B:S.A;S.B=i;S.m=0;tr=0;from={...cur};from.hole=S.disk}}
 dirty=true}
addEventListener('hashchange',()=>{endIntro();hideAns();show(location.hash.slice(1))});
$('.brand').onclick=e=>{e.preventDefault();hideAns();show('home')};
$('#chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.go,kb=e.detail===0;hideAns();show(v);if(kb){const h=$('#h-'+v);h.tabIndex=-1;h.focus({preventScroll:true})}};

/* answers */
let rep=null;
function hideAns(){$('#ans').hidden=true;B.classList.remove('answering');rep=null}
$('#ansx').onclick=hideAns;
function say(q,a){$('#asked').textContent=q;$('#ans').hidden=false;B.classList.add('answering');
 const words=a.split(' ');const r=$('#reply');r.innerHTML='';
 words.forEach((w,i)=>{const s=document.createElement('span');s.textContent=w+(i<words.length-1?' ':'');if(!RM)s.className='h';r.appendChild(s)});
 rep=RM?null:{t:-.25,n:words.length}}
function repStep(dt){if(!rep)return;rep.t+=dt;const k=Math.floor(Math.max(0,rep.t)/Math.min(1.4,rep.n*.035)*rep.n);const ch=$('#reply').children;for(let i=0;i<Math.min(k,ch.length);i++)ch[i].className='';if(k>=rep.n)rep=null}

const num=q=>{const m=q.match(/(\d+(?:\.\d+)?)/);return m?+m[1]:null};
function setM(k,v,name,unit){const i=$('#'+k),x=cl(Math.round(v),+i.min,+i.max);st.m[k]=x;syncM();const r=rate(st.m.T,st.m.P,st.m.F);
 return ['work',name+' is now '+x+' '+unit+(x!==Math.round(v)?' (the model covers '+i.min+' to '+i.max+')':'')+'. Etch rate: '+len(r)+'/s. Film: '+len(r*.3*st.m.S)+'.']}
const INT=[
 [/^\W*(hello|hi|hey)\b|привет|здравств/,()=>[null,'Hello. Ask about scaling laws, superintelligence, my projects or how to reach me.']],
 [/thank|спасибо/,()=>[null,'You are welcome. If something here looks wrong, I would be glad to hear about it on X.']],
 [/kurzweil|курцвейл|singularity|сингуляр|2045|2029|when will|forecast|predict/,()=>['scaling','Nobody knows when, or whether, superintelligence will arrive. Ray Kurzweil forecasts human-level AI around 2029 and a singularity around 2045. Other researchers expect much later dates.']],
 [/black hole|gravity|lens|horizon|чёрн|черн/,()=>['home','This is a non-rotating black hole. Each light path follows the Schwarzschild equation, which is why the far side of the disk appears above and below the shadow. The disk texture is artistic.']],
 [/what is (si|superintelligence|super intelligence|asi)\b|bostrom|define|сверхинтеллект|суперинтеллект/,()=>['scaling','Superintelligence is a hypothetical intellect that greatly exceeds human performance in virtually all domains. That is close to Nick Bostrom\'s 2014 definition. No such system is known to exist.']],
 [/multi.?display|environment|website|other site/,()=>['work','Multi-Display Environment is an experimental personal site laid out as several displays. The link is under More work.']],
 [/scal|chinchilla|compute|flop|loss|parameter|token|масштаб|вычисл/,()=>['scaling','More training compute lowers prediction loss in a predictable way, with diminishing returns. Move the slider to see the best split between model size and data.']],
 [/project|built|build|work|simulat|process|semicon|chip|etch|wafer|code|repo|проект|работ/,()=>['work','Process Simulator models etching and deposition in chip manufacturing. Try "temperature 780" or "pressure 150" here, or use the sliders.']],
 [/contact|reach|email|mail|message|touch|twitter|github|steam|social|связ|контакт/,()=>['contact','X is the best place for a message. My code is on GitHub, and there is a Steam profile for games.']],
 [/agent|агент/,()=>{setField(1);return ['about','I am interested in agents: software that observes a situation, chooses an action and carries it out with tools.']}],
 [/physic|физик/,()=>{setField(2);return ['about','Physics interests me because it sets the limits on computation, energy use and materials.']}],
 [/engineer|инженер/,()=>{setField(3);return ['about','For me, engineering means turning a model into working code that other people can run and check.']}],
 [/future|science|будущ|наук/,()=>{setField(4);return ['about','I follow how new technology changes industry and daily life over decades.']}],
 [/name|kanji|玄武|meaning/,()=>['about','玄武 is the guardian of the northern sky in East Asian astronomy, represented by seven lunar mansions.']],
 [/about|who|you|study|learn|interest|superintell|\bsi\b|кто|изуча|о себе/,()=>['about','I study superintelligence independently and learn in public by building small models. Each arm of the galaxy stands for one field of interest.']],
 [/home|back|start|главн|назад|домой/,()=>['home','Back at the start.']],
 [/help|what can|\?$/,()=>[null,'This guide uses prepared answers, not a live language model. Try "how do models scale", "1e24 FLOP", "temperature 750" or "contact".']],
];
function route(raw){const q=raw.toLowerCase().trim();
 const m=q.match(/(\d(?:\.\d+)?)?\s*(?:e\+?|\^\s*|x\s*10\^?|\*\s*10\^?|×\s*10\^?)(\d{2})\b/);
 if(m&&/e\+?\d{2}|\^|flop|compute/.test(q)){const lc=+m[2]+Math.log10(m[1]?Math.max(+m[1],.1):1);st.lc=cl(lc,19,26);syncC();const r=scale(st.lc);
  return ['scaling',(st.lc!==lc?'The slider covers 10¹⁹ to 10²⁶ FLOP. ':'')+'At '+sci(st.lc)+' FLOP the best fit is about '+big(r.N)+' parameters trained on '+big(r.D)+' tokens, for a loss of '+r.L.toFixed(3)+'.']}
 const n=num(q);
 if(n!==null){if(/temp|kelvin|\d\s*k\b|темп/.test(q))return setM('T',n,'Temperature','K');if(/press|\d\s*pa\b|давл/.test(q))return setM('P',n,'Pressure','Pa');if(/flow|gas|sccm|поток/.test(q))return setM('F',n,'Gas flow','sccm');if(/time|\d\s*s(ec)?\b|врем/.test(q))return setM('S',n,'Time','s')}
 for(const [re,f] of INT)if(re.test(q))return f();
 return [null,'I do not have a prepared answer for that. This guide is not a live language model. Try asking about scaling, projects, my interests or contact.']}
function ask(q){q=q.trim();if(!q)return;const [v,a]=route(q);if(v&&v!==st.view)show(v);say(q,a)}
$('#ask').onsubmit=e=>{e.preventDefault();const i=$('#q');ask(i.value);i.value='';if(narrow())i.blur()};
$('#q').placeholder=innerWidth<520?'Ask a question':'Ask about scaling, projects or contact';

addEventListener('keydown',e=>{if(st.intro){if(e.key!=='Tab'){endIntro()}return}
 const typing=e.target.id==='q';
 if((e.code==='Slash'&&!typing)||((e.metaKey||e.ctrlKey)&&e.code==='KeyK')){e.preventDefault();$('#q').focus();return}
 if(e.key==='Escape'){if(typing){$('#q').blur()}if(!$('#ans').hidden)hideAns();else if(st.view!=='home')show('home');return}
 if(!typing&&e.target.tagName!=='INPUT'&&S){if(e.key==='ArrowLeft'){st.yaw-=.15;dirty=true}if(e.key==='ArrowRight'){st.yaw+=.15;dirty=true}}});

function setPause(p){st.paused=p;$('#pause').setAttribute('aria-pressed',p);$('#pause').textContent=p?'Play motion':'Pause motion';dirty=true}
$('#pause').onclick=()=>setPause(!st.paused);setPause(RM);

/* pointer */
const cv=$('#gl');let drag=null;
cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId);cv.classList.add('drag')});
cv.addEventListener('pointerup',()=>{drag=null;cv.classList.remove('drag')});cv.addEventListener('pointercancel',()=>{drag=null;cv.classList.remove('drag')});
addEventListener('pointermove',e=>{if(drag){st.yaw-=(e.clientX-drag[0])*.005;st.pitch=cl(st.pitch+(e.clientY-drag[1])*.003,-.5,.7);drag=[e.clientX,e.clientY];dirty=true}
 else if(e.pointerType==='mouse'&&!st.paused){st.mx=e.clientX/innerWidth*2-1;st.my=e.clientY/innerHeight*2-1}});
$('#main').addEventListener('scroll',()=>dirty=true,{passive:true});

function step(dt,draw=true){st.clock+=dt;repStep(dt);if(!S)return;
 const live=!st.paused;if(live||st.intro)S.t+=dt;
 const k=live?1-Math.exp(-dt*6):1;
 st.sx=mix(st.sx,st.mx,k*.5);st.sy=mix(st.sy,st.my,k*.5);st.lcs=mix(st.lcs,st.lc,live?1-Math.exp(-dt*8):1);
 const r=scale(st.lcs);S.s=[(Math.log10(r.N)-7.5)/5,(Math.log10(r.D)-8.8)/5,0,0];
 const m=st.m,film=rate(m.T,m.P,m.F)*.3*m.S;
 const wt=[(m.T-300)/500,(m.P-10)/190,(m.F-10)/290,cl((Math.log10(film)+4)/3.5)];
 S.w=wt.map((x,i)=>mix(S.w[i],x,k));S.arm=st.field;S.armK=.75;
 if(st.intro)introStep(dt);
 else{const i=VIEWS.indexOf(st.view),tg=target(i);
  if(tr<1){tr=Math.min(1,tr+dt/2.1);const e=tr<.5?4*tr*tr*tr:1-Math.pow(-2*tr+2,3)/2;
   for(const key in tg)cur[key]=mix(from[key],tg[key],e);
   cur.hole=tg.hole?sm(.45,1,tr):from.hole*(1-sm(0,.4,tr));cur.hor=tg.hor?sm(.4,1,tr):from.hor*(1-sm(0,.4,tr));
   if(i===0||from.hole>0){cur.dist=i===0?mix(from.dist,26,e):cur.dist}
   S.m=Math.max(tr,1e-4);if(tr>=1){S.A=S.B=i;S.m=0;cur=tg}}
  else{for(const key in tg)cur[key]=key==='yaw'||key==='pitch'||(!narrow()&&(key==='fov'||key==='cy'))?mix(cur[key],tg[key],live?1-Math.exp(-dt*8):1):tg[key]}
  apply(cur);
  S.shade=narrow()&&i>0&&i<4?[.55,.35]:[-1,1];}
 if(draw)ENG.draw();}

const start=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home';
if(!ENG)B.classList.add('nogl');
if(S)S.t=20;
show(start,true);
if(ENG&&!RM&&!Q.has('skip')&&start==='home'){st.intro=true;B.classList.add('intro');introStep(0)}
if(ENG){cv.addEventListener('webglcontextlost',e=>{e.preventDefault();endIntro();B.classList.add('nogl');lost=true})}
addEventListener('resize',()=>{measure();if(ENG)ENG.resize();dirty=true});document.fonts.ready.then(()=>{measure();dirty=true});
let lost=false,last=0,acc=0,nf=0,slow=0;
function loop(now){requestAnimationFrame(loop);const dt=Math.min(.1,Math.max(0,(now-last)/1000)||.016);last=now;if(lost)return;
 const need=S&&(!st.paused||st.intro||dirty||tr<1);
 if(S&&st.paused&&tr<1){tr=.9999}
 step(dt,need);dirty=false;
 if(need&&!st.paused){acc+=dt;nf++;if(acc>1.5){const avg=acc/nf;acc=0;nf=0;
  if(avg>1/38&&S.scale>.5){S.scale=Math.max(.5,S.scale-.15);S.count=Math.max(.45,S.count-.15);ENG.resize()}}}}
if(!CAP)requestAnimationFrame(loop);else{B.classList.add('cap');step(0)}
window.APP={st,S,show,ask,step,endIntro,syncC,syncM,setField,scale,rate,route,hideAns};
})();
