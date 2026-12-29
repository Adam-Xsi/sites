const SCENE_FS="#version 300 es\nprecision highp float;\n#define NB 20\n#define NS 3\nin vec2 uv;out vec4 o;\nuniform vec2 res,shift;\nuniform float time,fov,expo,haze,caus,warm,glow,plasma,disc,dgap,dy,shaft,steps,dens,slit,gap,film,dawn;\nuniform vec3 ro,ta,L,tint;\nuniform vec3 bmin[NB],bmax[NB];\nuniform sampler2D nz;\nvec3 AX,AY;\nfloat n2(vec2 p){return textureLod(nz,p/256.,0.).r;}\nfloat fbm(vec2 p){return n2(p)*.55+n2(p*2.03+17.)*.3+n2(p*4.1+41.)*.15;}\nvec3 inv(vec3 d){return 1./(d+vec3(lessThan(abs(d),vec3(1e-5)))*2e-5);}\nvec2 box(vec3 r,vec3 iv,vec3 a,vec3 b){vec3 t0=(a-r)*iv,t1=(b-r)*iv;vec3 mn=min(t0,t1),mx=max(t0,t1);return vec2(max(max(mn.x,mn.y),mn.z),min(min(mx.x,mx.y),mx.z));}\nfloat cyl(vec3 r,vec3 d,float y0,float y1,float R,out vec3 n){\n  float t=1e9;n=vec3(0,1,0);\n  float a=dot(d.xz,d.xz),b=dot(r.xz,d.xz),c=dot(r.xz,r.xz)-R*R,h=b*b-a*c;\n  if(h>0.&&a>1e-6){float s=(-b-sqrt(h))/a;float y=r.y+d.y*s;if(s>0.&&y>y0&&y<y1){t=s;n=vec3((r.x+d.x*s)/R,0,(r.z+d.z*s)/R);}}\n  if(abs(d.y)>1e-5){float yc=d.y<0.?y1:y0;float s=(yc-r.y)/d.y;vec2 q=r.xz+d.xz*s;if(s>0.&&s<t&&dot(q,q)<R*R){t=s;n=vec3(0,-sign(d.y),0);}}\n  return t;}\nfloat trace(vec3 r,vec3 d,out vec3 n,out int id){\n  vec3 iv=inv(d);\n  float t=1e9;id=-1;n=vec3(0,1,0);\n  if(d.y<0.){t=-r.y/d.y;id=100;}\n  for(int i=0;i<NB;i++){vec2 h=box(r,iv,bmin[i],bmax[i]);if(h.x<h.y&&h.x>0.&&h.x<t){t=h.x;id=i;}}\n  if(id>=0&&id<100){vec3 p=r+d*t;vec3 c=(bmin[id]+bmax[id])*.5,e=(bmax[id]-bmin[id])*.5;vec3 q=(p-c)/e;vec3 aq=abs(q);\n    n=aq.x>aq.y&&aq.x>aq.z?vec3(sign(q.x),0,0):(aq.y>aq.z?vec3(0,sign(q.y),0):vec3(0,0,sign(q.z)));}\n  if(disc>.01){for(int k=0;k<3;k++){float y=dy+float(k-1)*dgap;float th=k==1?.5+film*1.6:1.4;float R=(k==1?9.5:11.5)*disc;vec3 nn;float s=cyl(r,d,y-th*.5,y+th*.5,R,nn);if(s<t){t=s;n=nn;id=200+k;}}}\n  return t;}\nfloat vis(vec3 p){vec3 iv=1./L;for(int i=0;i<NS;i++){vec2 h=box(p,iv,bmin[i],bmax[i]);if(h.x<h.y&&h.y>0.)return 0.;}return 1.;}\nfloat svis(vec3 p){vec3 iv=1./L;float v=1.;\n  for(int i=0;i<NS;i++){vec2 h=box(p,iv,bmin[i],bmax[i]);if(h.y>0.){float pen=(h.y-h.x)/(.2+max(h.x,0.)*.02);v=min(v,1.-clamp(pen*.5+.5,0.,1.));}}\n  return v;}\n// light broken into shafts, as if by high dust banks or roof slots\nfloat gobo(vec3 p){\n  vec2 u=vec2(dot(p,AX),dot(p,AY));\n  float a1=n2(u*vec2(.09,.03)+vec2(time*.04,0.));\n  float a2=n2(u*vec2(.23,.05)+vec2(-time*.05,19.));\n  float ray=smoothstep(.5,.78,a1*.7+a2*.3);\n  float x=abs(fract(u.x/34.+u.y*.01+time*.006)-.5);\n  float slot=(1.-smoothstep(.12,.24,x))*(.4+.6*smoothstep(.2,.6,n2(vec2(u.y*.04,3.))));\n  return mix(1.,.1+3.2*ray*ray,shaft)*mix(1.,.3+1.8*slot,slit);}\nvec3 sunC(){return mix(vec3(1.,.40,.09),vec3(1.,.58,.22),warm);}\nvec3 sky(vec3 d){\n  float m=max(dot(d,L),0.);\n  vec3 hor=mix(vec3(.85,.25,.045),vec3(.20,.085,.02),warm);\n  vec3 top=mix(vec3(.20,.05,.01),vec3(.02,.01,.004),warm);\n  vec3 c=mix(hor,top,smoothstep(-.02,.7,d.y));\n  c+=sunC()*(pow(m,8.)*.5+pow(m,60.)*1.+pow(m,600.)*3.)*(1.-warm*.85);\n  return c*haze*tint;}\n// soft ripple caustics\nfloat caustic(vec2 p){\n  float t=time*.45;vec2 q=p;float acc=0.;\n  for(int i=0;i<4;i++){float fi=float(i)+1.;q+=vec2(.7/fi*sin(fi*q.y+t+.3*fi)+.8,.4/fi*sin(q.x+t+.3*fi)+1.6);}\n  float v=.5+.5*sin(q.x*1.2);float w=.5+.5*sin(q.y*1.4+q.x*.3);\n  return pow(v,10.)+pow(w,12.)*.6+v*w*.12;}\nconst vec3 cold=vec3(.40,.82,1.);\nvec3 shade(vec3 p,vec3 n,int id,bool cheap){\n  vec2 st=abs(n.x)>.5?p.zy:(abs(n.z)>.5?p.xy:p.xz);\n  float alb=.2,det=1.;float edge=0.;\n  if(id<100){\n    vec3 c0=(bmin[id]+bmax[id])*.5,e=(bmax[id]-bmin[id])*.5;vec3 dd=e-abs(p-c0)+abs(n)*1e3;\n    float ed=min(min(dd.x,dd.y),dd.z);\n    if(id<9){\n      vec2 ls=st-vec2(abs(n.x)>.5?0.:c0.x,0.);\n      float g=fbm(ls*.3);\n      vec2 cell=vec2(8.,4.);vec2 f=(.5-abs(fract(ls/cell)-.5))*cell;\n      float seam=smoothstep(0.,.14,min(f.x,f.y));\n      float streak=n2(vec2(ls.x*1.1,ls.y*.05));\n      det=(.6+.7*g)*(.75+.45*streak)*mix(.65,1.,seam);\n      if(id<2){float band=abs(fract(ls.y/30.)-.5);det*=mix(.45,1.,smoothstep(.0,.006,band));float rv=abs(fract(ls.x/3.)-.5);det*=mix(.72,1.,smoothstep(.0,.08,rv));}\n      edge=1.-smoothstep(0.,.35,ed);\n    }else det=.8+.4*n2(vec2(st.x*.5,0.));\n  }else{alb=.4;det=.85+.15*sin(length(p.xz)*2.5);\n    if(id==201&&abs(n.y)>.5){vec2 g=abs(fract(p.xz/1.8)-.5);det*=mix(.5,1.,smoothstep(0.,.07,.5-max(g.x,g.y)));}}\n  vec3 A=vec3(alb,alb*.85,alb*.72)*det;\n  float ndl=max(dot(n,L),0.);\n  float sh=0.;if(ndl>0.)sh=(cheap?vis(p+n*.05):svis(p+n*.05))*gobo(p);\n  vec3 c=A*sunC()*ndl*sh*5.*glow;\n  vec3 amb=sky(normalize(vec3(n.x,.3,n.z)))*.12+vec3(.01,.005,.002);\n  float ao=abs(n.y)>.5?1.:.5+.5*smoothstep(0.,16.,p.y);\n  c+=A*amb*ao;\n  c+=sunC()*edge*.05*glow*(.4+p.y/80.);\n  if(id<2&&abs(n.x)>.5&&n.x*p.x<0.)c+=A*sunC()*(.6+4.*smoothstep(10.,-10.,p.z))*glow*smoothstep(0.,1.5,gap);\n  if(caus>0.&&abs(n.y)<.5&&id<3){\n    float fall=exp(-p.y/(12.+warm*22.));\n    if(fall>.03){vec2 cq=vec2(st.x*.42,st.y*.75);float k=caustic(cq)*.75+caustic(cq*1.7+5.)*.4;k=k*k*1.4;k*=.25+1.3*n2(st*vec2(.1,.25)+vec2(time*.1,0));\n      float mask=smoothstep(.3,.75,n2(st*.04+vec2(time*.02,3.)));mask=mix(mask,.15+.85*mask,warm);\n      c+=A*vec3(1.,.6,.22)*(k*7.+.15)*fall*mask*caus;}}\n  if(disc>.01){vec3 q=p-vec3(0,dy,0);float r=length(q);\n    float l=plasma*disc/(1.+r*r*.01);\n    c+=A*cold*l*max(dot(n,-q/r),.1)*2.5;\n    if(id>=200){float rr=length(p.xz);\n      if((id==200&&n.y>.5)||(id==202&&n.y<-.5))c+=cold*plasma*.45*smoothstep(11.5,2.,rr)*(.7+.3*sin(rr*1.5-time*2.));\n      if(id==201)c+=cold*plasma*(abs(n.y)>.5?.06:.9)*det;}}\n  return c;}\n// beam through the gap of the monolith\nfloat beam(vec3 p){if(p.z<13.)return 0.;float s=p.z/max(-L.z,.05);vec3 q=p+L*s;\n  float w=gap+1.+s*.03;return (1.-smoothstep(w*.6,w*1.3,abs(q.x)))*(1.-smoothstep(70.,84.,q.y))*smoothstep(0.,.6,gap)*exp(-s*.006);}\nvec3 fog(vec3 c,vec3 r,vec3 d,float t,float jit,float nst){\n  float T=min(t,560.);\n  float m=dot(d,L);float g=.68;float ph=min((1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.12,2.5);\n  vec3 acc=vec3(0);float tr=1.;\n  vec3 amb=sky(normalize(vec3(d.x,max(d.y,0.)*.6,d.z)))*.42;\n  vec3 sun=sunC()*(.22+ph*1.4)*glow*tint;\n  float prev=0.;\n  for(int i=0;i<40;i++){if(float(i)>=nst)break;\n    float a=(float(i)+jit)/nst;float s=T*(a*.4+a*a*.6);float b=(float(i)+1.)/nst;float e=T*(b*.4+b*b*.6);float ds=e-prev;prev=e;\n    vec3 p=r+d*s;\n    float dn=dens*(.4+1.5*exp(-p.y/20.))*(.35+.65*smoothstep(20.,200.,s))*(.6+.8*n2(p.xz*.04+p.y*.05+vec2(time*.08,0.)));\n    float v=vis(p);if(v>0.){float bm=beam(p);v=gobo(p)*mix(.02,1.,dawn)+bm*mix(3.,4.,dawn);}\n    float ext=exp(-dn*ds);\n    acc+=tr*(1.-ext)*(amb+sun*v);tr*=ext;}\n  if(disc>.01){vec3 q=vec3(0,dy,0)-r;float tc=clamp(dot(q,d),0.,t);vec3 w=q-d*tc;w.y*=1.8;acc+=cold*plasma*disc*.18*exp(-dot(w,w)*.012);}\n  // luminous core in the gap\n  if(abs(d.z)>1e-4){float s=(-6.-r.z)/d.z;if(s>0.&&s<t){vec3 q=r+d*s;float core=(1.-smoothstep(gap*.2,gap*1.1+.3,abs(q.x)))*(1.-smoothstep(60.,92.,q.y))*smoothstep(.05,.5,gap)*(1.-smoothstep(6.,14.,gap));acc+=sunC()*core*glow*mix(4.,.4,dawn);float halo=exp(-abs(q.x)/(4.+gap))*(1.-smoothstep(50.,110.,q.y))*smoothstep(.05,.5,gap);acc+=sunC()*halo*.5*(1.-dawn);}}\n  return acc+tr*c;}\nvoid main(){\n  AX=normalize(cross(L,vec3(0,1,0)));AY=cross(AX,L);\n  vec2 p=(uv*2.-1.);p.x*=res.x/res.y;p-=shift;\n  vec3 fw=ta-ro;float hd=length(fw.xz);vec3 f=vec3(fw.x/hd,0,fw.z/hd);vec3 rt=vec3(-f.z,0,f.x);vec3 up=vec3(0,1,0);\n  p.y+=fw.y/hd*fov;\n  vec3 d=normalize(f*fov+rt*p.x+up*p.y);\n  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));\n  vec3 n;int id;float t=trace(ro,d,n,id);\n  vec3 c;\n  if(id<0)c=sky(d);\n  else if(id==100){\n    vec3 P=ro+d*t;float fade=exp(-t*.01);\n    vec2 w=vec2(n2(P.xz*vec2(.7,1.8)+vec2(time*.5,time*.8)),n2(P.zx*vec2(2.2,.9)-vec2(time*.6,0)))-.5;\n    w+=(vec2(n2(P.xz*4.+time),n2(P.xz*4.+50.-time))-.5)*.5;\n    vec3 wn=normalize(vec3(w.x*.03*fade,1,w.y*.05*fade));\n    vec3 rd=reflect(d,wn);rd.y=abs(rd.y)+.002;rd=normalize(rd);\n    vec3 m;int i2;vec3 P2=P+vec3(0,.01,0);float t2=trace(P2,rd,m,i2);\n    vec3 rc=i2<0?sky(rd):shade(P2+rd*t2,m,i2,true);\n    rc=fog(rc,P2,rd,t2,jit,max(6.,floor(steps*.4)));\n    float fr=.22+.7*pow(1.-max(dot(-d,wn),0.),3.);\n    c=rc*fr*.75+sunC()*vis(P2)*gobo(P2)*.02*glow+vec3(.006,.003,.0015);\n  }else c=shade(ro+d*t,n,id,false);\n  c=fog(c,ro,d,t,jit,steps)*expo;\n  o=vec4(sqrt(c/(1.+c)),1.);\n}";
const POST_FS="#version 300 es\nprecision highp float;\nin vec2 uv;out vec4 o;\nuniform sampler2D tex;uniform float time,fx,fade;\nfloat h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nvec3 dec(vec3 c){c=min(c*c,.99);return c/(1.-c);}\nvec3 tm(vec3 x){float l=max(max(x.r,x.g),x.b);float m=1.-exp(-l*1.1);vec3 c=x/max(l,1e-4);vec3 per=1.-exp(-x*1.1);vec3 r=mix(c*m,per,.5);if(c.r>c.b)r=mix(r,vec3(1.,.86,.66)*m,smoothstep(2.,8.,l)*.5);return r;}\nvoid main(){\n  vec2 q=uv-.5;vec2 u=uv;u.x+=fx*.004*sin(uv.y*9.+time*3.);\n  vec2 px=1./vec2(textureSize(tex,0));\n  vec3 c=texture(tex,u).rgb*.36+(texture(tex,u+px*.7).rgb+texture(tex,u-px*.7).rgb+texture(tex,u+px*vec2(.7,-.7)).rgb+texture(tex,u+px*vec2(-.7,.7)).rgb)*.16;\n  if(fx>.001){vec2 off=q*.012*fx;c.r=mix(c.r,texture(tex,u+off).r,.8);c.b=mix(c.b,texture(tex,u-off).b,.8);\n    c=mix(c,max(c,texture(tex,u+vec2(.018*fx,0)).rgb),.6*fx);}\n  vec3 b=dec(textureLod(tex,u,3.).rgb)*.4+dec(textureLod(tex,u,5.).rgb)*.6;\n  vec3 l=dec(c);l+=max(b-.5,0.)*.3;\n  float lum=dot(l,vec3(.3,.6,.1));l=mix(l,vec3(lum)*vec3(1.3,1.,.75),fx*.35);\n  vec3 m=pow(tm(l*1.5),vec3(1./2.2));\n  m=mix(m,m*m*(3.-2.*m),.6);\n  m*=1.-1.1*dot(q,q);\n  m+=(h12(gl_FragCoord.xy+fract(time*7.)*400.)-.5)*.03;\n  o=vec4(max(m,0.)*fade,1.);\n}";

const Engine=(()=>{
const VS='#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
const NB=20;const kk=new Float32Array(NB*2);
function init(cv){
  const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
  if(!gl)return null;
  function prog(fs){const pr=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));gl.attachShader(pr,sh);}
    gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
    const U={};const n=gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(pr,i);U[a.name.replace('[0]','')]=gl.getUniformLocation(pr,a.name);}return {pr,U};}
  const A=prog(SCENE_FS),B=prog(POST_FS);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const nd=new Uint8Array(256*256);let s=7;for(let i=0;i<nd.length;i++){s=(s*16807)%2147483647;nd[i]=(s>>8)&255;}
  const nt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,nt);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,nd);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const rt=gl.createTexture(),fb=gl.createFramebuffer();let rw=0,rh=0;
  const mn=new Float32Array(NB*3),mx=new Float32Array(NB*3);
  const F=['time','fov','expo','haze','caus','warm','glow','plasma','disc','dgap','dy','shaft','steps','dens','slit','gap','film','dawn'];
  function render(S,scale){
    const w=Math.max(2,Math.round(cv.width*scale)),h=Math.max(2,Math.round(cv.height*scale));
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,rt);
    if(w!==rw||h!==rh){rw=w;rh=h;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rt,0);}
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.useProgram(A.pr);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,nt);gl.uniform1i(A.U.nz,0);
    gl.uniform2f(A.U.res,w,h);gl.uniform2f(A.U.shift,S.shift[0],S.shift[1]);
    for(const k of F)if(A.U[k])gl.uniform1f(A.U[k],S[k]);
    for(const k of ['ro','ta','L','tint'])gl.uniform3fv(A.U[k],S[k]);
    for(let i=0;i<NB;i++){const b=S.boxes[i]||[0,-50,0,1,-49,1];mn.set(b.slice(0,3),i*3);mx.set(b.slice(3,6),i*3);kk[i*2]=b[6]||0;kk[i*2+1]=b[7]||0;}
    gl.uniform3fv(A.U.bmin,mn);gl.uniform3fv(A.U.bmax,mx);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(B.pr);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,rt);gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(B.U.tex,1);gl.uniform1f(B.U.time,S.time);gl.uniform1f(B.U.fx,S.fx||0);gl.uniform1f(B.U.fade,S.fade==null?1:S.fade);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {render,gl};
}
return {init};
})();

const World=(()=>{
const base={az:.16,dist:170,h:4,ty:42,fov:1.9,sx:.5,sy:0,gap:3,laz:-.14,lel:.5,expo:1,haze:1,caus:1.1,warm:0,glow:1,disc:0,dy:15,shaft:.9,dens:.006,slit:0,fins:0,tint:[1,1,1]};
const V={
 arrival:{...base},
 process:{...base,az:.3,dist:100,h:22,ty:20,fov:1.9,sx:0,gap:15,laz:-.3,lel:.6,disc:1,haze:.55,caus:.9,warm:.4,dens:.005,shaft:.8},
 study:{...base,az:-.4,dist:150,h:8,ty:36,fov:1.9,sx:0,gap:6,laz:.5,lel:.95,haze:.5,caus:1.25,warm:1,dens:.0045,shaft:.6,slit:.5,fins:1,expo:1.3,glow:1.4},
 contact:{...base,az:0,dist:230,h:6,ty:36,fov:2.0,sx:0,gap:4,laz:.001,lel:.3,haze:.9,caus:.7,warm:.1,dens:.0055,shaft:.8},
};
function boxes(v,sel){
  const g=v.gap,f=v.fins,B=[];
  B.push([-g-22,-1,-13,-g,92,13]);
  B.push([g,-1,-13,g+22,92,13]);
  // a low rear wall that rises for the study view
  B.push([-90,-2,-46,90,-1+f*46,-40]);
  B.push([-g-28,-1,-18,-g,2,18]);
  B.push([g,-1,-18,g+28,2,18]);
  
  B.push([-g-32,-1,-22,-g,.8,22]);
  B.push([g,-1,-22,g+32,.8,22]);
  B.push([-g-24,-1,-10,-g-22,60,10]);
  B.push([g+22,-1,-10,g+24,60,10]);
  B.push([-330,-1,-420,-270,200,-370]);
  B.push([-200,-1,-520,-165,150,-490]);
  B.push([260,-1,-430,320,230,-380]);
  B.push([420,-1,-250,460,130,-210]);
  B.push([-460,-1,-220,-420,110,-180]);
  return B;}
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
function state(v,x,sel){
  const ro=[Math.sin(v.az)*v.dist,v.h,Math.cos(v.az)*v.dist];
  const L=norm([Math.sin(v.laz)*Math.cos(v.lel),Math.sin(v.lel),-Math.cos(v.laz)*Math.cos(v.lel)]);
  return {dawn:1,...v,ro,ta:[0,v.ty,0],L,shift:[v.sx,v.sy],boxes:boxes(v,sel),steps:24,time:10,plasma:1,dgap:5,film:.3,...x};
}
return {V,state,boxes};
})();

const APP=(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const Q=new URLSearchParams(location.search),CAP=Q.has('capture');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};

const cv=$('#gl'),dust=$('#dust'),dx=dust.getContext('2d'),scrim=$('#scrim');
let E=null;
try{if(!Q.has('nogl'))E=Engine.init(cv)}catch(e){E=null;window.__glerr=String(e)}
if(!E)document.documentElement.classList.add('nogl');
const clone=v=>({...v,tint:[...v.tint]});
const mixv=(a,b,t)=>{const o={};for(const k in b)o[k]=Array.isArray(b[k])?b[k].map((x,i)=>lerp(a[k][i],x,t)):lerp(a[k],b[k],t);return o};
const INTRO=7.5;
const G={view:'arrival',t:0,clock:12,intro:0,from:null,cur:clone(World.V.arrival),tr:1,ui:0,px:0,py:0,mx:0,my:0,paused:RM,scale:CAP?+(Q.get('scale')||.6):.7,steps:CAP?18:20,scrim:1,fx:0,field:0,fieldv:0,dirty:true};

// ---------- model
const D={T:673,P:50,F:100,S:60},M={...D},U={T:'K',P:'Pa',F:'sccm',S:'s'};
const rate=(T,P,F)=>.02*F*Math.exp(-.5/(8.617e-5*T))*Math.sqrt(P/100);
function fmt(nm){const u=[[1,'nm'],[1e-3,'pm'],[1e-6,'fm'],[1e-9,'am']];let k=u.find(x=>nm>=x[0])||u[3];const v=nm/k[0];return [v>=100?v.toFixed(0):v>=10?v.toFixed(1):v.toFixed(2),k[1]]}
const out=(k,v)=>$$('[data-o='+k+']').forEach(e=>e.textContent=v);
const fill=e=>e.style.setProperty('--v',(e.value-e.min)/(e.max-e.min)*100+'%');
const SC={plasma:1,dgap:5,film:.3,heat:.75,tau:1.5},TG={...SC};
function sync(){
 const r=rate(M.T,M.P,M.F),f=r*.3*M.S,a=fmt(r),b=fmt(f);
 out('rate',a[0]);out('rateu',a[1]+'/s');out('film',b[0]);out('filmu',b[1]);out('T',M.T+' K');
 for(const k in M){const e=$('#'+k);e.value=M[k];fill(e);$('#o-'+k).textContent=M[k]+' '+U[k]}
 TG.plasma=.45+1.1*clamp((Math.log10(r)+7)/5.3);TG.dgap=7-3.5*(M.P-10)/190;TG.film=clamp((Math.log10(f)+6)/5.5);TG.heat=(M.T-300)/500;
 kick('chart');G.dirty=true}
for(const k in M)$('#'+k).addEventListener('input',e=>{M[k]=+e.target.value;sync()});
$('#reset').onclick=()=>{Object.assign(M,D);sync()};

// ---------- scattering
const A={tau:1.5,alp:1.3};
const trans=l=>Math.exp(-A.tau*Math.pow(l/550,-A.alp));
function syncA(){
 for(const k in A){const e=$('#'+k);e.value=A[k];fill(e)}
 $('#o-tau').textContent=A.tau.toFixed(2);$('#o-alp').textContent=A.alp.toFixed(1);
 $('#o-tr').textContent=(trans(550)*100).toFixed(1)+'%';
 const c=[610,550,465].map(trans),m=Math.max(...c,1e-6),br=.35+.65*Math.sqrt(m);
 $('#sw').style.background='rgb('+c.map(x=>Math.round(255*br*Math.pow(x/m,1/2.2))).join(',')+')';
 TG.tau=A.tau;kick('spec');G.dirty=true}
for(const k in A)$('#'+k).addEventListener('input',e=>{A[k]=+e.target.value;syncA()});

// ---------- analogue instrument screens
const SCR={};
function kick(id,amt=.5){const s=SCR[id];if(s){s.k=Math.max(s.k,amt);s.on=true}}
function plot(id,c,w,h){
 c.fillStyle='#120904';c.fillRect(0,0,w,h);
 const L=14,R=w-14,T=14,B=h-26;
 c.strokeStyle='rgba(232,148,58,.16)';c.lineWidth=1;c.beginPath();
 for(let i=0;i<=10;i++){const x=L+(R-L)*i/10;c.moveTo(x,T);c.lineTo(x,B)}
 for(let i=0;i<=4;i++){const y=T+(B-T)*i/4;c.moveTo(L,y);c.lineTo(R,y)}c.stroke();
 c.font='11px "Plex Mono",monospace';c.fillStyle='#D2B08A';
 let fn,X0,X1,lab;
 if(id==='chart'){X0=300;X1=800;fn=x=>clamp((Math.log10(rate(x,M.P,M.F))+8.5)/7);lab=['300 K','log scale','800 K']}
 else{X0=400;X1=700;fn=trans;lab=['400 nm','transmission','700 nm']}
 const X=x=>L+(R-L)*(x-X0)/(X1-X0),Y=x=>B-(B-T)*fn(x);
 c.textAlign='left';c.fillText(lab[0],L,h-9);c.textAlign='center';c.fillText(lab[1],w/2,h-9);c.textAlign='right';c.fillText(lab[2],R,h-9);
 c.beginPath();for(let i=0;i<=80;i++){const x=lerp(X0,X1,i/80);i?c.lineTo(X(x),Y(x)):c.moveTo(X(x),Y(x))}
 c.strokeStyle='#F0A04A';c.lineWidth=2;c.shadowColor='#E8943A';c.shadowBlur=8;c.stroke();c.shadowBlur=0;
 c.lineTo(R,B);c.lineTo(L,B);c.fillStyle='rgba(232,148,58,.12)';c.fill();
 const pts=id==='chart'?[M.T]:[465,550,610];
 for(const p of pts){c.strokeStyle='rgba(159,211,214,.4)';c.lineWidth=1;c.beginPath();c.moveTo(X(p),T);c.lineTo(X(p),B);c.stroke();c.fillStyle='#9FD3D6';c.beginPath();c.arc(X(p),Y(p),4,0,7);c.fill()}
}
for(const id of ['chart','spec']){const el=$('#'+id),buf=document.createElement('canvas');SCR[id]={el,c:el.getContext('2d'),buf,b:buf.getContext('2d'),k:0,on:true,w:0,h:0}}
function drawScr(id,dt){
 const s=SCR[id],w=s.el.clientWidth,h=s.el.clientHeight;if(!w)return;
 const r=Math.min(devicePixelRatio||1,2);
 if(w!==s.w||h!==s.h){s.w=w;s.h=h;s.el.width=s.buf.width=w*r;s.el.height=s.buf.height=h*r;s.on=true}
 const still=G.paused;
 if(still&&!s.on)return;
 if(s.on){s.b.setTransform(r,0,0,r,0,0);plot(id,s.b,w,h);s.on=false}
 s.k=still?0:Math.max(0,s.k-dt*1.1);
 const c=s.c,k=s.k,t=G.clock;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
 c.fillStyle='#120904';c.fillRect(0,0,w*r,h*r);
 const n=still?1:30,sh=h*r/n;
 for(let i=0;i<n;i++){const v=i/n-.5,bend=still?0:(v*v*6+Math.sin(i*.5+t*9)*10*k)*r,ins=still?0:v*v*10*r;
  c.drawImage(s.buf,0,i*sh,w*r,sh+1,ins+bend,i*sh,w*r-ins*2,sh+1)}
 if(!still){c.globalCompositeOperation='lighter';c.globalAlpha=.1+.3*k;c.drawImage(s.buf,(4+12*k)*r,0);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  const y=((t*.12)%1.4-.2)*h*r,g=c.createLinearGradient(0,y-30*r,0,y+30*r);g.addColorStop(0,'rgba(232,148,58,0)');g.addColorStop(.5,'rgba(232,148,58,.07)');g.addColorStop(1,'rgba(232,148,58,0)');c.fillStyle=g;c.fillRect(0,y-30*r,w*r,60*r);
  if(k>0){c.globalCompositeOperation='saturation';c.fillStyle='rgba(128,128,128,'+k*.6+')';c.fillRect(0,0,w*r,h*r);c.globalCompositeOperation='source-over'}}
}

// ---------- views
const chrome=[$('.top'),$('.foot')];
function show(v,instant){
 if(!World.V[v])v='arrival';
 if(G.intro<INTRO&&v!=='arrival')endIntro();
 const changed=v!==G.view;
 $$('.view').forEach(s=>s.hidden=s.id!==v);
 $$('nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 
 if(changed||instant){G.from=clone(G.cur);G.view=v;G.tr=instant||RM?1:0;G.ui=instant||RM?9:0;if(G.tr===1)G.cur=target();if(innerWidth<1000&&changed)scrollTo(0,0)}
 kick('chart',1);kick('spec',1);G.dirty=true;applyUI()}
function target(){const v=clone(World.V[G.view]);
 if(G.view==='process'){v.tint=[1,1.08-SC.heat*.16,1.15-SC.heat*.3];v.dens=.004+.003*(1-(SC.dgap-3.5)/3.5)}
 if(G.view==='study'){v.laz=.1+G.fieldv*.25;v.gap=4+G.fieldv*2;v.dens=.0025+SC.tau*.0016}
 return v}
document.querySelector('.skip').addEventListener('click',function(e){e.preventDefault();var t=document.querySelector(this.getAttribute('href'));if(!t.hasAttribute('tabindex'))t.tabIndex=-1;t.focus()});
addEventListener('hashchange',()=>{const v=location.hash.slice(1)||'arrival';if(Object.hasOwn(World.V,v))show(v)});
$$('.fields button').forEach((b,i,all)=>b.onclick=()=>{all.forEach((o,j)=>{o.setAttribute('aria-expanded',j===i);$('#f'+j).hidden=j!==i});G.field=i;G.dirty=true});
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=['arrival','process','study','contact']['1234'.indexOf(e.key)];if(e.key.length===1&&k)location.hash=k;if(e.key==='Escape'&&G.intro<INTRO)endIntro()});
function endIntro(){G.intro=INTRO;$('#skipintro').hidden=true;G.dirty=true}
$('#skipintro').onclick=endIntro;
const pb=$('#pause');const setP=p=>{G.paused=p;pb.setAttribute('aria-pressed',p);pb.textContent=p?'Resume motion':'Pause motion';kick('chart',0);kick('spec',0);G.dirty=true};
pb.onclick=()=>setP(!G.paused);
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;G.mx=e.clientX/innerWidth*2-1;G.my=e.clientY/innerHeight*2-1});

function applyUI(){
 const intro=G.intro<INTRO,ch=intro?sm(5.6,7.2,G.intro):1;
 chrome.forEach(e=>{e.style.opacity=ch;e.style.visibility=ch<.02?'hidden':''});
 $$('#'+G.view+' [data-in]').forEach((e,i)=>{const a=intro?sm(5.2+i*.35,6.6+i*.35,G.intro):sm(0,1,(G.ui-.5-i*.18)/1.1);
  e.style.opacity=a;e.style.transform=a<1?'translateY('+((1-a)*14).toFixed(1)+'px)':'';e.style.visibility=a<.02?'hidden':''});
}

// ---------- frame
let W=0,H=0;
function resize(){const st=$('#stage');W=st.clientWidth;H=st.clientHeight;const r=Math.min(devicePixelRatio||1,1.5);cv.width=Math.round(W*r);cv.height=Math.round(H*r);dust.width=W;dust.height=H;G.dirty=true}
addEventListener('resize',resize);
let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const motes=Array.from({length:90},()=>[rnd(),rnd(),.3+rnd()*.7,rnd()*6]);
function drawDust(a){dx.clearRect(0,0,W,H);if(a<=0)return;
 for(const m of motes){const z=m[2],x=((m[0]+G.clock*.006*z-G.px*.02*z)%1+1)%1,y=((m[1]+Math.sin(G.clock*.2+m[3])*.02-G.clock*.002*z)%1+1)%1;
  dx.fillStyle='rgba(255,200,140,'+(.28*z*a*(.5+.5*Math.sin(G.clock*.7+m[3]))).toFixed(3)+')';dx.beginPath();dx.arc(x*W,y*H,z*1.5,0,7);dx.fill()}}
function step(dt,draw=true){
 G.t+=dt;if(!G.paused)G.clock+=dt;
 if(G.intro<INTRO){G.intro+=dt;if(G.intro>=INTRO)endIntro()}
 const k=RM?1:1-Math.exp(-dt*5);
 for(const q in SC)SC[q]=lerp(SC[q],TG[q],k);
 G.fieldv=lerp(G.fieldv,G.field,RM?1:1-Math.exp(-dt*1.5));
 if(!G.paused){G.px=lerp(G.px,G.mx,1-Math.exp(-dt*2));G.py=lerp(G.py,G.my,1-Math.exp(-dt*2))}
 const tg=target();
 if(G.tr<1){G.tr=Math.min(1,G.tr+dt/3);const e=ease(G.tr);G.cur=mixv(G.from,tg,e);G.cur.dist+=Math.sin(e*Math.PI)*25;G.fx=Math.sin(G.tr*Math.PI)*.8}else{G.cur=tg;G.fx=0}
 G.ui+=dt;
 const v=clone(G.cur);let fade=1;
 if(G.intro<INTRO){const t=G.intro,e=1-Math.pow(1-clamp(t/INTRO),3);
  fade=sm(0,1,t);v.dawn=sm(1.8,6.2,t);v.gap=lerp(.5,tg.gap,sm(1.4,6,t));v.haze=lerp(.03,tg.haze,v.dawn);v.glow=lerp(1.3,tg.glow,v.dawn);
  v.dist=lerp(tg.dist+70,tg.dist,e);v.h=lerp(2,tg.h,e);v.az=lerp(0,tg.az,sm(2.5,7.5,t));v.sx=lerp(0,tg.sx,sm(3.5,7.5,t));v.laz=lerp(.001,tg.laz,sm(2.5,7.5,t));v.caus*=sm(3,7,t);v.shaft=lerp(.6,tg.shaft,v.dawn)}
 const dr=G.intro<INTRO?sm(3,7.5,G.intro):1;v.az+=(Math.sin(G.clock*.07)*.025+G.px*.035)*dr;v.h+=G.py*-.8+1;v.laz+=Math.sin(G.clock*.05)*.03*dr;
 const asp=W/H;
 if(innerWidth<1000){v.sx=0;v.sy=-.08;v.fov*=clamp(asp/1.25,.62,1.05);if(G.view==='process')v.fov*=.95}
 else v.sx*=asp/1.6;
 G.scrim=lerp(G.scrim,G.view==='arrival'?1:.35,RM?1:1-Math.exp(-dt*3));
 if(!draw)return;
 const hd=((Math.round(-v.az*180/Math.PI)%360)+360)%360;$('#where').textContent=E?'Heading '+String(hd).padStart(3,'0')+'°':'';
 applyUI();scrim.style.setProperty('--scrim',(G.scrim*(G.intro<INTRO?sm(4.5,7,G.intro):1)).toFixed(3));
 if(G.view==='process')drawScr('chart',dt);if(G.view==='study')drawScr('spec',dt);
 if(E){E.render(World.state(v,{time:G.clock,steps:G.steps,plasma:SC.plasma,dgap:SC.dgap,film:SC.film,fx:G.fx,fade}),G.scale);drawDust(fade)}
}
resize();sync();syncA();Object.assign(SC,TG);
const h0=location.hash.slice(1);
const known=Object.hasOwn(World.V,h0);
if(!E||RM||Q.has('skip')||(known&&h0!=='arrival')){G.intro=INTRO;G.ui=9}else $('#skipintro').hidden=false;
show(known?h0:'arrival',true);if(G.intro<INTRO){G.ui=9;applyUI()}
G.scrim=G.view==='arrival'?1:.35;setP(RM);
if(document.fonts)document.fonts.ready.then(()=>{kick('chart',0);kick('spec',0);G.dirty=true});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();E=null;document.documentElement.classList.add('nogl');endIntro();G.ui=9;G.dirty=true});
// adaptive quality
let last=0,acc=0,cnt=0,settle=0;
function loop(now){requestAnimationFrame(loop);const raw=Math.max(0,(now-last)/1000),dt=Math.min(.5,raw||.016);last=now;
 const busy=!G.paused||G.tr<1||G.ui<2.5||G.intro<INTRO;
 if(G.dirty){settle=RM?1:40;G.dirty=false}
 if(!busy&&settle<=0)return;settle--;
 step(dt);
 if(E&&!G.paused&&raw>0&&raw<5){acc+=raw;cnt++;if(cnt>=40||(acc>1.5&&cnt>=3)){const avg=acc/cnt;acc=cnt=0;
  if(avg>.026&&G.scale>.4){G.scale=Math.max(.4,G.scale-(avg>.08?.2:.1));G.steps=Math.max(12,G.steps-3)}
  else if(avg<.018&&G.scale<1){G.scale=Math.min(1,G.scale+.05);G.steps=Math.min(24,G.steps+1)}}}}
if(!CAP)requestAnimationFrame(t=>{last=t;loop(t)});else step(0);
return {G,M,A,show,step,sync,syncA,endIntro,rate};
})();
window.APP=APP;
