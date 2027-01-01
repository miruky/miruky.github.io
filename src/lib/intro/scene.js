// ローディングの映像。曇りガラスに題名を書く → 惑星の図 → 彗星がガラスを割る → 銀河へ飛び込む
//   → 光の地球儀と金属の玉が方眼に乗る → 本物のヒーローの惑星と枠に重なって終わる
import { W, H, VIEW, SCALE, gl, prog, setProgram, full, strip, inst, blend, to, wipe, mips, clip, target, view, tex, wait, finish, shared, rnds, SKY, E, seg, mix, clamp } from './gl.js';
import { LAND } from './land.js';
import { PEN } from './pen.js';

export const ASSET = {
  earth: '/images/hero/earth.webp',
  helmet: '/images/mascot/mascot-space.webp',
  map: '/images/intro/title-map.webp',
  sdf: '/images/intro/title-sdf.webp',
  font: '/images/intro/note.woff',
  noise: '/images/intro/noise.bin',
};
/** 模様の明るさの幅（つくるときに測った値） */
export const NOISE_K = { R: [0.807285, 0.5], B: [0.848281, 0.5], A: [0.875944, 0.5] };

// 場面の時刻（秒）
const T0=.25,WD=2.45,TR=2.70,MP=2.92,SKN=2.80,HIT=4.45,SLOW=HIT+.17,RS=5.72,XO=RS+.92,XD=.62,LA=XO+.50,AR=LA+.12,BK=8.62,END=9.67,WI=9.40,SC=9.33,LD=9.95;
// ワープの場面。時計を WT で止めて、トンネルだけを WL 秒走らせる（WT では裏の銀河がもう映っていない）
const WT=6.625,WL=1.25;
const D=1500,I=[1010,522],TH=17,GC=[985,520],rad=Math.PI/180,TK=[139.7,35.7];
const CT=[['',103.8,1.35],['',151.2,-33.9],['',72.9,19.1],['',55.3,25.2],['',8.7,50.1],['',-.1,51.5],['',18.4,-33.9],['',-122.4,37.8],['',-74,40.7],['',-46.6,-23.5],['',36.8,-1.3],['',18.1,59.3],['',100.5,13.8],['',-3.7,40.4]];
const km=(a,b)=>{const p=a[1]*rad,q=b[1]*rad,h=Math.sin((q-p)/2)**2+Math.cos(p)*Math.cos(q)*Math.sin((b[0]-a[0])*rad/2)**2;return 2*6371*Math.asin(Math.sqrt(h))};
// ---------------- 題名 ----------------
// 文字の画像は1枚。縦長の画面では「の」と「IT」の間で2行に折る
const TXTL=`uniform sampler2D uTm;uniform vec4 uTR,uT2;uniform float uSp;vec3 rd(vec2 u,float e){vec3 m=texture(uTm,u).rgb;return vec3(smoothstep(.22,.78,m.g),m.r,mix(-1.,m.b,e));}
vec3 txt(vec2 p){vec2 u=(p-uTR.xy)/uTR.zw+.5;float k=uSp<1.?smoothstep(1.,.955,u.x):1.;if(min(u.x,u.y)>=0.&&max(u.x,u.y)<=1.)return rd(vec2(u.x*uSp,u.y),k);if(uSp<1.){u=(p-uT2.xy)/uT2.zw+.5;if(min(u.x,u.y)>=0.&&max(u.x,u.y)<=1.)return rd(vec2(uSp+u.x*(1.-uSp),u.y),smoothstep(0.,.045,u.x));}return vec3(0.,1.,-1.);}\n`;
const title=L=>{const map=tex(ASSET.map),sdf=tex(ASSET.sdf),{pen,ratio}=PEN,n=pen.length/3,ls=L.title,sp=ls.length>1?PEN.split:1;
 const rc=ls.map(([x,y,w],i)=>[x,y,w,w/(ls.length>1?(i?1-sp:sp):1)*ratio]);
 const at=([u,v,d])=>{const i=u>sp?1:0,[x,y,w,h]=rc[i],q=i?(u-sp)/(1-sp):u/sp;return[x+(q-.5)*w,y+(v-.5)*h,d]};
 const penAt=u=>{const f=clamp(u)*(n-1),i=Math.min(n-2,f|0),k=f-i,A=at(pen.slice(i*3,i*3+3)),B=at(pen.slice(i*3+3,i*3+6));return[0,1,2].map(q=>mix(A[q],B[q],k))};
 const TR=[(rc[0][0]+rc[rc.length-1][0])/2,(rc[0][1]+rc[rc.length-1][1])/2,rc[0][2],rc[0][3]];
 return{map,sdf,TR,lines:ls,penAt,un:{uTR:rc[0],uT2:rc[1]||rc[0],uSp:sp}}};

// ---------------- 曇りの晴れる範囲（ペンの通り道） ----------------
const fogLib=tx=>{const n=46,a=[];for(let i=0;i<n;i++){const u=i/(n-1),p=tx.penAt(u);a.push(`vec3(${p[0].toFixed(1)},${p[1].toFixed(1)},${u.toFixed(4)})`)}return `vec3 st2(vec2 p,float sc,float dn){vec2 g=floor(p/sc),f=p/sc-g;vec3 c=vec3(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=vec2(i,j),r=h22(g+k+3.),q=h22(g+k+71.);if(q.x>dn)continue;vec2 d=(k+r-f)*sc;c+=(pow(q.y,5.)*5.+.25)*exp(-dot(d,d)/.9)*mix(vec3(1.,.8,.6),vec3(.7,.85,1.2),r.y);}return c;}\nconst int PN=${n};const vec3 PC[${n}]=vec3[${n}](${a.join(',')});\n`};
const fog=tx=>{const F=target(()=>[1440*Math.min(1,SCALE),810*Math.min(1,SCALE)],{whole:true}),va=gl.createVertexArray();
 const P=prog(fogLib(tx)+`uniform float T,Wd;void main(){vec2 lp=px;float clr=0.,nn=(fbm(vec3(lp/120.,.3+t*.03))-.5)*95.;for(int i=0;i<PN;i++){float ap=(T-PC[i].z)*Wd;if(ap<=0.)break;vec2 dd=(lp-PC[i].xy)*vec2(1.,1.12);float R=(150.+40.*sin(float(i)*1.7))*(1.-exp(-ap*3.0));clr=max(clr,smoothstep(R,R*.30,length(dd)+nn));}o=vec4(clr,0.,0.,1.);}`);
 shared.uCl=F;
 // ガラスの表面に積もった細かい光
 const DU=prog(`in vec2 lp;out vec4 o;\n`+SKY+`uniform float k;void main(){o=vec4((stars(lp*1.7,47.,.30,3.)*.55+stars(lp*1.2,150.,.5,19.)*.9)*k*(.55+.9*fbm(vec3(lp/500.,.1))),0.);}`,`uniform vec2 yp,foc;uniform float zm;uniform vec4 rc;out vec2 lp;
vec3 prj(vec3 p){vec3 q=p-vec3(${I[0]}.,${I[1]}.,0.);q.xz=mat2(cos(yp.x),-sin(yp.x),sin(yp.x),cos(yp.x))*q.xz;q.yz=mat2(cos(yp.y),-sin(yp.y),sin(yp.y),cos(yp.y))*q.yz;q+=vec3(${I[0]}.,${I[1]}.,0.);float w=(${D}.-q.z)/${D}.;vec2 c=vec2(960.,540.);return vec3(c+((q.xy-c)/w-(foc-c))*zm,w);}
void main(){lp=rc.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*rc.zw;vec3 s=prj(vec3(lp,0.));gl_Position=vec4(clipP(s.xy)*s.z,0.,s.z);}`);
 return{an:.05,pre(t){if(t<3.9)full(P,F,{t,T:t<T0?-1:seg(t,T0,T0+WD)*1.0001,Wd:WD})},draw(t,S,v){to(S);blend('add');gl.bindVertexArray(va);setProgram(DU,{...v,t,rc:[-900,-700,3700,2500],k:.35*(1-seg(t,HIT-.02,HIT+.08))});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}};

// ---------------- 銀河 ----------------
const galaxy=q=>{
 // 曇りガラスの裏にいる間は粗く、割れたあとは細かく描く
 const Fa=target(()=>[W*q.back(),H*q.back()],{whole:true,mip:true}),Fb=target(()=>[W*q.front(),H*q.front()],{whole:true}),Fc=target(()=>[W*q.front(),H*q.front()],{whole:true,mip:true}),F={V:Fa.V};let was=null,at=-9,odd=0;
 const GX=prog(SKY+`uniform vec3 cA;uniform vec2 C;uniform float spin,core,gain,dvv;
 void main(){vec3 rd=normalize(vec3((px.x-C.x)/1180.,-(px.y-C.y)/1180.,-1.));float ci=cos(cA.y),si=sin(cA.y);mat3 R=mat3(1,0,0, 0,ci,-si, 0,si,ci);vec3 v=rd;v.xy=rot(cA.z)*v.xy;v=R*v;if(abs(v.y)<2e-3)v.y=v.y<0.?-2e-3:2e-3;vec3 p0=R*vec3(0,0,cA.x);
  float n0=fbm(vec3(px/900.,.3));vec3 c=vec3(.0016,.0022,.0075)+vec3(.05,.018,.085)*pow(sat(n0),3.6)*1.5+vec3(.006,.040,.085)*pow(ridge(vec3(px/1000.,.6)),2.8)*.8+sky(px)*.9;
  float ta=(.75-p0.y)/v.y,tb=(-.75-p0.y)/v.y,s0=max(min(ta,tb),0.),s1=min(max(ta,tb),cA.x+13.);vec3 em=vec3(0);float tr=1.;
  if(s1>s0){const int N=56;float ds=(s1-s0)/float(N),s=s0+ds*h21(gl_FragCoord.xy+fract(t)*37.);for(int i=0;i<N;i++){vec3 q=p0+v*s;s+=ds;float r=length(q.xz);if(r>11.5)continue;
    float hh=.07+.020*r+.30*exp(-r*1.5),vy=exp(-q.y*q.y/(hh*hh));if(vy<.01)continue;float L=log(r+.30),a=atan(q.z,q.x);
    float an=a+2.15*L-spin*(.55+.9/(r+1.2));vec2 cs=vec2(cos(an),sin(an));float a1=texture(uN,vec3(L*.75,cs*.30)).r,a2=texture(uN,vec3(L*2.4+.3,cs*.52)).b,a3=texture(uN,vec3(L*6.,cs*1.05+q.y*.3)).a;
    float ph=a+2.15*L-spin*.75+(a1-.5)*2.4;float arm=pow(sat(.5+.5*cos(2.*ph)),1.7);float st=smoothstep(.40,.74,a1*.50+a2*.34+a3*.20);
    float dn=vy*exp(-r/3.1)*(arm*(st*st*4.6+.22)+.10*st)*smoothstep(11.5,6.5,r);float du=vy*smoothstep(.52,.80,a2)*smoothstep(.75,.25,arm)*exp(-r/5.)*smoothstep(.5,1.6,r);
    vec3 k=mix(vec3(1.5,.86,.40),vec3(1.45,.42,.55),smoothstep(.7,3.0,r));k=mix(k,vec3(.42,.55,1.75),smoothstep(2.6,6.6,r+(a1-.5)*3.));k=mix(k,vec3(2.0,.35,.85),smoothstep(.62,.78,a3)*arm*.75);
    k=mix(k,vec3(.95,.62,1.75),dvv*.85);em+=tr*dn*k*ds*7.5*gain*(1.-.90*dvv);tr*=exp(-(dn*.55+du*1.5)*ds);if(tr<.02)break;}}
  c=c*tr+em;float b=length(cross(p0,v)*vec3(1.,1.,1.));c+=mix(vec3(1.55,1.10,.66),vec3(1.0,.72,1.7),dvv)*core*(1.-.80*dvv)*(.16/(b*b+.035)*exp(-b*1.5)+.10*exp(-b*.85));c=max(c,0.);if(!(c.x+c.y+c.z<1e4))c=vec3(0.);c=min(c,vec3(24.));o=vec4(mix(c,c/(1.+.55*max(c.r,max(c.g,c.b))),dvv),1.);}`);
 // 星。カメラが飛び込むと、そのまま光の筋になる
 const ST=prog(`in vec2 q;in vec3 c;out vec4 o;void main(){o=vec4(c*exp(-q.y*q.y*2.4)*smoothstep(1.,.05,abs(q.x)),0.);}`,`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec3 cA,cB;uniform vec2 C;uniform float spin,sB,al;out vec2 q;out vec3 c;
 vec3 P(float sp,vec3 m){float r=.25+10.5*pow(a.x,1.35);float an=a.y*6.2832-sp*(.55+.9/(r+1.2));vec3 w=vec3(cos(an)*r,(a.z+b.x+b.y-1.5)*(.10+.05*r)*1.6,sin(an)*r);float ci=cos(m.y),si=sin(m.y);mat3 R=mat3(1,0,0, 0,ci,-si, 0,si,ci);vec3 k=transpose(R)*w;k.xy=transpose(rot(m.z))*k.xy;return vec3(C+1180.*vec2(k.x,-k.y)/max(m.x-k.z,.02),m.x-k.z);}
 void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vec4(2);vec3 A=P(spin,cA),B=P(sB,cB);if(A.z<.12||B.z<.12)return;vec2 d=A.xy-B.xy;float l=length(d);if(l>1500.)return;d=l>1e-3?d/l:vec2(1,0);float w=(.55+1.0*b.w*b.w)*min(1.+1.2/A.z,3.2);vec2 e=mix(B.xy,A.xy,q.x*.5+.5)+d*q.x*w*1.4+vec2(-d.y,d.x)*q.y*w*1.5;
  c=mix(vec3(1.5,.95,.55),vec3(.65,.85,1.6),smoothstep(.25,.7,a.x+(b.z-.5)*.5))*(.04+2.6*pow(b.w,14.))*al/(1.+l*.012);gl_Position=vec4(clipP(e),0,1);}`),st=inst(rnds(8000,8,91),[4,4]);
 const cam=t=>{const dv=seg(t,RS-.08,RS+.86);return[mix(mix(13.6,11.8,E.s(seg(t,0,RS))),.16,Math.pow(dv,2.0)),mix(.62,.30,E.io(dv)),mix(.34,.52,E.io(dv))]},spin=t=>t*.62+2.4*E.i3(seg(t,RS-.1,RS+.9));
 return{F,draw(t,box){const hit=t>=HIT,T=hit?Fb:Fa,U=hit?Fc:Fa;Object.assign(F,{tex:U.tex,f:U.f,w:U.w,h:U.h});
  // 回転がゆっくりな間は、上下の半分ずつを交代で描いて計算を減らす
  if(was===T.tex&&t<RS-.1&&Math.abs(t-at)<.05){odd^=1;const m=(box[1]+box[3])/2;box=odd?[box[0],box[1],box[2],m]:[box[0],m,box[2],box[3]]}was=T.tex;at=t;shared.uLo=-Math.log2(F.w/W);const a=cam(t),b=cam(t-.030);
  clip(T,box);wipe(T);full(GX,T,{t,C:GC,cA:a,spin:spin(t),core:1+.8*seg(t,RS+.3,RS+.8),gain:1,dvv:E.s(seg(t,RS+.30,RS+.66))});strip(ST,T,st,4,{t,cA:a,cB:b,spin:spin(t),sB:spin(t-.030),C:GC,al:1});clip(T);
  if(hit){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,U.f);gl.blitFramebuffer(0,0,T.w,T.h,0,0,T.w,T.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}if(!hit||t>=SW)mips(F)}}};

// ---------------- 配線と世界地図、手描きの図、地球儀 ----------------
const network=(tx,L,q)=>{
 const {PC,RR}=L.sk,ei=tex(ASSET.earth,{pre:true,mip:true});
 const r0=rnds(60000,1,57);let ri=0;const R=()=>r0[ri++%60000];
 // 海岸線に細かな凹凸を足す
 const rough=P=>{let p=[];for(let i=0;i<P.length;i+=2)p.push([P[i],P[i+1]]);for(let l=0;l<3;l++){const q=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);q.push(a);if(L>1.1){const k=(R()-.5)*.34;q.push([(a[0]+b[0])/2-dy*k,(a[1]+b[1])/2+dx*k])}});p=q}return p};
 const polys=LAND.map(rough);const wd=(a,b)=>((a-b+540)%360+360)%360-180;const dT=(x,y)=>Math.hypot(wd(x,TK[0]),(y-TK[1])*1.1)/170;
 // 線 1 本 = 12 個の数（始点、終点、道のりの始めと終わり、遅れ、かかる時間、色、太さ）
 const G=[];for(const p of polys)p.forEach((a,i)=>{const b=p[(i+1)%p.length];const d=dT(a[0],a[1]);if(Math.abs(a[1])<74)R();G.push(...a,...b,0,1,d*.75,.16,.30,1.25,1.15,1.15)});
 for(let la=-54;la<=82;la+=1.5){const xs=[];for(const p of polys)p.forEach((a,i)=>{const b=p[(i+1)%p.length];if((a[1]>la)!=(b[1]>la))xs.push(a[0]+(la-a[1])/(b[1]-a[1])*(b[0]-a[0]))});xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const n=Math.max(1,Math.ceil((xs[i+1]-xs[i])/3));for(let k=0;k<n;k++){const x0=mix(xs[i],xs[i+1],k/n),x1=mix(xs[i],xs[i+1],(k+1)/n);G.push(x0,la,x1,la,0,1,dT(x0,la)*.75+.10+.05*R(),.12,.05,.42,.52,.85)}}}
 for(let lo=-180;lo<180;lo+=30)for(let la=-80;la<80;la+=4)G.push(lo,la,lo,la+4,0,1,dT(lo,la)*.8,.2,.02,.10,.18,.9);for(let la=-60;la<=60;la+=30)for(let lo=-180;lo<180;lo+=4)G.push(lo,la,lo+4,la,0,1,dT(lo,la)*.8,.2,.02,.10,.18,.9);
 const gi=inst(new Float32Array(G),[4,4,4]);
 const PJ=`uniform float s,lon0,la0;uniform vec2 ctr;
 vec4 sc3(vec3 p,vec2 c){float w=(2400.-p.z)/2400.;return vec4(clipP(c+p.xy/w),0,1);}
 vec3 geo(vec2 g,float alt,out float f){float a=radians(mod(g.x-lon0+540.,360.)-180.),b=radians(g.y);vec3 n=vec3(cos(b)*sin(a),sin(b),cos(b)*cos(a));float l=la0;n.yz=vec2(n.y*cos(l)-n.z*sin(l),n.y*sin(l)+n.z*cos(l));vec3 P=n*(s+alt);f=n.z;P.y=-P.y;return P;}
 `;
 const LN=prog(`in vec2 q;in vec4 c;in float u,g;flat in vec2 k;out vec4 o;void main(){float v=smoothstep(g,g-.01,u);if(v<=0.)discard;float hd=exp(-max(g-u,0.)*k.x*9.)*step(g,1.6);vec3 r=c.rgb*c.a+(c.rgb*2.2+.5)*hd*k.y*min(c.a*2.,1.);o=vec4(r*exp(-q.y*q.y*2.4)*v,0);}`,
 PJ+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 d;uniform float al,scan;out vec2 q;out vec4 c;out float u,g;flat out vec2 k;
 void main(){float e=float(gl_VertexID&1),sd=float(gl_VertexID>>1)*2.-1.;float fA=1.,fB=1.;vec3 A=geo(a.xy,0.,fA),B=geo(a.zw,0.,fB);
  vec4 p=sc3(A,ctr),r=sc3(B,ctr);vec2 pp=mix(p.xy,r.xy,e);vec2 dr=normalize((r.xy-p.xy)*uV.zw*vec2(1.,-1.)+1e-6);float wdt=max(d.w*1.55,uV.z/uFs.x*1.1);vec2 o2=vec2(-dr.y,dr.x)*sd*wdt+dr*(e*2.-1.)*.4;gl_Position=vec4(pp+o2/uV.zw*vec2(2,-2),0,1);
  q=vec2(0.,sd);u=mix(b.x,b.y,e);g=(t-b.z-${MP})/b.w;float f=mix(fA,fB,e);float vis=mix(.045,1.,smoothstep(-.05,.18,f));c=vec4(d.rgb,al*vis*(1.-smoothstep(-24.,8.,scan-pxOf(pp).x)));k=vec2(1.,.35);}`);
 // 大圏の弧
 const NS=64,AC=prog(`in vec2 q;in vec4 c;in float u;flat in float g;out vec4 o;void main(){if(u>g)discard;float hd=exp(-(g-u)*26.)*step(g,1.25);float pl=pow(fract(u*1.6-t*1.1),10.);o=vec4((c.rgb*(.55+1.6*pl)+vec3(2.6,2.1,1.5)*hd*2.)*c.a*exp(-q.y*q.y*2.4),0);}`,
 PJ+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float al,scan;out vec2 q;out vec4 c;out float u;flat out float g;
 vec3 v3(vec2 l){l=radians(l);return vec3(cos(l.y)*sin(l.x),sin(l.y),cos(l.y)*cos(l.x));}
 vec3 at(float x,out float f){vec3 A=v3(a.xy),B=v3(a.zw);float o1=acos(clamp(dot(A,B),-1.,1.));vec3 n=(sin((1.-x)*o1)*A+sin(x*o1)*B)/max(sin(o1),1e-3);return geo(vec2(degrees(atan(n.x,n.z)),degrees(asin(clamp(n.y,-1.,1.)))),s*(.05+.20*o1)*sin(PI*x)*1.15,f);}
 void main(){u=float(gl_VertexID>>1)/${NS}.;float sd=float(gl_VertexID&1)*2.-1.;float f,z;vec3 A=at(max(u-.012,0.),z),B=at(min(u+.012,1.),z),P=at(u,f);vec4 p=sc3(A,ctr),r=sc3(B,ctr),m=sc3(P,ctr);vec2 dr=normalize((r.xy-p.xy)*uV.zw*vec2(1.,-1.)+1e-6);gl_Position=vec4(m.xy+vec2(-dr.y,dr.x)*sd*2.5/uV.zw*vec2(2,-2),0,1);q=vec2(0.,sd);g=(t-b.x)/b.y;float rr=length(P.xy)/s;float hid=smoothstep(-.12,.10,P.z/s)+smoothstep(.98,1.03,rr);vec2 sp=pxOf(m.xy);c=vec4(mix(vec3(.35,1.3,1.5),vec3(1.7,.85,.35),b.z),al*mix(.07,1.,sat(hid))*(1.-smoothstep(-24.,8.,scan-sp.x)*.85));}`);
 const arcs=[];CT.forEach((c,i)=>arcs.push(...TK,c[1],c[2],AR+.04+i*.045,.50+km(TK,[c[1],c[2]])/19000,i%3==1?1:0,0));[[2,4],[0,2],[3,6],[4,10],[5,8],[1,0],[4,11],[3,4],[10,9],[5,13],[13,9],[6,9],[4,13],[2,10],[11,5]].forEach(([a,b],i)=>arcs.push(CT[a][1],CT[a][2],CT[b][1],CT[b][2],AR+.62+i*.05,.55,i%3?0:1,0));const ai=inst(new Float32Array(arcs),[4,4]);
 const GB=prog(`uniform sampler2D uE;uniform vec2 ctr;uniform float R,al,scan,day,rk;void main(){vec2 q=(px-ctr)/R;q.y=-q.y;float r2=dot(q,q),r=sqrt(r2);float ed=smoothstep(1.,1.-1.6/R,r);vec3 c=vec3(0);float a=0.;if(r<1.){vec3 N=vec3(q,sqrt(1.-r2));float fr=pow(1.-N.z,2.6);c=vec3(.0015,.009,.017)+vec3(.02,.22,.30)*fr*1.2+vec3(.006,.030,.045)*sat(dot(N,normalize(vec3(-.5,.6,.6))));a=mix(.985,1.,fr);float rv=smoothstep(-2.,26.,scan-px.x);if(rv>0.){vec4 e=textureLod(uE,vec2(.5)+vec2(q.x,-q.y)*213./576.,max(0.,log2(185./R*uV.z/uFs.x)));vec3 ec=pow(e.rgb/max(e.a,.01),vec3(2.2))*1.12;c=mix(c,ec,rv);a=mix(a,1.,rv);}a*=ed;c*=a;}
  float at=exp(-abs(r-1.)*R/mix(16.,9.,day))*step(1.-3./R,r);c+=mix(vec3(.05,.55,.72),vec3(.12,.40,1.),day)*at*(.75*rk);float sl=exp(-abs(scan-px.x)*.30)+.35*exp(-abs(scan-px.x)/26.);float in1=smoothstep(1.16,1.0,r);c+=vec3(.7,1.8,2.1)*sl*in1*step(1.,scan)*1.1;o=vec4(c*al,a*al);}`);
 // 都市に届いた光の輪
 const PG=prog(`in vec2 q;in vec4 c;out vec4 o;void main(){float r=length(q)*15.;float u=c.w;o=vec4(c.rgb*(exp(-pow((r-1.5-u*12.)*1.1,2.))*(1.-u)+1.6*exp(-r*r*.35)),0.);}`,PJ+`layout(location=0)in vec4 a;uniform float al,scan;out vec2 q;out vec4 c;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float f;vec4 p=sc3(geo(a.xy,0.,f),ctr);vec2 sp=pxOf(p.xy);gl_Position=vec4(p.xy+q*15./uV.zw*2.,0,1);c=vec4(mix(vec3(.4,1.5,1.7),vec3(2.,1.2,.55),a.w)*al*smoothstep(0.,.12,t-a.z)*smoothstep(.05,.25,f)*(1.-smoothstep(-24.,8.,scan-sp.x)),fract((t-a.z)*1.4));}`);
 const pg=inst(new Float32Array([TK[0],TK[1],AR,1,...CT.flatMap((c,i)=>[c[1],c[2],AR+.04+i*.045+.5+km(TK,[c[1],c[2]])/19000,0])]),[4]);
 // 手描きの図（光で刻む）
 const ff=new FontFace('IntroNote',`url(${ASSET.font})`);wait(ff.load().then(f=>{document.fonts.add(f)}));
 const sketch=(()=>{const SK0=2.35,R=RR;
 // ---- 手描きの図 ----
 const Q=q.ink,c=document.createElement('canvas');c.width=W*Q;c.height=H*Q;const g=c.getContext('2d');let rs=7;const rn=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};
 const wob=(pts,a)=>{let p1=rn()*9,p2=rn()*9;return pts.map((p,i)=>[p[0]+Math.sin(i*.31+p1)*a+Math.sin(i*.093+p2)*a*1.5,p[1]+Math.cos(i*.27+p2)*a+Math.sin(i*.11+p1)*a*1.4])};
 const line=(a,b,n=26)=>Array.from({length:n+1},(_,i)=>[mix(a[0],b[0],i/n),mix(a[1],b[1],i/n)]);
 const ell=(x,y,rx,ry,ro=0,a0=-2.2,a1=4.35,n=90)=>Array.from({length:n+1},(_,i)=>{const a=mix(a0,a1,i/n),X=Math.cos(a)*rx,Y=Math.sin(a)*ry;return[x+X*Math.cos(ro)-Y*Math.sin(ro),y+X*Math.sin(ro)+Y*Math.cos(ro)]});
 const jobs=[],WH='rgba(225,238,255,',CY='rgba(110,215,255,',OR='rgba(255,186,104,',PK='rgba(255,140,190,';
 const st=(t,d,pts,col=WH,al=.9,w=2,wb=.7)=>jobs.push({t,d,pts:wob(pts,wb),col,al,w:Math.max(w,1.6/Q)});const tt=(t,s,x,y,z=28,col=WH,al=.95)=>jobs.push({t,d:.10+s.length*.022,s,x,y,z,col,al});
 const arrow=(t,a,b,col)=>{st(t,.14,line(a,b),col,.85,1.8,.4);const an=Math.atan2(b[1]-a[1],b[0]-a[0]);for(const q of[2.65,-2.65])st(t+.12,.05,line(b,[b[0]+Math.cos(an+q)*14,b[1]+Math.sin(an+q)*14],6),col,.85,1.8,.2)};
 const t1=SK0+.05,PT={mars:t1+.10,saturn:t1+.02,earth:t1+.22,jupiter:t1+.42,venus:t1+.62,moon:t1+.50};
 for(const k in PT){const[x,y]=PC[k],r=R[k],t=PT[k],d=k=='earth'?.42:.22;st(t,d,ell(x,y,r,r),WH,.95,2.4,k=='earth'?1.2:.6);st(t+.05,d,ell(x,y,r*1.012,r*.99,.3,-1,5.6),WH,.45,1.6,k=='earth'?1.6:.8);
  if(k=='earth'){for(const q of[.33,.70])st(t+.18,.3,ell(x,y,r*q,r,.41,-1.6,4.7),CY,.55,1.5,.8);for(const q of[-.5,0,.5]){const h=r*Math.sqrt(1-q*q);st(t+.24,.28,ell(x-Math.sin(.41)*r*q*.96,y+Math.cos(.41)*r*q*.96,h,h*.22,.41,0,3.14),CY,.5,1.5,.8)}st(t+.3,.12,line([x+Math.sin(.41)*r*1.174,y-Math.cos(.41)*r*1.174],[x-Math.sin(.41)*r*1.174,y+Math.cos(.41)*r*1.174]),OR,.8,1.8)}
  if(k=='jupiter')for(const q of[-.62,-.3,.02,.33,.64]){const h=r*Math.sqrt(1-q*q);st(t+.12+q*.05,.14,line([x-h,y+r*q],[x+h,y+r*q]),OR,.75,1.8,1.2)}
  if(k=='jupiter')st(t+.25,.1,ell(x+r*.384,y+r*.36,r*.174,r*.105),PK,.9,1.8);
  if(k=='saturn'){st(t+.10,.24,ell(x,y,r*2.154,r*.769,-.72),OR,.9,2.2);st(t+.16,.24,ell(x,y,r*1.769,r*.577,-.72),OR,.55,1.6)}
  if(k=='mars'||k=='moon')for(const[a,b,q]of[[-.3,-.2,.22],[.35,.25,.15],[-.05,.5,.18],[.3,-.45,.12]])st(t+.12,.08,ell(x+r*a,y+r*b,r*q,r*q*.8),k=='mars'?PK:WH,.7,1.5,.3);
  if(k=='venus')for(const q of[-.4,.05,.5])st(t+.12,.1,ell(x,y+r*q,r*.82*Math.sqrt(1-q*q),r*.16,-.2,.2,2.9),OR,.7,1.5,.4);
  for(let i=0;i<(k=='earth'?17:6);i++){const u=.25+i*(k=='earth'?.043:.11),a=u*1.9-.35,x0=x+Math.cos(a)*r*.98,y0=y+Math.sin(a)*r*.98,L=r*(.20+.10*Math.sin(i*1.7));st(t+.22+i*.008,.05,line([x0,y0],[x0-L*.75,y0+L*-.55],6),WH,.38,1.4,.3)}}
 // 名前と直径は惑星から決まった向きに置き、窓からはみ出すときだけ内側へずらす
 const [vx,vy,vw,vh]=VIEW,B=L.tall?{earth:[-104,128],jupiter:[-112,90],saturn:[-62,88],mars:[-68,62],moon:[36,8],venus:[-198,8]}:null,R0={earth:213,jupiter:86,saturn:52,mars:50,moon:35,venus:40},P0={earth:[247,338],jupiter:[-309,-47],saturn:[-79,140],mars:[-84,-104],moon:[57,9],venus:[-193,106]};
 let low=0;const lb=(k,n,v)=>{const g=RR[k]/R0[k],zn=L.tall?26*L.k:32,zv=L.tall?20*L.k:24,wn=n.length*(zn+1)+8,ww=wn+(v.length+3)*zv*.54;let x,y;if(B){x=PC[k][0]+B[k][0]*L.k;y=PC[k][1]+B[k][1]*L.k}else{x=PC[k][0]+P0[k][0]*g;y=PC[k][1]+P0[k][1]*g}
  x=clamp(x,vx+22,vx+vw-ww-22);y=clamp(y,vy+zn+6,vy+vh-24);if(k=='venus')low=y;if(k=='earth'&&!B&&Math.abs(y-low)<38)y=low+42;tt(PT[k]+.26,n,x,y,zn,WH);tt(PT[k]+.32,v+' km',x+wn,y,zv,CY);return[x,y]};
 lb('venus','金星','12,104');const le=lb('earth','地球','12,756'),lj=lb('jupiter','木星','142,984');lb('saturn','土星','120,536');lb('mars','火星','6,792');lb('moon','月','3,475');
 if(!L.tall){const ed=(k,p)=>{const dx=p[0]-PC[k][0],dy=p[1]-PC[k][1],l=Math.hypot(dx,dy)||1;return[PC[k][0]+dx/l*RR[k]*1.10,PC[k][1]+dy/l*RR[k]*1.10]};const a=[le[0]+10,le[1]-34];arrow(PT.earth+.30,a,ed('earth',a),CY);const b=[lj[0]+185,lj[1]+3];if(b[0]<PC.jupiter[0]-RR.jupiter)arrow(PT.jupiter+.28,b,ed('jupiter',b),CY)}
 // 題名の下線
 tx.lines.forEach(([cx,cy,w],i)=>{if(i<tx.lines.length-1)return;const h=tx.TR[3]/140.2;st(SK0+.05,.22,line([cx-w*.472,cy+87*h],[cx+w*.491,cy+79*h],40),OR,.95,3.2,1.3);st(SK0+.16,.20,line([cx-w*.444,cy+98*h],[cx+w*.465,cy+92*h],40),OR,.55,2.2,1.3)});
 // 余白の式とグラフ。窓の縦横に合わせて位置だけを動かす
 const fx=x=>960+(x-960)*vw/W,fy=y=>540+(y-540)*vh/H;
 {const[x,y]=L.tall?[vx+vw*.06,vy+712]:[fx(470),fy(724)],z=L.tall?36*L.k:54,k=z/54;tt(3.0,'T² ∝ a³',x,y,z,WH);st(3.24,.16,ell(x+96*k,y-18*k,132*k,46*k,-.03),PK,.85,2.4,1.4)}
 if(!L.tall){const x=fx(620)-(W-vw)*.12,y=fy(196);tt(3.18,'F = G',x,y,40,WH);tt(3.28,'M m',x+118,y-20,34,WH);st(3.32,.08,line([x+110,y-10],[x+186,y-11],8),WH,.95,2,.4);tt(3.34,'r²',x+132,y+26,34,WH)}
 {const k=L.tall?.62*Math.min(L.k,1.1):Math.min(1,vh/H*1.02),x=L.tall?vx+vw*.59:fx(770),y=L.tall?vy+958:fy(940);arrow(3.10,[x,y+20*k],[x,y-198*k],WH);arrow(3.16,[x-20*k,y],[x+290*k,y],WH);tt(3.28,'周期 T',x+16*k,y-172*k,L.tall?20*L.k:24,CY);tt(3.30,'距離 a',x+220*k,y+(L.tall?44:34)*k,L.tall?20*L.k:24,CY);st(3.36,.24,Array.from({length:30},(_,i)=>[x+i*9*k,y-Math.pow(i/29,1.5)*150*k]),OR,.95,2.6,.5);for(const q of[.3,.55,.8,.97])st(3.42+q*.15,.05,ell(x+q*261*k,y-Math.pow(q,1.5)*150*k,5,5),WH,1,2.2,.1)}
 if(!L.tall){tt(3.35,'1 au = 149,597,870.7 km',fx(1180),fy(1010),28,WH,.85);const ey=Math.max(fy(908)+8,le[1]+40);if(ey<vy+vh-20)tt(3.42,'e = 0.0167',Math.min(fx(1640),vx+vw-150),ey,24,CY,.8)}
 const end=jobs.reduce((m,j)=>Math.max(m,j.t+j.d+.3),0);
 const draw=t=>{g.setTransform(Q,0,0,Q,0,0);g.clearRect(0,0,W,H);g.lineCap=g.lineJoin='round';for(const j of jobs){const u=E.s(seg(t,j.t,j.t+j.d));if(u<=0)continue;const hot=1-seg(t,j.t+j.d,j.t+j.d+.3),al=j.al;if(j.s){g.save();g.font=`${j.z}px IntroNote`;const w=g.measureText(j.s).width;g.beginPath();g.rect(j.x-4,j.y-j.z*1.1,(w+8)*u,j.z*1.5);g.clip();g.fillStyle=j.col+al+')';g.fillText(j.s,j.x,j.y);g.restore();continue}
   g.strokeStyle=j.col+Math.min(1,al*(1+.25*hot))+')';g.lineWidth=j.w;g.beginPath();const n=(j.pts.length-1)*u,m=Math.floor(n);g.moveTo(...j.pts[0]);for(let i=1;i<=m;i++)g.lineTo(...j.pts[i]);if(m<j.pts.length-1)g.lineTo(mix(j.pts[m][0],j.pts[m+1][0],n-m),mix(j.pts[m][1],j.pts[m+1][1],n-m));g.stroke()}};
 const ct=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ct);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  return{draw,c,ct,end}})();
 const DG=prog(`uniform sampler2D uC;uniform float al;void main(){vec4 k=texture(uC,px/vec2(1920.,1080.));vec3 c=pow(k.rgb/max(k.a,.001),vec3(2.2));o=vec4(c*k.a*al,0.);}`);
 const INK=target(()=>[W*q.ink,H*q.ink],{whole:true}),SHIFT=SKN-2.35;let still=false,clean=false;
 return{INK,
  // 描き終えたら、同じ絵を使い回す
  ink(t){if(t<TR-.05){if(!clean)wipe(INK);clean=true;still=false;return}if(still&&t-SHIFT>sketch.end)return;clean=false;still=t-SHIFT>sketch.end;
   sketch.draw(t-SHIFT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sketch.ct);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sketch.c);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);wipe(INK);full(DG,INK,{uC:{tex:sketch.ct},al:1.75},'add')},
  globe(t,F,{ctr,s,lon0,la0,al,scan,arc,day,rk}){const un={t,s,lon0,la0,ctr};
   full(GB,F,{t,uE:ei,ctr,R:s,al,scan,day,rk},'over');const la=al*(1-day);if(la<=0)return;strip(LN,F,gi,4,{...un,al:.95*la,scan});if(arc>0){strip(AC,F,ai,2*(NS+1),{...un,al:arc,scan});strip(PG,F,pg,4,{...un,al:arc,scan})}}}};

// ---------------- 宇宙ヘルメットのmiruky ----------------
const SW=RS+.42;
const astro=(tx,L)=>{
 const im=tex(ASSET.helmet,{pre:true,mip:true}),F=target(()=>[W*Math.min(1,SCALE),H*Math.min(1,SCALE)],{whole:true,mip:true});
 const MP2=prog(`uniform sampler2D uI,uH;uniform vec2 c,ld;uniform float sz,ro,sq,bend,blink,ex,ref,rk,lod;uniform vec4 lm;uniform vec3 lc,amb;
 vec2 limb(vec2 p,vec2 v,vec2 dir,float an){vec2 d=p-v;float w=smoothstep(0.,.085,dot(d,dir))*smoothstep(.17,.08,abs(dot(d,vec2(-dir.y,dir.x))));return v+rot(an*w)*d;}
 void main(){vec2 q=rot(ro)*(px-c)/sz;q*=vec2(1.+.55*sq,1./(1.+sq));q.x-=bend*q.y*q.y*(q.y<0.?-1.:1.);if(max(abs(q.x),abs(q.y))>.62){o=vec4(0);return;}vec2 u=q+.5;
  u=limb(u,vec2(.245,.655),normalize(vec2(-1.,-.35)),lm.x);u=limb(u,vec2(.755,.665),normalize(vec2(1.,-.35)),lm.y);u=limb(u,vec2(.29,.86),normalize(vec2(-1.,.35)),lm.z);u=limb(u,vec2(.66,.905),normalize(vec2(.5,1.)),lm.w);
  for(int i=0;i<2;i++){vec2 e=vec2(i<1?.380:.605,.436),d=u-e;if(abs(d.x)<.034&&abs(d.y)<.045)u.y=e.y+clamp(d.y*mix(1.,7.,blink),-.044,.044);}
  if(min(u.x,u.y)<0.||max(u.x,u.y)>1.){o=vec4(0);return;}vec4 k=textureLod(uI,u,lod);if(k.a<.004){o=vec4(0);return;}vec3 b=pow(k.rgb/k.a,vec3(2.2));
  vec2 l=rot(ro)*ld;float sh=smoothstep(-.55,.55,dot(q,l));float rim=1.-textureLod(uI,u+l*.045,3.2).a,ri2=1.-textureLod(uI,u+l*.016,1.5).a;
  vec3 col=b*(amb*mix(.50,1.12,sh)+lc*.34*sh)+lc*(rim*rim*.42+ri2*.75)*rk;
  vec2 v=(u-vec2(.5,.362))/vec2(.300,.222);float r2=dot(v,v),in1=smoothstep(1.,.86,r2);if(in1>0.&&ref>0.){vec2 h=vec2(985.,520.)/vec2(1920.,1080.)+vec2(-v.x,v.y)*(.30+.16*r2);col+=textureLod(uH,vec2(h.x,1.-h.y),max(2.-uLo,0.)).rgb*ref*in1*(.02+.60*r2*r2);}
  o=vec4(col*ex*k.a,k.a);}`);
 // 飛んだあとに残る光の尾
 const TL=prog(`uniform vec2 a,b;uniform float w,k;void main(){vec2 d=b-a;float L=length(d)+1e-3;d/=L;vec2 p=px-a;float s=clamp(dot(p,d)/L,0.,1.);float r=length(p-d*s*L);float v=mix(.25,1.,s)*w;o=vec4((vec3(1.5,.75,.28)*exp(-r*r/(v*v*.10))*.9+vec3(.45,.55,1.5)*exp(-r/(v*.55))*.45)*k*s*s,0.);}`);
 const CP=prog(`uniform sampler2D uS;uniform float al;void main(){o=texture(uS,dom(px))*al;}`);
 // 文字を追いかける横位置（ペン先を大きくならしたもの）
 const pS=t=>{let x=0,w=0;for(let i=-30;i<=30;i++){const k=Math.exp(-i*i/170);x+=tx.penAt(seg(t+i*.02,T0,T0+WD))[0]*k;w+=k}return x/w};
 //    時刻、横、縦、高さ、傾き、ぼけ
 const[vx,vy,vw,vh]=VIEW,X=x=>960+(x-960)*Math.min(1,vw/W*1.04),Y=y=>540+(y-540)*Math.min(1,vh/H*1.03),dy=tx.TR[1]-505,g=L.k;
 const wr=[.3,.8,1.3,1.8,2.3];
 // 縦長の画面では題名の下を、横長では題名の上を通る
 const K=L.tall?(()=>{const w=vw,x0=vx,m=1+(L.k-1)*.3,b=tx.lines[1][1]+tx.TR[3]*.5+m*125;return[[-.4,x0+w*.20,b-30*m,m*170,-.30,5.2],...wr.map((t,i)=>[t,x0+w*[.26,.44,.60,.44,.62][i],b+[-46,-50,-26,-10,-14][i]*m,m*[176,184,190,198,206][i],[.16,.06,.18,.04,.12][i],[4.6,4.2,4.2,4.0,3.8][i]]),
  [2.75,x0+w*.74,b-10,m*216,.20,3.2],[3.2,x0+w*.70,b+10,m*226,.02,2.0],[3.65,x0+w*.62,b+30,m*236,-.07,1.3],[4.10,x0+w*.60,b+30,m*238,-.02,1.3],[4.40,x0+w*.52,b+20,m*236,-.22,1.6],[4.62,x0+w*.42,b+40,m*250,-.52,1],[4.95,x0+w*.33,b+90,m*280,-.26,1],[5.28,x0+w*.35,b+150,m*296,.05,1],[5.55,x0+w*.42,b+180,m*300,.30,1],[5.9,x0+w*.46,b+190,m*300,.38,1]]})()
 :[[-.4,pS(.2)-150*g,505+dy-35*g,205*g,-.30,5.2],...wr.map((t,i)=>[t,pS(t-.10)+[-10,6,-4,4,0][i],505+dy-[107,119,131,157,167][i]*g,[224,230,238,244,254][i]*g,[.16,.06,.18,.04,.12][i],[4.6,4.2,4.2,4.0,3.8][i]]),
  ...[[2.75,1192,362,282,.24,3.2],[3.2,1138,288,314,.02,2.0],[3.65,1066,212,338,-.07,1.3],[4.10,1040,218,338,-.02,1.3],[4.40,968,186,330,-.26,1.6],[4.62,872,220,338,-.62,1],[4.95,712,372,392,-.30,1],[5.28,676,560,424,.05,1],[5.55,722,676,430,.32,1],[5.9,770,706,430,.4,1]].map(([t,x,y,h,...z])=>[t,X(x),Y(y),h*g,...z])];
 const spl=(t,c)=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const A=K[Math.max(i-1,0)],B=K[i],Cc=K[i+1],Dd=K[Math.min(i+2,K.length-1)],h=Cc[0]-B[0],u=clamp((t-B[0])/h),m0=i?(Cc[c]-A[c])/(Cc[0]-A[0])*h:(Cc[c]-B[c]),m1=i+2<K.length?(Dd[c]-B[c])/(Dd[0]-B[0])*h:(Cc[c]-B[c]),u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*B[c]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*Cc[c]+(u3-u2)*m1};
 const LN0=RS-.12,LN1=XO+.02;
 const at=t=>{const b=1-seg(t,LN0-.1,LN0+.1);let x=spl(Math.min(t,LN0),1)+5*Math.sin(t*2.3)*b,y=spl(Math.min(t,LN0),2)+8*Math.sin(t*3.5)*b,h=spl(Math.min(t,LN0),3),ro=spl(Math.min(t,LN0),4);const mb=spl(Math.min(t,4.4),5);
  const wv=t>HIT?1.5:1;let sq=.035*Math.sin(t*6.6),lm=[.26*Math.sin(t*7.6)*wv,-.26*Math.sin(t*7.6+.7)*wv,.20*Math.sin(t*5.7+1),-.20*Math.sin(t*5.7+2.2)];
  // ためてから、銀河の芯へ頭から飛び込む
  const an=E.s(seg(t,LN0-.24,LN0))*(1-E.s(seg(t,LN0,LN0+.10)));sq+=-.15*an;y+=16*an;h*=1+.05*an;const u=seg(t,LN0,LN1);if(u>0){const dx=x-GC[0],dy=y-GC[1],R=Math.hypot(dx,dy),a0=Math.atan2(dy,dx),f=Math.pow(1-u,1.35),e=E.i2(u),a=a0+1.5*e;const P=(v)=>{const ff=Math.pow(1-v,1.35)*(1+.55*Math.sin(Math.min(v*3,1)*Math.PI)*.18),aa=a0+1.5*v*v;return[GC[0]+Math.cos(aa)*R*ff,GC[1]+Math.sin(aa)*R*ff]};const p=P(u),p2=P(Math.min(u+.02,1));x=p[0];y=p[1];const th=Math.atan2(p2[0]-x,-(p2[1]-y));ro=mix(ro,u<.97?th:ro,E.s(seg(u,0,.28)));h=h*(1.0*Math.pow(1-u,1.15)+.035);sq=.20*E.s(seg(u,.02,.2))*(1-.5*u);lm=lm.map((q,i)=>q*.4+[.25,-.25,.2,-.2][i]*0)}
  return{x,y,h,ro,sq,mb,lm,u,bend:.10*Math.sin(t*3.1+.5),blink:[1.1,3.42,3.95,5.02].reduce((q,b)=>Math.max(q,Math.exp(-Math.pow((t-b)/.045,4))),0)}};
 return{F,at,
  draw(t,GA,lp){const m=at(t),hit=t>=HIT;wipe(F);
   let ld,lc,amb,ex=1,rk,ref;if(hit){const dx=GC[0]-m.x,dy=GC[1]-m.y,l=Math.hypot(dx,dy)+1;ld=[dx/l,dy/l];const f=Math.exp(-(t-HIT)*4);lc=[1.7+5*f,1.15+5*f,.95+5.4*f];amb=[.92,.78,.66];rk=.8;ref=.42;ex=1+1.6*E.i2(m.u)}else{const c=seg(t,HIT-1,HIT),g=[mix(1330,I[0],c*c),mix(200,I[1],c*c)],p=c>0?g:lp,dx=p[0]-m.x,dy=p[1]-m.y,l=Math.hypot(dx,dy)+1,n=Math.exp(-l*l/90000)*(c>0?E.s(c)*1.6:lp[2]);ld=[dx/l,dy/l];lc=c>0?[.9*n,1.15*n,1.6*n]:[1.6*n,1.2*n,.85*n];amb=[.52,.52,.62];rk=.7;ref=.35}
   clip(F,[m.x-m.h,m.y-m.h,m.x+m.h,m.y+m.h]);full(MP2,F,{t,uI:im,uH:GA,c:[m.x,m.y],ld,sz:m.h,ro:m.ro,sq:m.sq,bend:m.bend,blink:m.blink,ex,ref,rk,lod:Math.max(0,Math.log2(708/m.h*W/F.w)-.35),lm:m.lm,lc,amb});clip(F);mips(F)},
  over(t,T,al=1){const m=at(t);if(m.u>0){const b=at(t-.10);full(TL,T,{t,a:[b.x,b.y],b:[m.x,m.y],w:Math.max(m.h*.42,10),k:E.s(seg(m.u,.03,.25))*(1-E.s(seg(t,LN1-.11,LN1-.04)))},'add')}al*=1-E.s(seg(m.u,.74,.90));if(al>0)full(CP,T,{t,uS:F,al},'over')}}};

// ---------------- 割れるガラス ----------------
const glass=(tx,GA,INK,am,L,ql,S)=>{
 const tb2=target(()=>[2045,340],{whole:true}),TB=prog(`uniform sampler2D a,b;void main(){ivec2 z=textureSize(a,0),c=ivec2(uv*vec2(z));vec3 s=vec3(0);float w=0.,wm=0.;for(int j=-8;j<=8;j++)for(int i=-8;i<=8;i++){ivec2 e=clamp(c+ivec2(i,j),ivec2(0),z-1);vec3 m=texelFetch(a,e,0).rgb;float k=exp(-float(i*i+j*j)/3.),g=m.r*k+1e-6;s.x+=g*(m.g*65280.+m.b*255.)/65535.;w+=g;s.y+=m.r*k;s.z+=(texture(b,(vec2(e)+.5)/vec2(z)).r*2.-1.)*k;wm+=k;}o=vec4(s.x/w,s.yz/wm,1.);}`);
 const TXT=TXTL;
 // 時間の進み方（ぶつかる瞬間は速く、そのあとほぼ止まる）
 const N=2400,tb=new Float32Array(N+1);{let a=0;for(let i=0;i<=N;i++){const t=i/240;tb[i]=a;if(t>=HIT){const s=E.s(seg(t,SLOW,SLOW+.26)),r=E.i2(seg(t,RS,RS+.5));a+=(mix(1,.050,s)+r*1.1)/240}}}
 const vt=t=>{const f=clamp(t*240,0,N-1),i=f|0;return mix(tb[i],tb[i+1],f-i)};
 // 破片：衝突点から放射状と輪の形に割る
 const rn=rnds(6000,1,41);let ri=0;const R=()=>rn[ri++%6000];const NA=26,rad=[0,30,74,140,232,356,520,740,1040,1500,2900],K=rad.length-1;
 const an=[];for(let i=0;i<NA;i++)an.push((i+(R()-.5)*.72)/NA*6.28318);const rr=[];for(let k=0;k<=K;k++){rr.push(an.map(()=>rad[k]*(k==K?1:1+(R()-.5)*.42)))}
 const pt=(i,k)=>{i=(i+NA)%NA;return[I[0]+Math.cos(an[i])*rr[k][i],I[1]+Math.sin(an[i])*rr[k][i]]};
 for(const k of[1,2,3])for(let i=1;i<NA;i+=2){const a=pt(i-1,k),b=pt(i+1,k),dx=Math.cos(an[i]),dy=Math.sin(an[i]),ex=b[0]-a[0],ey=b[1]-a[1],de=dx*ey-dy*ex;rr[k][i]=((a[0]-I[0])*ey-(a[1]-I[1])*ex)/de}
 const cells=[];for(let i=0;i<NA;i+=2)for(let k=0;k<3;k++)cells.push(k==0?[pt(i,0),pt(i,1),pt(i+2,1)]:[pt(i,k),pt(i,k+1),pt(i+2,k+1),pt(i+2,k)]);
 for(let i=0;i<NA;i++)for(let k=3;k<K;){let m=1;if(k<K-2&&R()<.42)m=2;cells.push([pt(i,k),pt(i,k+m),pt(i+1,k+m),pt(i+1,k)]);k+=m}
 const polys=[];for(const c of cells){if(c.length==4&&R()<.52){const s=R()<.5?0:1;polys.push([c[s],c[s+1],c[(s+2)%4]],[c[s],c[(s+2)%4],c[(s+3)%4]])}else polys.push(c)}
 const vb=[],sh=[];for(const p of polys){const n=p.length,cx=p.reduce((a,q)=>a+q[0],0)/n,cy=p.reduce((a,q)=>a+q[1],0)/n;const el=[];for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;if((a[0]-cx)*nx+(a[1]-cy)*ny<0){nx=-nx;ny=-ny}el.push([a,b,nx,ny,l])}
  const ed=q=>{const o=[1e4,1e4,1e4,1e4];el.forEach((e,i)=>o[i]=Math.abs((e[0][0]-q[0])*e[2]+(e[0][1]-q[1])*e[3]));return o};const st=vb.length/11;
  const tri=(A,B,C,nr,ty)=>{const cr=[(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])];const L=cr[0]*nr[0]+cr[1]*nr[1]+cr[2]*nr[2]<0?[A,C,B]:[A,B,C];for(const q of L)vb.push(q[0],q[1],q[2],...(ty==2?[q[2]+TH,-q[2],1e4,1e4]:ed(q)),...nr,ty)};
  for(let i=1;i<n-1;i++){tri([...p[0],0],[...p[i],0],[...p[i+1],0],[0,0,1],0);tri([...p[0],-TH],[...p[i],-TH],[...p[i+1],-TH],[0,0,-1],1)}
  for(const[a,b,nx,ny]of el){tri([...a,0],[...b,0],[...b,-TH],[nx,ny,0],2);tri([...a,0],[...b,-TH],[...a,-TH],[nx,ny,0],2)}
  const dx=cx-I[0],dy=cy-I[1],r=Math.hypot(dx,dy)||1,ux=dx/r,uy=dy/r;const f=Math.exp(-r/430);let ax=[-uy+(R()-.5)*1.1,ux+(R()-.5)*1.1,(R()-.5)*1.3];const al=Math.hypot(...ax);ax=ax.map(x=>x/al);
  sh.push({st,n:vb.length/11-st,cx,cy,r,ux,uy,ax,vr:(1150*f+240)*(.12+1.15*R()),vz:(1750*f*(.10+1.25*R()*R()+.2*R())+330*(.2+1.5*R())),w:(9.5*f+1.7)*(.4+1.2*R())*(R()<.2?-1:1),fl:.7+.6*R()})}
 const va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vb),gl.STATIC_DRAW);[[3,0],[4,3],[3,7],[1,10]].forEach(([s,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,gl.FLOAT,false,44,o*4)});
 // 縁をなめらかにするための多重標本の描き先
 const M=view(1,{samples:4});
 const LIB=`uniform sampler2D uH,uK,uMk;uniform float zm,mb,mk;uniform vec2 foc;vec2 wp(vec2 p){return foc+(p-vec2(960.,540.))/zm;}uniform vec4 gl0;uniform float bk,open;
 vec3 spec(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
 // 裏側から来る光
 vec3 glow(vec2 p){float d=length(p-gl0.xy);return bk*(vec3(1.,.93,.82)*(gl0.z*gl0.z/(d*d+gl0.z*gl0.z*.30+1.))+vec3(.35,.62,1.25)*.55*exp(-d/(gl0.z*3.2+1.)));}
 vec3 hb(vec2 p,float lo){vec2 u=p/vec2(${W}.,${H}.);u=1.-abs(1.-mod(u,2.));return textureLod(uH,vec2(u.x,1.-u.y),max(lo-uLo,0.)).rgb;}
 vec3 scene(vec2 p,float lo){return hb(p,lo)+glow(p);}
 uniform vec4 uFd;uniform int uFn;vec3 frost(vec2 p){vec3 c=vec3(0);float j=h21(gl_FragCoord.xy)*6.283;vec4 m=vec4(0);float ml=log2(max(mb,1.));float fn=float(uFn),fk=sqrt(20./fn);for(int i=0;i<uFn;i++){float a=float(i)*2.39996+j;vec2 d=vec2(cos(a),sin(a))*sqrt(float(i)+.5)*fk;c+=hb(p+d*24.,4.);vec2 u=(p+d*mb)/vec2(1920.,1080.);m+=textureLod(uMk,vec2(u.x,1.-u.y),ml);}vec2 fz=sat((p.yx-uFd.xz)/(uFd.yw-uFd.xz));fz=fz*fz*(3.-2.*fz);m*=(1.-.80*fz.x*fz.y)/fn;c/=fn;c=c/(1.+1.6*max(c.r,max(c.g,c.b)));return c*vec3(.52,.46,1.02)*(1.-m.a*.88)+m.rgb*vec3(2.15,1.70,1.18)*mk+glow(p);}
 `;
 const BG=prog(LIB+`void main(){vec2 p=wp(px);o=vec4(hb(p,0.)+glow(p),1.);}`);
 const VSH=`layout(location=0)in vec3 a;layout(location=1)in vec4 e;layout(location=2)in vec3 n;layout(location=3)in float ty;uniform vec4 Q;uniform vec3 C0,Tr;uniform vec2 yp;uniform float zp,zm;uniform vec2 foc;out vec3 P,Nr;out vec2 lp;out vec4 ed;flat out float ty2;
 vec3 qr(vec3 v){return v+2.*cross(Q.xyz,cross(Q.xyz,v)+Q.w*v);}
 vec3 cm(vec3 v){v.xz=mat2(cos(yp.x),-sin(yp.x),sin(yp.x),cos(yp.x))*v.xz;v.yz=mat2(cos(yp.y),-sin(yp.y),sin(yp.y),cos(yp.y))*v.yz;return v;}
 void main(){vec3 p=qr(a-C0)+C0+Tr;vec3 pv=vec3(${I[0]}.,${I[1]}.,zp);P=cm(p-pv)+pv;Nr=cm(qr(n));lp=a.xy;ed=e;ty2=ty;vec2 c=vec2(960.,540.);float w=(${D}.-P.z)/${D}.;vec2 s=((P.xy-c)-(foc-c)*w)*zm+(c-uV.xy)*w;gl_Position=vec4(s/uV.zw*vec2(2.,-2.)+vec2(-1.,1.)*w,0.,w);}`;
 const IN=fog(tx,tb2);const GS=prog(TXT+LIB+fogLib(tx)+`uniform sampler2D uCl;uniform vec2 uTc;vec3 hb2(vec2 p){vec3 c=hb(p,2.6)*.62+hb(p,1.2)*.38;return c/(1.+.42*max(c.r,max(c.g,c.b)));}
in vec3 P,Nr;in vec2 lp;in vec4 ed;flat in float ty2;out vec4 o;uniform float hal,T,Wd,crk,sd,fade,lift,tau;uniform vec2 I;
 float bx(vec3 d,vec3 c,vec3 u,vec2 s,float f){float z=dot(d,c);if(z<=0.)return 0.;vec3 v=cross(c,u);vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(f,-f,max(q.x,q.y));}
 vec3 env(vec3 d){vec3 c=mix(vec3(.05,.015,.10),vec3(.01,.05,.13),smoothstep(-.6,.6,-d.y));c+=vec3(.45,.10,.75)*pow(fbm(d*.45+.3),3.)*1.2+vec3(.05,.4,.8)*pow(ridge(d*.6+2.),3.)*.7;
  c+=vec3(3.4,3.8,4.6)*bx(d,normalize(vec3(-.55,-.55,.63)),normalize(vec3(.7,-.7,0.)),vec2(1.3,.10),mix(.16,.05,open));c+=vec3(2.6,1.2,3.2)*bx(d,normalize(vec3(.75,.15,.65)),normalize(vec3(.1,1.,0.)),vec2(1.2,.07),.05);c+=vec3(.7,2.6,3.6)*bx(d,normalize(vec3(.10,.72,.68)),normalize(vec3(1.,.15,0.)),vec2(1.2,.06),.05);c+=vec3(.50,.42,.50)*bx(d,normalize(vec3(.0,-.1,-1.)),normalize(vec3(1.,.5,0.)),vec2(1.0,.10),.16);return c;}
 void main(){float upx=max(1.,uV.z/uFs.x);vec2 spx=wp(uV.xy+vec2(gl_FragCoord.x,uFs.y-gl_FragCoord.y)/uFs*uV.zw);float kI=0.;vec3 V=normalize(vec3(960.,540.,${D}.)-P);vec3 N=normalize(Nr);if(dot(N,V)<0.)N=-N;
  float e=min(min(ed.x,ed.y),min(ed.z,ed.w));float r=length(lp-I);float on=smoothstep(0.,-40.,r-crk+(texture(uN,vec3(lp/300.,.2)).r-.5)*260.);
  float near=exp(-r/420.);
  if(ty2>1.5){ // 割れ口：貝殻のような筋と虹
   if(on<=0.)discard;vec3 w=vec3(texture(uN,vec3(lp/60.,ed.x/40.)).r,texture(uN,vec3(lp/60.+.5,ed.x/40.)).b,.5)-.5;N=normalize(N+w*.9);vec3 R=refract(-V,N,.66);vec2 off=R.xy*420.;vec3 c=scene(spx+off,2.)*vec3(.55,.85,.95);float nv=sat(dot(N,V));vec3 sp=spec(nv*1.8+ed.x*.045+sd);
   c+=vec3(.05,.32,.42)*(.35+.65*ed.x/${TH}.)*.55;c+=sp*sp*(.18+2.2*near*bk*.35+1.3*pow(sat(dot(reflect(-V,N),normalize(vec3(-.5,-.5,.7)))),6.));c+=env(reflect(-V,N))*(.10+.9*pow(1.-nv,4.));float a=.93*on*fade;o=vec4(c*a,a);return;}
  vec2 g=normalize(vec2(dFdx(e),-dFdy(e))+1e-5);vec3 N0=N;vec3 bmp=vec3(texture(uN,vec3(lp/520.,sd)).r-.5,texture(uN,vec3(lp/520.+.5,sd)).b-.5,0.);N=normalize(N+bmp*mix(.006,.05,open)+vec3(g,0.)*exp(-e/5.)*.35*on);
  float nv=sat(dot(N,V));vec3 R=refract(-V,N,1./1.5);vec2 of=(R.xy/max(-R.z,.15)-(-V).xy/max(V.z,.15))*300.*mix(.12,1.,open);
  vec3 c=vec3(0),ws=vec3(0);if(open>.5)for(int i=0;i<6;i++){float k=float(i)/5.;vec3 m=vec3(sat(1.-k*2.),1.-abs(k*2.-1.),sat(k*2.-1.));c+=scene(spx+of*(.80+.40*k),1.6)*m;ws+=m;}c/=max(ws,vec3(1e-3));float cl=open*smoothstep(-200.,200.,crk-r)*smoothstep(0.,.10,tau);if(cl<1.)c=mix(frost(spx+of),c,cl);
  vec3 tint=mix(vec3(.20,.26,.38),vec3(.62,.78,.92),cl);c*=tint;
  float F=.045+.95*pow(1.-nv,5.);c+=env(reflect(-V,N))*F*mix(vec3(.10,.13,.22)*smoothstep(.25,.75,fbm(vec3(lp/900.,.4))+.12),vec3(2.1),open);
  // 刻んだ文字：縁が光り、裏面にも写る
  vec3 x=txt(lp);float ag=(T-x.y)*Wd,w1=smoothstep(0.,.055,ag);
  
  float cv=x.x*smoothstep(0.,.10,ag),wA=smoothstep(0.,.28,ag);float clr=texture(uCl,dom(lp)).r;
  float re=1.-smoothstep(2.95,3.85,t);clr*=re;if(clr>.002){float s0=sat(-x.z),dp=s0*35.;vec2 g0=vec2(985.,520.)+(lp-uTc)*.92+vec2(-t*7.,0.);vec3 lz=hb2(g0);
  vec2 ls=lp;lz+=(st2(ls*1.15+vec2(t*8.,0.),21.,.30)*1.5+st2(ls*.8+vec2(t*8.,9.),63.,.42)*2.4);lz*=.80*(1.-.66*pow(1.-s0,1.6)*wA)*(1.-.34*exp(-dot((lp-uTc-vec2(31.,0.))*vec2(1.,1.5),(lp-uTc-vec2(31.,0.))*vec2(1.,1.5))/24000.));
  float ma=textureLod(uMk,dom(lp),4.).a;c=mix(c,lz,clr*(1.-.85*ma));}
  float in1=sat(x.z/.07+.2);c=mix(c,mix(vec3(1.75,1.62,1.62),vec3(2.20,2.04,1.78),in1)*(1.+.35*lift),cv);c+=vec3(4.4,3.1,1.7)*cv*exp(-ag*8.);
  vec2 ku=vec2(lp.x/1920.,1.-lp.y/1080.);if(ku.x>0.&&ku.x<1.&&ku.y>0.&&ku.y<1.){vec3 k1=texture(uK,ku).rgb,k2=texture(uK,ku+(V.xy/max(V.z,.2)*30.+vec2(3.,5.))*vec2(1.,-1.)/vec2(1920.,1080.)).rgb;k1*=1.-.80*hal*smoothstep(-1.,-.25,x.z);c+=k1*(1.+.5*open);kI=dot(k1,vec3(.35));}
  // ひび
  float li=(.25+1.9*near)*(.35+bk*.40);vec3 sp=spec(e*.055+sd*1.7+N0.x*1.4);float ln=exp(-e*e*.55/(upx*upx));c+=on*(ln*(vec3(.75,.95,1.15)*.75+vec3(1.,.9,.75)*li*2.0)+exp(-e/6.)*sp*sp*(.10+li*.34));
  float a=mix(1.,mix(.66,.94,sat(F*1.6+x.x*w1*.6+kI)),cl)*fade;if(!(c.x+c.y+c.z<1e4))c=vec3(.2,.25,.35);o=vec4(c*a,a);}`,VSH);
 // 粉のように細かいかけら
 const DS=prog(`in vec2 q;in vec3 c;out vec4 o;void main(){float d=dot(q,q);if(d>1.)discard;o=vec4(c*(exp(-d*5.)+.8*exp(-abs(q.x)*11.-abs(q.y)*2.6)*.6+.8*exp(-abs(q.y)*11.-abs(q.x)*2.6)*.6),0);}`,`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float tau,zp,fly,al;uniform vec2 yp;out vec2 q;out vec3 c;
 void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vec4(2);if(tau<=0.)return;float an=a.x*6.2832,r0=30.+560.*a.y*a.y;vec2 u=vec2(cos(an),sin(an));vec3 p=vec3(vec2(${I[0]}.,${I[1]}.)+u*(r0+(1900.*exp(-r0/420.)+260.)*(.3+1.1*a.z)*tau),(2900.*exp(-r0/500.)*a.w*a.w*1.6+200.*b.x)*tau+fly*1.1*(.5+b.y));vec3 pv=vec3(${I[0]}.,${I[1]}.,zp);p-=pv;p.xz=mat2(cos(yp.x),-sin(yp.x),sin(yp.x),cos(yp.x))*p.xz;p.yz=mat2(cos(yp.y),-sin(yp.y),sin(yp.y),cos(yp.y))*p.yz;p+=pv;float w=(${D}.-p.z)/${D}.;if(w<.06)return;
  float tw=pow(abs(sin(tau*(18.+30.*b.z)+t*(1.+2.*b.z)+b.w*40.)),18.);float s=min((.7+1.5*b.y*b.y*b.y)/w*(1.+1.6*tw),7.);c=mix(vec3(.6,.85,1.3),vec3(1.4,1.0,.65),step(.6,b.x))*(.16+2.4*tw)*al;vec2 e=vec2(960.,540.)+(p.xy-vec2(960.,540.))/w+q*s*2.2;gl_Position=vec4(clipP(e),0,1);}`),ds=inst(rnds(1500,8,5),[4,4]);
 // 突き抜けていく彗星の光の筋
 const CM=prog(`uniform vec4 a,b;uniform float k;void main(){vec2 d=b.xy-a.xy;float l=length(d);d/=max(l,1.);vec2 q=vec2(dot(px-a.xy,d),dot(px-a.xy,vec2(-d.y,d.x)));float s=q.x/max(l,1.);float w=mix(a.z,b.z,sat(s));float m=smoothstep(-.02,.12,s)*smoothstep(1.03,.97,s);float n=texture(uN,vec3(q.x/900.,q.y/90.,t*.5)).r;vec3 c=(vec3(1.6,1.4,1.1)*exp(-pow(q.y/w,2.)*3.)*2.+vec3(.3,.55,1.2)*exp(-abs(q.y)/w*1.3)*(.3+n))*m*(.15+s*s);float h=length(px-b.xy);c+=vec3(1.6,1.3,1.)*b.z*b.z/(h*h+b.z*b.z*.3)*b.w;o=vec4(c*k,0.);}`);
 const s5=u=>u*u*u*(u*(u*6-15)+10);
 const proj=yp=>(x,y)=>{let X=x-I[0],Y=y-I[1],Z=0;const c=Math.cos(yp[0]),s=Math.sin(yp[0]);[X,Z]=[c*X+s*Z,-s*X+c*Z];const c2=Math.cos(yp[1]),s2=Math.sin(yp[1]);[Y,Z]=[c2*Y+s2*Z,-s2*Y+c2*Z];const w=(D-Z)/D;return[960+(X+I[0]-960)/w,540+(Y+I[1]-540)/w]};
 // ペン先を追う寄りのカメラ → 題名の全体 → ガラスの全体
 const cam=t=>{const hit=t>=HIT,fly=E.i3(seg(t,RS-.05,RS+.80))*3900,orb=E.io(seg(t,HIT+.05,RS+.1)),back=E.io(seg(t,RS-.15,RS+.55));
  const yaw=1-E.io(seg(t,.3,3.35)),yp=[-.36*yaw+.36*orb-.36*back,.13*yaw-.10*orb+.10*back],zp=hit?170*orb*(1-back):0;
  const p1=s5(seg(t,-.35,2.85)),p2=s5(seg(t,2.45,3.85)),C=L.cam,a=proj(yp)(mix(C.from[0],C.to[0],p1),mix(C.from[1],C.to[1],p1));
  return{fly,yp,zp,foc:[mix(a[0],960,p2),mix(a[1],540,p2)],zm:Math.exp(mix(mix(Math.log(C.zoom[0]),Math.log(C.zoom[1]),p1),0,p2))}};
 return{prepare(){full(TB,tb2,{a:tx.map,b:tx.sdf})},cam,draw(t){
  const T=seg(t,T0,T0+WD)*1.0001,tau=vt(t),hit=t>=HIT;
  const{fly,yp,zp,foc,zm}=cam(t);IN.pre(t);
  // 裏から来る彗星の光
  const ap=seg(t,HIT-1.0,HIT),gz=hit?80+130*Math.min(1,tau*5):3+80*Math.pow(ap,4),gp=[mix(1330,I[0],E.i2(ap)),mix(200,I[1],E.i2(ap))];const bk=hit?(mix(1.35,2.7,E.s(seg(t,HIT,HIT+.055)))*Math.exp(-Math.max(0,t-HIT-.03)*7.5)+.10*Math.exp(-Math.max(0,t-SLOW)*1.4))*(1-seg(t,RS,RS+.6)):ap>0?(.5+1.5*ap*ap*ap):0;
  const un={...tx.un,uTm:tb2,uTc:[tx.TR[0],tx.TR[1]],uFd:L.dim,uFn:ql.taps(),hal:L.hal,uH:GA,uK:INK,uMk:am.F,mb:am.at(t).mb,mk:1.25,t,gl0:[gp[0],gp[1],gz,0],bk,open:hit?1:0,yp,zp,zm,foc};
  // 割れる前はガラスが画面を埋めるので、裏の一枚は描かない
  if(hit)full(BG,M,un);else wipe(M);const crk=hit?seg(t,HIT-.02,HIT+.15)*3300:-500;
  to(M);blend('over');gl.enable(gl.CULL_FACE);gl.frontFace(gl.CW);gl.bindVertexArray(va);
  const Q=sh.map((s,i)=>{const ts=Math.max(tau-s.r/9000,0),dr=s.vr*ts,z=s.vz*ts+fly*s.fl;const c=[s.cx-I[0]+s.ux*dr,0,z-zp];return{s,i,ts,dr,z,d:c[2]*Math.cos(yp[0])+c[0]*Math.sin(-yp[0])}}).sort((a,b)=>a.d-b.d);
  setProgram(GS,{...un,T:t<T0?-1:T,Wd:WD,crk,I,lift:seg(t,HIT-.35,HIT)*(hit?Math.exp(-(t-HIT)*2.2)*.8+.2:1),tau});
  for(const{s,i,ts,dr,z}of Q){if(z>D*1.35)continue;const a=s.w*ts+fly*.0006*s.w,h=Math.sin(a/2);gl.uniform4f(GS.u.Q.l,s.ax[0]*h,s.ax[1]*h,s.ax[2]*h,Math.cos(a/2));gl.uniform3f(GS.u.C0.l,s.cx,s.cy,-TH/2);gl.uniform3f(GS.u.Tr.l,s.ux*dr,s.uy*dr,z);gl.uniform1f(GS.u.sd.l,(i*.6180339)%1);gl.uniform1f(GS.u.fade.l,1-seg(z,D*.62,D*.98));
   if(hit){gl.cullFace(gl.FRONT);gl.drawArrays(gl.TRIANGLES,s.st,s.n)}gl.cullFace(gl.BACK);gl.drawArrays(gl.TRIANGLES,s.st,s.n)}
  gl.disable(gl.CULL_FACE);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,M.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,S.f);gl.blitFramebuffer(0,0,M.w,M.h,0,0,M.w,M.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  if(t<HIT+.1)IN.draw(t,S,{yp,foc,zm});
  if(hit){strip(DS,S,ds,4,{t,tau,zp,yp,fly,al:1-seg(t,RS+.3,RS+.9)});const u=seg(t,HIT-.01,HIT+.20),e=E.o3(u);if(t<HIT+.8)full(CM,S,{t,a:[I[0],I[1],6,0],b:[mix(I[0],-900,e),mix(I[1],1500,e),mix(10,190,e),1-seg(t,HIT+.12,HIT+.22)],k:.8*Math.exp(-Math.max(0,t-HIT-.14)*8)},'add')}
  return{ap}}}};

// ---------------- 光のトンネル（銀河の芯を抜けた先） ----------------
const tunnel=()=>prog(`uniform sampler2D uS,uH;uniform vec2 C;uniform float Rw,k,rim,tun,dim,glw,wa,ro;void main(){vec4 s=texture(uS,uv);s.rgb*=dim;s.a=1.;vec2 d=px-C;float r=length(d);vec2 n=d/max(r,1e-3);
  if(tun>0.){float an=atan(d.y,d.x);float z=420./(r+30.);an+=z*.10+ro;vec3 q=vec3(cos(an),sin(an),0.)*.55+vec3(0,0,z*.16+t*1.25);float a=ridge(q*vec3(1.6,1.6,.55)),b=texture(uN,vec3(cos(an)*2.3,sin(an)*2.3,z*.05+t*.8)).b;float st=pow(a,3.)*1.3+pow(smoothstep(.55,.9,b),2.)*2.6;vec3 c=mix(vec3(.10,.30,1.2),vec3(.85,.20,1.0),texture(uN,vec3(n*.5,t*.2)).r*1.6-.3);c=mix(c,vec3(1.5,.92,.45),smoothstep(700.,40.,r)*.55);s.rgb+=c*st*tun*smoothstep(Rw*.98,Rw*1.5+60.,r)*(.35+r/900.);
   // 加速している間だけ、細い光の線が手前へ流れる
   if(wa>0.)for(int i=0;i<2;i++){float N=i<1?150.:230.,ac=(atan(d.y,d.x)+ro*.6)/6.2832*N,id=mod(floor(ac),N),h=h21(vec2(id,7.+float(i)*31.)),h2=h21(vec2(id,53.+float(i)*17.));if(h2<.45)continue;float f=fract(h*7.3+t*(.75+h*.6)-log(r*.02+.35)*.42),ln=smoothstep(.0,.03,f)*smoothstep(.34,.03,f),x=(fract(ac)-.5)/N*6.2832*r/(.9+r*.0022);
    s.rgb+=mix(vec3(.55,.85,1.7),vec3(1.5,1.1,1.7),h)*exp(-x*x)*ln*smoothstep(40.,330.,r)*wa*(.9+1.9*h2);}}
  s.rgb+=glw*vec3(1.25,1.05,1.65)*(exp(-r/55.)*3.2+exp(-r/210.)*.75);
  if(Rw>0.){float u=r/Rw,e=smoothstep(1.,1.-2.5/Rw,u);if(u<1.){float src=mix(.53565*length(uV.zw)*tan(u*1.22)/tan(1.22),r,k);vec2 q=C+n*src;vec2 hu=(q-uV.xy)/uV.zw;vec4 hc=vec4(0);for(int i=0;i<5;i++){float ca=(float(i)-2.)*.006*(1.-k)*u*u;vec2 z=clamp(hu+(hu-.5)*ca,0.,1.);vec4 x=texture(uH,vec2(z.x,1.-z.y));hc+=vec4(x.rgb*vec3(i<3,i>0&&i<4,i>1)/3.,x.a*.2);}
    vec2 ee=min(hu,1.-hu);float hw=.002+.16*(1.-k);hc.rgb*=smoothstep(0.,hw,min(ee.x,ee.y)+.002*k)*(1.+.7*(1.-k));s=mix(s,hc,e);}
   float w=6.+Rw*.012;s.rgb+=rim*(vec3(.9,1.1,1.6)*exp(-pow((r-Rw)/w,2.))*2.4+vec3(.35,.5,1.3)*exp(-abs(r-Rw)/(w*5.))*.7+vec3(1.4,.7,.3)*exp(-pow((r-Rw*.93)/(w*.8),2.))*.5);}
  o=s;}`);

// ---------------- たわむ方眼、地球儀、金属の玉 ----------------
const KS=['saturn','mars','moon','jupiter','venus','earth'],MASS={earth:[400,235],jupiter:[250,140],saturn:[185,115],mars:[130,95],moon:[110,85],venus:[130,90]},O=[-300,1250];
const sheet=(net,L)=>{
 const{PC,RR}=L,R0={earth:213,jupiter:86,saturn:52,mars:50,moon:35,venus:40};
 const NX=300,NY=190,X0=-1700,X1=3700,Y0=-1800,Y1=2500,vb=new Float32Array((NX+1)*(NY+1)*2);for(let j=0,o=0;j<=NY;j++)for(let i=0;i<=NX;i++){vb[o++]=mix(X0,X1,i/NX);vb[o++]=mix(Y0,Y1,j/NY)}
 const ib=new Uint32Array(NX*NY*6);for(let j=0,o=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i;ib.set([a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1],o);o+=6}
 const va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib,gl.STATIC_DRAW);gl.bindVertexArray(null);
 const CAM=`uniform vec2 uF;uniform float th,ya,zm,wl;uniform vec4 pl[6];uniform vec2 ms[6];uniform float rp;
 float well(vec2 s){float z=0.;for(int i=0;i<6;i++){vec2 d=s-pl[i].xy;z-=ms[i].x/sqrt(1.+dot(d,d)/(ms[i].y*ms[i].y));}float d=length(s-pl[5].xy);z=z*wl+34.*sin(d/44.-rp*13.)*exp(-d/620.-rp*1.9)*smoothstep(0.,60.,rp*1300.-d)*step(.001,rp);return z;}
 vec3 cam(vec3 q){q.xy-=uF;q.xy=rot(ya)*q.xy;float c=cos(th),s=sin(th);q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);return q*zm;}
 vec4 prj(vec3 q){float w=1500.-q.z;w=max(w,1.);return vec4((q.xy*1500.+(vec2(960.,540.)-uV.xy)*w)/uV.zw*vec2(2.,-2.)+vec2(-1.,1.)*w,0.,w);}\n`;
 const SH=prog(`in vec2 s;in float zz,dep;out vec4 o;uniform float fade,orb,puls,lit;uniform vec4 pl[6];
 float gd(vec2 p,float sp,float w){vec2 fw=max(fwidth(p),1e-3);vec2 q=abs(fract(p/sp-.5)-.5)*sp;vec2 a=(1.-smoothstep(vec2(w),w+fw*1.2,q))*sat(1.6-fw*3.2/sp)*sat(w*2.2/fw);return max(a.x,a.y);}
 void main(){float ed=1.-smoothstep(900.,1750.,length((s-vec2(960.,540.))*vec2(.72,1.)));float f1=gd(s,24.,.35),f2=gd(s,120.,.75);float hz=sat(-zz/260.);vec3 hl=mix(vec3(.10,.55,1.35),vec3(.95,.30,1.25),hz);hl+=vec3(.2,.9,1.1)*sat(zz/18.);vec3 c=vec3(.0047,.0113,.032)+hl*(f1*.10+f2*1.05)*(1.+1.6*hz);
  vec2 d=s-vec2(${O[0]}.,${O[1]}.);float r=length(d),an=atan(-d.y,d.x);float fw=max(length(vec2(dFdx(r),dFdy(r))),.5);for(int i=0;i<6;i++){float R0=length(pl[i].xy-vec2(${O[0]}.,${O[1]}.));float a0=atan(-(pl[i].y-(${O[1]}.)),pl[i].x-(${O[0]}.));float k=1.-smoothstep(.7,.7+fw*1.1,abs(r-R0));float ah=mix(-.1,1.75,sat(orb*1.35-float(i)*.06));float vis=smoothstep(ah,ah-.01,an);float dash=smoothstep(.0,.12,abs(fract(an*R0/22.)-.5)-.12);c+=vec3(.35,.72,1.15)*k*vis*dash*.8;float ph=fract((an-a0)*.16-puls*(.35+.05*float(i)));float tl=pow(1.-ph,14.);c+=mix(vec3(.4,.85,1.6),vec3(1.6,.9,.4),float(i)/6.)*tl*(k*3.+exp(-abs(r-R0)/6.)*.5)*vis;}
  float dE=length(s-pl[5].xy);c+=vec3(.05,.55,.70)*lit*exp(-dE/190.)*(.22+f2*1.2+f1*.5);o=vec4(c*ed*fade,ed*.55*fade);}`,`layout(location=0)in vec2 a;out vec2 s;out float zz,dep;\${CAM}void main(){s=a;zz=well(a);vec3 q=cam(vec3(a,zz));dep=q.z;gl_Position=prj(q);if(q.z>1380.)gl_Position=vec4(2,2,2,1);}`.replace('${CAM}',CAM));
 const BG=prog(SKY+`uniform float th,cov;uniform vec2 uF;void main(){vec2 p=px;vec2 q=rot(uF.x*.0001)*(p-960.)+vec2(uF.x*.3,th*420.);float n=fbm(vec3(q/900.,.3));vec3 c=vec3(.0018,.0028,.009)+vec3(.045,.018,.085)*pow(n,3.2)*1.6+vec3(.006,.045,.085)*pow(ridge(vec3(q/1000.,.6)),2.8)*.9;c+=sky(q);o=vec4(c*cov,cov);}`);
 // 枠。左上の角を出た所から時計回りに、枠に沿った長さで同じ速さに描く。r は本物の枠と同じ丸み
 const FR=prog(`uniform float u,al,r,hg;uniform vec4 bx;void main(){
  vec2 h=(bx.zw-bx.xy)*.5-r,p=px-(bx.xy+bx.zw)*.5,q=abs(p)-h;float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-r);
  float A=2.*h.x,B=2.*h.y,Q=1.5708*r,P=2.*(A+B)+4.*Q,U=u*P,s;
  if(q.x>0.&&q.y>0.)s=(p.y<0.?(p.x>0.?A:2.*(A+B)+3.*Q):(p.x>0.?A+Q+B:2.*A+B+2.*Q))+r*((p.x>0.)==(p.y>0.)?atan(q.y,q.x):atan(q.x,q.y));
  else if(q.y>q.x)s=p.y<0.?p.x+h.x:A+B+2.*Q+h.x-p.x;else s=p.x>0.?A+Q+p.y+h.y:2.*A+B+3.*Q+h.y-p.y;
  // 書き始めは長いぼかしにしておき、一周してきた先頭の光が、その上をなぞって埋める。どの瞬間にも切れ目ができない
  float w=U-s,w2=w-P,x=U>P-30.?mod(w+30.,P)-30.:w;
  float on=max((w>=0.?1.:exp(-w*w*.35))*smoothstep(0.,.17*P,s),w2>=0.?1.:exp(-w2*w2*.35));
  // 先頭の光。尾は線の太さまで細くなる
  float hd=(x>=0.?exp(-x/60.)*exp(-d*d*(.15+.010*x)):exp(-(x*x+d*d)*.15))*hg;
  o=vec4((vec3(.35,.9,1.5)*(exp(-d*d*1.6)*.75+exp(-d*.22)*.12)*on+vec3(3.2,3.84,4.8)*hd)*al,0.);}`);
 const ENV=`
 float sbox(vec3 d,vec3 c,vec3 u,vec2 s,float f){float z=dot(d,c);if(z<=0.)return 0.;vec3 v=cross(c,u);vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(f,-f,max(q.x,q.y));}
 vec3 env(vec3 d){d.yz=rot(.12)*d.yz;d.xz=rot(t*.16+envA)*d.xz;float y=d.y;float hz=y+(texture(uN,d*.55+.2).r-.5)*.34+(textureLod(uN,d*1.7,1.).b-.5)*.07;vec3 up=mix(vec3(1.25,1.45,1.75),vec3(.10,.30,.78),smoothstep(.0,.30,hz));up=mix(up,vec3(.010,.022,.075),smoothstep(.22,.78,hz));vec3 dn=mix(vec3(.006,.004,.012),vec3(.30,.13,.42),smoothstep(-.10,-.85,hz));vec3 c=mix(dn,up,smoothstep(-.012,.012,hz));c=mix(c,c*c*.62,lum);
  float n=fbm(d*.42+vec3(1.3,.2,.7)),n2=ridge(d*.55+2.);c+=vec3(.85,.16,.95)*pow(n,3.4)*1.3*smoothstep(.2,-.5,y)*(1.-lum*.6)+vec3(.10,.60,1.1)*pow(n2,4.)*1.5+vec3(1.3,.7,.25)*pow(ridge(d*.8+7.),6.)*1.6*smoothstep(.1,-.5,y);
  c+=vec3(2.6,3.1,4.0)*sbox(d,normalize(vec3(-.25,.80,.55)),normalize(vec3(.90,.28,0.)),vec2(.95,.20),.05);
  c+=vec3(1.9,.55,2.2)*sbox(d,normalize(vec3(-.95,.10,.25)),normalize(vec3(.0,1.,0.)),vec2(.95,.13),.05);
  c+=vec3(.35,1.7,2.5)*sbox(d,normalize(vec3(.93,.02,.33)),normalize(vec3(.12,1.,0.)),vec2(1.1,.10),.05);
  c+=vec3(2.7,1.45,.55)*sbox(d,normalize(vec3(.35,-.70,.55)),normalize(vec3(1.,.2,0.)),vec2(.55,.07),.06);
  c+=vec3(1.0,1.2,1.7)*sbox(d,normalize(vec3(.1,.35,-1.)),normalize(vec3(1.,.0,0.)),vec2(1.3,.12),.10);c+=lum*(vec3(.16,.22,.36)*smoothstep(.05,.55,y)+vec3(.30,.20,.46)*smoothstep(-.15,-.8,y)+vec3(2.6,2.8,3.2)*sbox(d,normalize(vec3(.0,.38,.92)),normalize(vec3(1.,.0,0.)),vec2(2.5,.10),.09));return c;}
`;
 const MT=prog(SKY+`uniform vec4 sp[8];uniform int nS;uniform float T,Wd,rT,k,ya,xa,D,envA,wob,cov,wR,wipeS;uniform vec3 wC;uniform float wip[6];uniform vec4 hp[6];uniform float lum,zm;uniform vec2 foc;
 ${ENV}
 float map(vec3 p){float s=0.;float d=1e4;for(int i=0;i<nS;i++){float q=length(p-sp[i].xyz)-sp[i].w;if(q<k*7.)s+=exp(-q/k);d=min(d,q);}
  d=s>0.?-k*log(s):d;
  if(wob>0.){vec3 q=(p-wC)/wR;float f=sin(q.x*3.1+t*5.3+sin(q.y*2.3+t*3.1))*sin(q.y*3.7-t*4.1)*sin(q.z*2.9+t*3.7)+.18*sin(q.x*5.3-t*7.+q.z*3.)*sin(q.y*4.9+t*6.1);vec3 u=normalize(q+1e-4);float y2=(3.*u.y*u.y-1.)*sin(t*8.3)+(u.x*u.x-u.z*u.z)*1.6*sin(t*6.7+1.)+2.*u.x*u.y*sin(t*9.7+2.);d-=(f*.55+y2*.62)*wob*smoothstep(1.9,1.,length(q));}
  return d;}
 vec3 nrm(vec3 p){vec2 e=vec2(1.,-1.)*.9/max(1.,zm*.8);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
 void main(){vec2 c=vec2(960.,540.);vec2 pw=foc+(px-c)/zm;vec3 ro=vec3(0.,0.,D),rd=normalize(vec3(pw-c,-D));mat2 Y=rot(ya),X=rot(xa);ro.yz=X*ro.yz;rd.yz=X*rd.yz;ro.xz=Y*ro.xz;rd.xz=Y*rd.xz;ro+=vec3(c,0.);
  vec4 res=vec4(0.);
  // 当たるものがある画素だけ進める
  bool go=false;float zn=1e5,zf=-1e5;for(int i=0;i<nS;i++){vec3 o2=sp[i].xyz-ro;float b=dot(o2,rd);float l=length(o2-rd*b);float R=sp[i].w+k*3.+14.+wob*2.;if(l<R){go=true;zn=min(zn,b-R);zf=max(zf,b+R);}}
  if(go){float s=zn,dm=1e4;vec3 pc=vec3(0);bool hit=false;for(int i=0;i<110;i++){vec3 p=ro+rd*s;float d=map(p);if(d<dm){dm=d;pc=p;}if(d<.06){hit=true;break;}s+=max(d*.82,.05);if(s>zf)break;}
   float a=hit?1.:1.-smoothstep(0.,1.25*max(1.,uV.z/uFs.x)/zm,dm);if(a>0.){vec3 N=nrm(pc);N.y=N.y;vec3 V=-rd;float nv=sat(dot(N,V));vec3 r=reflect(rd,N);
    vec3 rr=r,f0=vec3(.93,.95,.99);vec3 col;
    // 玉どうしの映り込み
    float q=6.;bool h2=false;vec3 p2;for(int i=0;i<26;i++){p2=pc+N*2.+r*q;float d=map(p2);if(d<.5){h2=true;break;}q+=max(d,1.5);if(q>420.)break;}
    vec3 flip=vec3(1,-1,1);
    if(h2){vec3 N2=nrm(p2);vec3 r2=reflect(r,N2);col=env(r2*flip)*vec3(.80,.82,.88)*.9;}else col=env(r*flip);
    float fr=pow(1.-nv,5.);col*=mix(f0,vec3(1.),fr);vec3 ir=.5+.5*cos(6.2832*(nv*1.35+vec3(0.,.33,.67))+N.x*2.+t*.6);col*=mix(vec3(1.),ir*1.5,.20*(1.-nv*.55));col+=vec3(.25,.55,1.1)*fr*.35;
    col=mix(col,col*col/(col+.75)*1.2,lum);
    // 金属が流れ落ちて、下の惑星が出る
    float al=a;vec3 ed=vec3(0);for(int i=0;i<6;i++){if(wip[i]<=0.)continue;vec2 z=(pw-hp[i].xy)/hp[i].z;if(dot(z,z)>1.6)continue;float sc=hp[i].z/213.;float zx=z.x*max(sc,.30);float w=textureLod(uN,vec3(zx*.42+float(i)*.3,t*.08,.4),2.6).r-.5,w2=textureLod(uN,vec3(zx*1.1+float(i)*.3,.7,t*.10),2.6).b-.5;float ln=z.y+(w*1.25+w2*.55)-mix(-1.75,1.75,wip[i]);float m=smoothstep(-.012,.012,ln);al*=m;ed+=vec3(.7,1.2,2.2)*exp(-abs(ln)*34.)*2.2*step(0.,ln)+vec3(1.4,.5,1.8)*exp(-abs(ln)*9.)*.45*step(0.,ln);}
    col+=ed;res.rgb=mix(res.rgb,col,al);res.a=mix(res.a,1.,al);res.rgb*=1.;}}
  o=res;}`);
 const pl=new Float32Array(24),ms=new Float32Array(12);KS.forEach((k,i)=>{pl.set([PC[k][0],PC[k][1],RR[k],0],i*4);ms.set(MASS[k].map(x=>x*RR[k]/R0[k]),i*2)});const hp=new Float32Array(24);KS.forEach((k,i)=>hp.set([PC[k][0],PC[k][1],RR[k],0],i*4));
 return{draw(t,Ft){
  const bk=E.io(seg(t,BK-.15,END)),k3=1-bk,fl=E.io(seg(t,XO-.1,XO+1.1));const F0=[mix(960,960+(PC.earth[0]-960)*.3226,fl),mix(610,640,fl)];
  const F=[mix(960,F0[0],k3),mix(540,F0[1],k3)],zm=mix(1,mix(1.02,1.16,seg(t,XO,BK+.4)),k3),th=1.06*k3,ya=mix(-.62,-.22,E.s(seg(t,XO,BK+.5)))*k3;
  const land=k=>LA+[.10,.16,.22,.06,.13,0][KS.indexOf(k)];let wA=0;const wl=E.back(seg(t,LA-.03,LA+.62))*(1-E.io(seg(t,BK+.05,END-.25)));
  const fade=(1-E.s(seg(t,BK+.35,END-.10))),cov=1-E.s(seg(t,BK+.35,END)),cu={uF:F,th,ya,zm,wl,pl,ms,rp:Math.max(t-LA,0)*k3};
  if(cov>0)full(BG,Ft,{t,th,uF:F,cov});else wipe(Ft);
  if(fade>0){to(Ft);blend('over');gl.bindVertexArray(va);setProgram(SH,{...cu,t,fade,orb:E.s(seg(t,XO-.1,LA+.3)),puls:Math.max(0,t-XO)*.55,lit:E.s(seg(t,LA-.1,LA+.3))*k3});gl.drawElements(gl.TRIANGLES,ib.length,gl.UNSIGNED_INT,0)}
  // 紙の上の位置を画面の位置へ
  const wz=s=>{let z=0;for(let i=0;i<6;i++){const dx=s[0]-pl[i*4],dy=s[1]-pl[i*4+1];z-=ms[i*2]/Math.sqrt(1+(dx*dx+dy*dy)/(ms[i*2+1]*ms[i*2+1]))}return z*wl};
  const pos={};for(const k of KS){const[x,y]=PC[k],tl=t-land(k),h=tl<0?900*(1-Math.pow(clamp(1+tl/.55),2.2)):0,bo=tl>0?26*Math.abs(Math.sin(tl*9))*Math.exp(-tl*6):0;let q=[x-F[0],y-F[1],wz([x,y])+RR[k]*1.03*Math.sin(Math.min(th/1.06,1)*Math.PI/2)+(h+bo)*k3];const c1=Math.cos(ya),s1=Math.sin(ya);q=[q[0]*c1+q[1]*s1,-q[0]*s1+q[1]*c1,q[2]];const c2=Math.cos(th),s2=Math.sin(th);q=[q[0]*zm,(q[1]*c2-q[2]*s2)*zm,(q[1]*s2+q[2]*c2)*zm];const w=1500/(1500-q[2]);pos[k]={x:960+q[0]*w,y:540+q[1]*w,s:zm*w,z:q[2]}}
  // 金属の玉
  const sp=new Float32Array(32),wip=new Float32Array(6);let n=0;KS.forEach((k,i)=>{if(k=='earth')return;const p=pos[k],tl=t-land(k),wb=1+(tl>0?.13*Math.sin(tl*22)*Math.exp(-tl*4.5):0),done=1-seg(t,WI+i*.05+.80,WI+i*.05+.82);const sg=mix(1.12,1,bk);sp.set([p.x,p.y,0,RR[k]*p.s*.997*sg*wb*done],4*n++);wip[i]=E.s(seg(t,WI+i*.05,WI+i*.05+.80))});
  if(t<WI+1.2)full(MT,Ft,{t,sp,nS:n,k:4,ya:0,xa:0,D:3600,envA:t*.25,wob:0,wR:1,wC:[0,0,0],wip,hp,zm:1,foc:[960,540],lum:0},'over');
  // 光の地球儀 → 本物の地球
  const e=pos.earth,rot=E.io(seg(t,LA+.15,BK+.75)),R=RR.earth*e.s,day=E.s(seg(t,SC+.30,SC+.72)),scan=t>SC?mix(e.x-R*1.25,e.x+R*1.3,E.s(seg(t,SC,SC+.66))):-1e4;
  net.globe(t,Ft,{ctr:[e.x,e.y],s:R,lon0:mix(156,9,rot),la0:mix(.60,.314,rot),al:1-E.s(seg(t,SC+.72,SC+1.0)),scan,arc:E.s(seg(t,AR-.1,AR))*(1-E.s(seg(t,SC+.25,SC+.70))),day,rk:1-E.s(seg(t,SC+.55,SC+1.0))});
  // 光の線が枠を描く
  // 角を曲がって閉じるころには、ゆっくりになる
  const fx=seg(t,SC-.20,SC+1.15),fu=1.18*(fx<.15?fx*fx/.3:fx<.6?fx-.075:.725-(1-fx)*(1-fx)/.8)/.725;
  // 一周したあとも先頭の光は進み、書き始めのぼかしを埋めながら線になじんで消える。そのあと、本物の枠に入れ替わる
  if(fx>0&&t<SC+1.70)full(FR,Ft,{u:fu,hg:1-E.s(seg(fu,1.03,1.175)),al:.85*(1-E.s(seg(t,SC+.95,SC+1.69))),bx:L.panel,r:L.panelR},'add');
  return{bk,cov}}}};

/** ヒーローの部品をいつ、どう動かすか（t は秒） */
export const TIMES={dur:11.56,warp:WT,warpLen:WL,reveal:BK-.1,wipe:WI,scan:SC,land:LD+.06,back:BK+.4,end:END,skipHide:XO+.2};
/** 映像の時間の進み方。1が等速。銀河に吸い込まれる場面だけゆっくり進めて、約1秒長く見せる */
export const pace=t=>1-.54*E.s(seg(t,RS-.30,RS-.04))*(1-E.s(seg(t,XO-.28,XO+.04)));
export const ORDER=KS;

export function createScene(L,ql){
 const S=view(),S2=view(),GR=view(),tx=title(L),ga=galaxy(ql),net=network(tx,L,ql),am=astro(tx,L),gs=glass(tx,ga.F,net.INK,am,L,ql,S),TN=tunnel(),sh=sheet(net,L);
 const[vx,vy,vw,vh]=VIEW,win=[vx-40,vy-40,vx+vw+40,vy+vh+40];
 // ガラス越しに見える範囲（ずれて見えるぶんの余白つき）
 const seen=t=>{if(t>=HIT)return[win[0]-320,win[1]-320,win[2]+320,win[3]+320];const{foc,zm}=gs.cam(t),m=230;return[Math.min(foc[0]-vw/2/zm,L.box[0])-m,Math.min(foc[1]-vh/2/zm,L.box[1])-m,Math.max(foc[0]+vw/2/zm,L.box[2])+m,Math.max(foc[1]+vh/2/zm,L.box[3])+m]};
 return{prepare:gs.prepare,
  /** t 秒の絵を描き、画面の揺れの大きさを返す。e はワープの場面に入ってからの秒 */
  frame(t,e=0){
   const held=e>0&&e<WL,wa=E.s(seg(e,0,.40))*(1-E.s(seg(e,WL-.42,WL)));
   const o1=seg(t,XO,XO+XD);let src=S,ap=0,sk=0,cov=1;
   if(t<XO+.25&&!held){ga.draw(t,seen(t));{const p=tx.penAt(seg(t,T0,T0+WD));am.draw(t,ga.F,[p[0],p[1],E.s(seg(t,T0,T0+.2))*(1-E.s(seg(t,T0+WD,T0+WD+.3)))])}if(t>=HIT&&t<SW){am.over(t,ga.F);mips(ga.F)}if(t<HIT+.6)net.ink(t);ap=gs.draw(t).ap;if(t>HIT+.10&&t<SW)am.over(t,S,E.s(seg(t,HIT+.10,HIT+.50)));sk=t>=HIT?Math.exp(-(t-HIT)*7)*16:seg(t,HIT-.5,HIT)*1.1}
   if(t>=XO-.01)cov=sh.draw(t,GR).cov;
   if(t>RS+.35&&o1<1){const Rw=o1>0?mix(2,1500,Math.pow(o1,2.4)):0,k=E.s(seg(o1,.30,.90));full(TN,S2,{uS:t<XO+.25?S:GR,uH:GR,t:t+e+.55*(e-Math.sin(e/WL*2*Math.PI)*WL/(2*Math.PI)),C:[GC[0]+wa*70*Math.sin(e*2.5),GC[1]+wa*38*Math.sin(e*3.4+.5)],Rw,k,rim:o1>0?1-seg(o1,.7,1):0,wa,ro:.9*E.io(seg(e,0,WL)),tun:E.s(seg(t,RS+.42,RS+.80))*(1-seg(o1,.55,.95)),dim:1-E.s(seg(t,RS+.42,RS+.90)),glw:E.s(seg(t,RS+.36,RS+.66))*(1-E.s(seg(t,XO-.10,XO+.22)))});src=S2}else if(o1>=1)src=GR;
   if(t>=SW&&t<XO+.06&&!held)am.over(t,src);
   const dv=seg(t,RS,RS+.9)*(1-seg(o1,.4,1)),h=t>=HIT?Math.exp(-(t-HIT)*5):0,late=seg(t,XO,XO+XD);
   finish(src,{t,fr:Math.round((t+e)*60),ex:1.10,bl:mix(.46,.52,late),ca:.004*(1-seg(t,SC-.1,SC+.5))+.014*h+.026*dv,anK:(t<HIT?.05+.55*ap*ap:.8*Math.exp(-(t-HIT)*3)+.20)*(1-late)+.16*late,anC:[.62,.80,1.25],anT:1.9,gr:mix(.012,.022,seg(t,2.4,3)),vg:.5*cov,sat2:1.06,flash:[.62,.60,1.0].map(x=>x*.10*Math.exp(-Math.pow((t-RS-.70)/.10,2)))});
   return sk;
  }};
}
