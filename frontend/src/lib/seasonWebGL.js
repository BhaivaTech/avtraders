// Small, dependency-free WebGL scene for the homepage story. Geometry is owned
// by this renderer and released on teardown.
export const clamp01 = value => Math.max(0, Math.min(1, value));
export const smoothPhase = (p, start, end) => {
  const t = clamp01((p - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const mixColor = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

const GROUND = -.98;
const SEED_Y = -1.3;
const STALKS = [
  { x:0, z:0, height:2.5, lean:[.006,0], yaw:.35, delay:0 },
  { x:-.13, z:.07, height:2.15, lean:[-.03,.012], yaw:1.2, delay:.09 },
  { x:.14, z:.05, height:2.2, lean:[.034,.01], yaw:-.8, delay:.07 },
  { x:-.07, z:-.12, height:1.9, lean:[-.05,-.02], yaw:2.2, delay:.12 },
  { x:.09, z:-.13, height:1.95, lean:[.056,-.02], yaw:-2, delay:.13 },
];

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const vertexSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec3 aBase;
uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform mat3 uNormal;
uniform float uGrow;
uniform float uTime;
uniform float uFlutter;
uniform vec2 uLean;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
void main(){
  float vary=1.0+.16*sin(aBase.x*9.0+aBase.z*5.0);
  vec4 world=uModel*vec4(aPosition*uGrow*vary+aBase,1.0);
  // Everything above the ground bends in the same travelling breeze.
  float h=max(world.y+.98,0.0);
  float ph=world.x*.9+world.z*.6;
  float gust=sin(uTime*1.25-ph)+.45*sin(uTime*2.6-ph*2.1);
  world.x+=(gust*.0065+uLean.x)*h*h;
  world.z+=uLean.y*h*h;
  world.y+=sin(uTime*2.7+aUv.x*3.0+ph*6.0)*.014*aUv.x*uFlutter;
  vWorld=world.xyz;vNormal=normalize(uNormal*aNormal);vUv=aUv;
  gl_Position=uViewProjection*world;
}`;

// uKind: 0 stem, 1 leaf, 2 pebble, 3 grain, 4 ground, 5 soil cutaway, 6 root, 7 field,
// 8 microbe, 9 soil behind the root close-up, 10 root in the close-up
const fragmentSource = `${PRECISION}
uniform vec3 uColor;
uniform vec3 uEye;
uniform vec3 uSun;
uniform vec3 uFog;
uniform float uKind;
uniform float uStress;
uniform float uOpacity;
uniform float uCut;
uniform float uReveal;
uniform sampler2D uSoil;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){p+=200.0;vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
bool is(float k){return abs(uKind-k)<.5;}
void main(){
  vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
  vec3 light=normalize(vec3(.62,.8,.3));
  vec3 view=normalize(uEye-vWorld);
  vec3 color=uColor;
  float alpha=uOpacity,gloss=.18,through=0.0;
  if(is(1.0)){
    float across=abs(vUv.y-.5)*2.0;
    float vein=exp(-across*16.0);
    float fine=pow(abs(sin(vUv.y*62.0)),10.0)*.1;
    color*=.8+noise(vUv*vec2(60.0,24.0))*.22+fine+vUv.x*.16;
    color=mix(color,color*1.5+vec3(.04,.05,.01),vein*.6);
    float blot=noise(vUv*vec2(17.0,5.0)+3.0);
    float halo=smoothstep(.56,.72,blot),spot=smoothstep(.7,.77,blot);
    color=mix(color,vec3(.5,.42,.07),halo*uStress*.85);
    color=mix(color,vec3(.2,.085,.025),spot*uStress*.95);
    color=mix(color,vec3(.36,.24,.07),smoothstep(.72,1.0,vUv.x+across*.12)*uStress*.8);
    gloss=.3;through=.75;
  }
  if(is(2.0)){color*=.7+noise(vWorld.xz*70.0)*.6;gloss=.03;}
  if(is(3.0)){
    color*=.82+noise(vUv*vec2(16.0,40.0))*.3;
    color*=1.0-.4*exp(-abs(vUv.x-.25)*38.0);
    gloss=.35;through=.15;
  }
  if(is(4.0)){
    vec4 soil=texture2D(uSoil,vWorld.xz*vec2(.9,1.15)),fine=texture2D(uSoil,vWorld.zx*2.3+.4);
    float a=soil.r*.65+fine.r*.35;
    vec2 slope=(.5-soil.gb)*2.4+(.5-fine.bg)*1.4;
    n=normalize(n+vec3(slope.x,0.0,slope.y));
    color*=.38+a*1.25;
    alpha*=1.0-smoothstep(.45,1.0,vUv.y+(a-.5)*.35);
    alpha*=1.0-uCut*smoothstep(-.02,.05,vWorld.z);
    gloss=.02;
  }
  if(is(5.0)){
    vec4 soil=texture2D(uSoil,vWorld.xy*vec2(.62,.76)),fine=texture2D(uSoil,vWorld.yx*1.9+.37);
    float a=soil.r,b=fine.r;
    float depth=clamp((-.98-vWorld.y)/1.35,0.0,1.0);
    n=normalize(vec3((.5-soil.gb)*3.0+(.5-fine.bg)*1.8,1.0));
    color=mix(vec3(.15,.088,.045),vec3(.075,.043,.026),depth)*(.5+a*.85+b*.15);
    float stone=smoothstep(.755,.785,texture2D(uSoil,vWorld.xy*vec2(.8,1.05)+.21).a);
    color=mix(color,vec3(.21,.175,.13)*(.7+b*.6),stone*.65);
    color+=vec3(.13,.075,.03)*exp(-dot(vWorld.xy-vec2(0,-1.35),vWorld.xy-vec2(0,-1.35))*3.2);
    float lip=-.985+(texture2D(uSoil,vec2(vWorld.x*.7,.3)).r-.5)*.09;
    alpha*=smoothstep(lip+.012,lip-.012,vWorld.y);
    alpha*=1.0-smoothstep(1.0,2.3,abs(vWorld.x)+(a-.5)*.7);
    alpha*=1.0-smoothstep(.72,1.0,depth);
    gloss=.0;
  }
  if(is(6.0)){
    if(vUv.y>uReveal)discard;
    color=mix(color*1.05,color*1.9,smoothstep(uReveal-.16,uReveal,vUv.y));
    gloss=.1;through=.2;
  }
  if(is(7.0)){color*=.62+vUv.x*.6;through=.6;gloss=.05;}
  if(is(8.0)){
    float edge=1.0-max(dot(n,view),0.0);
    color*=.75+edge*edge*1.5;
    color+=uColor*.35*smoothstep(.5,.1,length(vUv-vec2(.5,.5)));
    alpha*=.8+edge*.2;gloss=.55;through=.5;
  }
  if(is(9.0)){
    vec4 crumb=texture2D(uSoil,vWorld.xy*.13+.12),grit=texture2D(uSoil,vWorld.yx*.34);
    n=normalize(vec3((.5-crumb.gb)*3.2+(.5-grit.bg)*1.2,1.0));
    float gap=smoothstep(.56,.36,crumb.r);
    color*=(.55+crumb.r*.8+grit.r*.3)*(1.0-gap*.6);
    gloss=.03;
  }
  if(is(10.0)){
    color*=.82+.22*sin(vUv.y*70.0+sin(vUv.x*25.0)*1.2)*.4+texture2D(uSoil,vec2(vUv.x,vUv.y*2.0)).r*.3;
    gloss=.16;through=.35;
  }
  float diffuse=max(dot(n,light),0.0);
  float wrap=dot(n,light)*.5+.5;
  float spec=pow(max(dot(n,normalize(light+view)),0.0),30.0)*gloss;
  float rim=pow(1.0-max(dot(n,view),0.0),3.0);
  vec3 lit=color*(vec3(.24,.29,.24)+diffuse*uSun+wrap*.24);
  lit+=color*max(dot(-n,light),0.0)*through*uSun;
  lit+=uSun*spec;
  if(uKind<3.5||uKind>5.5)lit+=uSun*rim*.055;
  vec3 result=pow(max(lit,vec3(0.0)),vec3(.78));
  if(is(7.0))result=mix(result,uFog,smoothstep(5.5,14.0,distance(uEye,vWorld))*.82);
  gl_FragColor=vec4(result,alpha);
}`;

// Airborne detail: slow sunlit dust (points) and light rain (lines).
const airVertexSource = `
attribute vec4 aSeed;
attribute float aEnd;
uniform mat4 uViewProjection;
uniform float uTime;
uniform float uRain;
uniform float uSize;
varying float vGlow;
void main(){
  vec3 p;
  if(uRain>.5){
    p=vec3((aSeed.x-.5)*7.0,2.4-fract(aSeed.y+uTime*(.75+aSeed.w*.3))*3.5,(aSeed.z-.6)*4.0);
    p.y+=aEnd*(.2+aSeed.w*.2);p.x+=aEnd*.018;
    vGlow=(.25+aSeed.w*.5)*(.35+aEnd*.65);
  }else{
    p=vec3((fract(aSeed.x+uTime*.006*(.5+aSeed.w))-.5)*6.5+sin(uTime*.35+aSeed.y*20.0)*.12,
      -1.0+fract(aSeed.y+uTime*.011*(.4+aSeed.w))*3.4,(aSeed.z-.6)*4.0);
    float life=fract(aSeed.y+uTime*.011*(.4+aSeed.w));
    vGlow=(.4+.6*sin(uTime*(.6+aSeed.w)+aSeed.x*30.0))*smoothstep(0.0,.15,life)*smoothstep(1.0,.8,life);
  }
  gl_Position=uViewProjection*vec4(p,1.0);
  gl_PointSize=uSize*(.5+aSeed.w*1.4)/max(gl_Position.w,.6);
}`;
const airFragmentSource = `${PRECISION}
uniform vec4 uTint;
uniform float uRain;
varying float vGlow;
void main(){
  float a=1.0;
  if(uRain<.5){float d=length(gl_PointCoord-.5)*2.0;a=pow(max(0.0,1.0-d),1.7);}
  gl_FragColor=vec4(uTint.rgb,uTint.a*a*max(vGlow,0.0));
}`;

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c=0;c<4;c++) for (let r=0;r<4;r++) {
    out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
  }
  return out;
}
const normalize = v => { const l=Math.hypot(...v)||1;return v.map(x=>x/l); };
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((sum,x,i)=>sum+x*b[i],0);
// Scales and shifts the finished picture on screen.
const placed = (sx,sy,tx,ty,m) => multiply(new Float32Array([sx,0,0,0,0,sy,0,0,0,0,1,0,tx,ty,0,1]),m);
function camera(eye, target, aspect) {
  const z=normalize(eye.map((v,i)=>v-target[i])),x=normalize(cross([0,1,0],z)),y=cross(z,x);
  const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  const f=1/Math.tan(36*Math.PI/360),near=.1,far=50;
  const projection=new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
  return multiply(projection,view);
}
function matrices(position, scale, yaw=0, roll=0) {
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cz=Math.cos(roll),sz=Math.sin(roll);
  const rotation=[cy*cz,sz,-sy*cz,-cy*sz,cz,sy*sz,sy,0,cy];
  const m=new Float32Array(16),n=new Float32Array(9);
  for(let c=0;c<3;c++)for(let r=0;r<3;r++){
    m[c*4+r]=rotation[c*3+r]*scale[c];
    n[c*3+r]=rotation[c*3+r]/Math.max(.0001,scale[c]);
  }
  m[12]=position[0];m[13]=position[1];m[14]=position[2];m[15]=1;
  return [m,n];
}
const apply = (m,p) => [0,1,2,3].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);

function surface(rows, columns, point) {
  const positions=[],normals=[],uvs=[],indices=[];
  for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
    const u=c/columns,v=r/rows;
    // Sample just inside the edges: tips and poles have no normal of their own.
    const a=Math.max(.012,Math.min(.985,u)),b=Math.max(.012,Math.min(.985,v)),o=point(a,b),dx=point(a+.001,b),dy=point(a,b+.001);
    positions.push(point(u,v));normals.push(normalize(cross(dx.map((x,i)=>x-o[i]),dy.map((x,i)=>x-o[i]))));uvs.push([u,v]);
    if(r<rows&&c<columns){const i=r*(columns+1)+c;indices.push(i,i+1,i+columns+1,i+1,i+columns+2,i+columns+1);}
  }
  return {positions,normals,uvs,indices};
}
// Combines transformed copies into one mesh, so each is a single draw call.
function merge(parts) {
  const out={positions:[],normals:[],uvs:[],bases:[],indices:[]};
  for(const {mesh,position=[0,0,0],scale=[1,1,1],yaw=0,roll=0,base=[0,0,0],uv} of parts){
    const [m,n]=matrices(position,scale,yaw,roll),start=out.positions.length;
    mesh.positions.forEach((p,i)=>{
      out.positions.push(apply(m,p).slice(0,3));
      const q=mesh.normals[i];
      out.normals.push(normalize([0,1,2].map(r=>n[r]*q[0]+n[3+r]*q[1]+n[6+r]*q[2])));
      out.uvs.push(uv?uv(mesh.uvs[i]):mesh.uvs[i]);out.bases.push(base);
    });
    mesh.indices.forEach(i=>out.indices.push(start+i));
  }
  return out;
}
const sphere = (rows=18,columns=28) => surface(rows,columns,(u,v)=>{
  const a=u*Math.PI*2,b=v*Math.PI;
  return [Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];
});
const cylinder = (rows=12,columns=14) => surface(rows,columns,(u,v)=>[Math.cos(u*Math.PI*2)*(1-v*.35),v,Math.sin(u*Math.PI*2)*(1-v*.35)]);
const bladePoint = (u,v) => {
  const width=(.4+.6*Math.sin(Math.min(1,u*2.2)*Math.PI/2))*Math.pow(Math.max(0,1-u),.62)*.092,side=(v-.5)*2,turn=.35+u*.75;
  return [u*1.12-.12*u*u,Math.sin(u*2.55)*.46-u*u*.4+Math.abs(side)*width*.3+side*width*Math.sin(turn),side*width*Math.cos(turn)+Math.sin(u*3)*.03];
};
const blade = (rows=8,columns=30) => surface(rows,columns,bladePoint);
const groundSurface = () => surface(18,64,(u,v)=>{
  const a=u*Math.PI*2,r=v*1.75;
  const detail=(Math.sin(a*13+r*39)*.008+Math.cos(a*7-r*21)*.011)*v;
  return [Math.cos(a)*r,(1-v)*(1-v)*.05+detail,Math.sin(a)*r*.72];
});
const cutaway = () => surface(1,1,(u,v)=>[(u-.5)*5,-.9-(1-v)*1.5,0]);

// A square of soil detail that repeats without seams: height, slope x, slope y, stones.
function soilPixels(size) {
  const rnd=random(23),order=Array.from({length:256},(_,i)=>i);
  for(let i=255;i>0;i--){const j=Math.floor(rnd()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  const angles=order.map(v=>v/256*Math.PI*2),gx=angles.map(Math.cos),gy=angles.map(Math.sin);
  const layer=period=>{
    const out=new Float32Array(size*size),corner=(ix,iy,dx,dy)=>{const k=order[(order[ix%period]+iy%period)&255];return gx[k]*dx+gy[k]*dy;};
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const px=x/size*period,py=y/size*period,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
      const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
      out[y*size+x]=mix(mix(corner(ix,iy,fx,fy),corner(ix+1,iy,fx-1,fy),u),mix(corner(ix,iy+1,fx,fy-1),corner(ix+1,iy+1,fx-1,fy-1),u),v);
    }
    return out;
  };
  const level=values=>{const spread=Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length);return values.map(v=>.5+v/spread*.14);};
  const octaves=[[5,.5],[11,.3],[23,.19],[47,.11],[90,.06]].map(([period,amount])=>[layer(period),amount]);
  const height=level(octaves[0][0].map((_,i)=>octaves.reduce((sum,[values,amount])=>sum+values[i]*amount,0))),stones=level(layer(9));
  const pixels=new Uint8Array(size*size*4),byte=v=>Math.round(clamp01(v)*255);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const at=(dx,dy)=>height[((y+dy+size)%size)*size+(x+dx+size)%size];
    pixels.set([byte(at(0,0)),byte(.5+(at(1,0)-at(-1,0))*2),byte(.5+(at(0,1)-at(0,-1))*2),byte(stones[y*size+x])],(y*size+x)*4);
  }
  return pixels;
}

function tube(path, radius, rows=16, columns=6) {
  return surface(rows,columns,(u,v)=>{
    const a=u*Math.PI*2,p=path(v),r=radius*(1-v*.86);
    return [p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r*.4,p[2]+Math.sin(a)*r];
  });
}
function rootSystem() {
  const parts=[];
  for(let i=0;i<9;i++){
    const side=(i-4)/4,length=.86-Math.abs(side)*.24,bend=Math.sin(i*2.7);
    const path=v=>[side*(.85*Math.pow(v,.85))+Math.sin(v*6+i)*.03*v,-length*Math.pow(v,1.12)*(1-Math.abs(side)*.22),bend*.1*v];
    parts.push({mesh:tube(path,.0135)});
    for(let j=1;j<5;j++){
      const at=.18+j*.155,origin=path(at),dir=(j+i)%2?1:-1,reach=.2*(1.1-at);
      parts.push({mesh:tube(v=>[origin[0]+dir*reach*v,origin[1]-reach*.75*v*v-Math.sin(v*5)*.008,origin[2]+.01],.0062),uv:([u,v])=>[u,at+(1-at)*v]});
    }
  }
  return merge(parts);
}
// The root close-up is its own small scene, two units across, kept far below
// ground so the breeze in the vertex shader never reaches it.
const CLOSE_Y=-12;
const closeRoot = v => [mix(-1.35,1.35,v),mix(1,-1.05,v)+Math.sin(v*4.4+.4)*.13,0];
function closeRootMesh() {
  const parts=[{mesh:surface(40,20,(u,v)=>{
    const a=-u*Math.PI*2,p=closeRoot(v),r=.27-v*.06+Math.sin(v*31)*.006;
    return [p[0]+Math.cos(a)*r*.61,p[1]+Math.cos(a)*r*.79,Math.sin(a)*r];
  })}];
  for(let i=0;i<30;i++){
    const o=closeRoot(.08+i*.029),side=i%2?1:-1,length=.2+.13*Math.abs(Math.sin(i*2.3)),bend=Math.sin(i*1.7)*.09;
    parts.push({mesh:tube(v=>[o[0]+side*(.13+length*v*.8)+bend*v*v,o[1]+side*(.17+length*v*.7)-bend*v*v,.06*Math.sin(i)],.017,8,6)});
  }
  return merge(parts);
}
// Helpful fungus: fine threads that wrap the root and reach out into the soil.
function threadMesh() {
  const parts=[];
  for(let i=0;i<5;i++){
    const o=closeRoot(.18+i*.16),side=i%2?1:-1;
    const path=v=>[o[0]+side*(.1+v*.62)+Math.sin(v*7+i)*.05,o[1]+side*(.12+v*.4)+Math.cos(v*6+i*2)*.06,.2-v*.1];
    parts.push({mesh:tube(path,.02,20,6)});
    const fork=path(.5);
    parts.push({mesh:tube(v=>[fork[0]+side*v*.12+Math.sin(v*5)*.03,fork[1]+side*v*.36,fork[2]],.013,10,6)});
  }
  return merge(parts);
}
const capsule = () => surface(14,16,(u,v)=>{
  const a=u*Math.PI*2,b=v*Math.PI,r=Math.pow(Math.sin(b),.55)*.36;
  return [r*Math.cos(a),Math.cos(b),r*Math.sin(a)];
});
const rod = () => merge([{mesh:capsule()},{mesh:tube(v=>[Math.sin(v*9)*.16*v,-.95-v*1.25,0],.05,18,5)}]);
const colony = () => {const ball=sphere(9,12);return merge([[0,0,.1],[.75,.35,0],[-.65,.5,0],[.2,-.8,0],[-.7,-.45,.1]].map((position,i)=>({mesh:ball,position,scale:Array(3).fill(.56-i*.03)})));};
// Curved, pointed spores, the shape of the wilt fungus Fusarium.
const sickle = () => surface(20,12,(u,v)=>{
  const a=u*Math.PI*2,bend=(v-.5)*2.1,r=Math.pow(Math.sin(v*Math.PI),.8)*.2;
  return [Math.cos(bend)*(1+r*Math.cos(a))-.85,Math.sin(bend)*(1+r*Math.cos(a)),r*Math.sin(a)];
});
const spiky = () => {
  const spike=cylinder(2,6),parts=[{mesh:sphere(12,16),scale:[.62,.62,.62]}];
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2;parts.push({mesh:spike,position:[Math.cos(a)*.55,Math.sin(a)*.55,.05],scale:[.085,.42,.085],roll:a-Math.PI/2});}
  return merge(parts);
};
// along: place on the root, side: which edge, out: distance from the root surface
const GOOD=[[.17,1,.05],[.27,-1,.04],[.33,1,.07],[.4,-1,.09],[.47,1,.03],[.53,-1,.03],[.6,1,.08],[.66,-1,.07],[.74,1,.04],[.8,-1,.05],[.44,1,.26],[.6,-1,.25]];
const BAD=[[.3,1,.44],[.48,1,.6],[.66,1,.42],[.36,-1,.45],[.55,-1,.58],[.73,-1,.4]];
function ear() {
  const grain=sphere(7,9),awn=cylinder(3,4),parts=[{mesh:awn,scale:[.009,.5,.009]}];
  for(let i=0;i<30;i++){
    const row=Math.floor(i/3),a=i*2.0944+row*.7,t=row/9,r=.032*(1-t*.35),y=.05+t*.42;
    parts.push({mesh:grain,position:[Math.cos(a)*r,y,Math.sin(a)*r],scale:[.022,.044,.02],yaw:-a,roll:-.32});
    if(i%2===0)parts.push({mesh:awn,position:[Math.cos(a)*r*1.2,y+.03,Math.sin(a)*r*1.2],scale:[.0016,.2,.0016],yaw:-a,roll:-.2});
  }
  return merge(parts);
}
// Deterministic pseudo-random numbers, so the field never shimmers between loads.
const random = seed => { let s=seed;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}; };
function field() {
  const rnd=random(41),leaf=blade(2,7),stem=cylinder(3,4),head=sphere(4,6),plants=[],heads=[];
  for(let row=0;row<9;row++){
    const z=-2-row*1.05,spread=3.4+row*.95,count=13+row;
    for(let i=0;i<count;i++){
      const x=((i+.5)/count-.5)*2*spread+(rnd()-.5)*.25,base=[x,GROUND-.02,z+(rnd()-.5)*.25],size=.8+rnd()*.3;
      if(row===0&&Math.abs(x)<.75)continue;
      plants.push({mesh:stem,scale:[.016,1.25*size,.016],base});
      for(let l=0;l<5;l++)plants.push({mesh:leaf,position:[0,size*(.16+l*.2),0],scale:[size*.62,size*.75,size*.95],yaw:l*2.5+rnd()*2,roll:.25,base});
      heads.push({mesh:head,position:[0,1.38*size,0],scale:[.028,.17*size,.028],base});
    }
  }
  return {plants:merge(plants),heads:merge(heads)};
}

export function createSeasonRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:false});
  if(!gl)throw new Error('WebGL unavailable');
  const shaders=[],buffers=[],programs=[];
  let quality=1,soilTexture=null;
  function dispose(){gl.deleteTexture(soilTexture);buffers.forEach(b=>gl.deleteBuffer(b));shaders.forEach(s=>gl.deleteShader(s));programs.forEach(p=>gl.deleteProgram(p));}
  try {
    const compile=(type,source)=>{
      const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const link=(vertex,fragment,attributeNames,uniformNames)=>{
      const program=gl.createProgram();programs.push(program);
      gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
      attributeNames.forEach((name,i)=>gl.bindAttribLocation(program,i,name));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
      return {program,at:Object.fromEntries(uniformNames.map(name=>[name,gl.getUniformLocation(program,name)]))};
    };
    const main=link(vertexSource,fragmentSource,['aPosition','aNormal','aUv','aBase'],['uViewProjection','uModel','uNormal','uGrow','uTime','uFlutter','uLean','uColor','uEye','uSun','uFog','uKind','uStress','uOpacity','uCut','uReveal','uSoil']);
    const air=link(airVertexSource,airFragmentSource,['aSeed','aEnd'],['uViewProjection','uTime','uRain','uSize','uTint']);
    const buffer=(target,data)=>{const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;};
    const upload=mesh=>{
      const data=new Float32Array(mesh.positions.length*11);
      mesh.positions.forEach((p,i)=>data.set([...p,...mesh.normals[i],...mesh.uvs[i],...(mesh.bases?.[i]||[0,0,0])],i*11));
      return {vertex:buffer(gl.ARRAY_BUFFER,data),index:buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.indices)),count:mesh.indices.length};
    };
    const crops=field();
    const meshes={sphere:upload(sphere()),stem:upload(cylinder()),leaf:upload(blade()),ground:upload(groundSurface()),cutaway:upload(cutaway()),roots:upload(rootSystem()),ear:upload(ear()),field:upload(crops.plants),heads:upload(crops.heads),
      quad:upload(surface(1,1,(u,v)=>[(u-.5)*2,(.5-v)*2,0])),closeRoot:upload(closeRootMesh()),threads:upload(threadMesh()),rod:upload(rod()),colony:upload(colony()),sickle:upload(sickle()),spiky:upload(spiky())};
    soilTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,soilTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,soilPixels(256));gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const rnd=random(97),AIR=150,seeds=[];
    for(let i=0;i<AIR;i++){const s=[rnd(),rnd(),rnd(),rnd()];seeds.push(...s,0,...s,1);}
    const airBuffer=buffer(gl.ARRAY_BUFFER,new Float32Array(seeds));
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);

    const draw=(mesh,{position=[0,0,0],scale=[1,1,1],color=[1,1,1],kind=0,yaw=0,roll=0,opacity=1,lean=[0,0],grow=1,stress=0,flutter=0,reveal=1})=>{
      if(grow<.002||opacity<.004||scale.some(s=>s<.0001))return;
      const u=main.at,[model,normal]=matrices(position,scale,yaw,roll);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vertex);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
      [[3,0],[3,12],[2,24],[3,32]].forEach(([size,offset],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,44,offset);});
      gl.uniformMatrix4fv(u.uModel,false,model);gl.uniformMatrix3fv(u.uNormal,false,normal);
      gl.uniform3fv(u.uColor,color);gl.uniform1f(u.uKind,kind);gl.uniform1f(u.uOpacity,opacity);gl.uniform2fv(u.uLean,lean);
      gl.uniform1f(u.uGrow,grow);gl.uniform1f(u.uStress,stress);gl.uniform1f(u.uFlutter,flutter);gl.uniform1f(u.uReveal,reveal);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    };
    const leafPose=(stalk,i,p)=>{
      const grown=smoothPhase(p,.14+stalk.delay,.68+stalk.delay*.5)*stalk.height,size=smoothPhase(p,.15+i*.055+stalk.delay,.31+i*.055+stalk.delay);
      const s=size*(1-i*.07)*(stalk.height/2.5)*.98;
      return {position:[stalk.x,GROUND+grown*(.1+i*.128),stalk.z],scale:[s,s,s],yaw:stalk.yaw+i*Math.PI+Math.sin(i*4.1+stalk.x*9)*.5,roll:.3-i*.02};
    };

    function scene(viewProjection,s) {
      const {p,time,eye,cut,harvest,stress,sun,fog,size}=s,u=main.at;
      gl.useProgram(main.program);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(u.uViewProjection,false,viewProjection);
      gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uSun,sun);gl.uniform3fv(u.uFog,fog);gl.uniform1f(u.uTime,time);gl.uniform1f(u.uCut,cut);
      const fieldGrow=smoothPhase(p,.36,.8);
      draw(meshes.field,{grow:fieldGrow,color:mixColor([.115,.2,.045],[.4,.28,.07],harvest),kind:7});
      draw(meshes.heads,{grow:fieldGrow,scale:[1,1,1],opacity:smoothPhase(p,.74,.86),color:mixColor([.24,.27,.07],[.62,.4,.09],harvest),kind:7});
      gl.depthMask(false);
      draw(meshes.ground,{position:[0,GROUND-.03,0],color:[.155,.095,.052],kind:4});
      draw(meshes.cutaway,{opacity:cut,kind:5});
      gl.depthMask(true);
      for(let i=0;i<16;i++){
        const a=i*2.3999,r=.34+(i%5)*.2,z=Math.sin(a)*r*.65;
        draw(meshes.sphere,{position:[Math.cos(a)*r,GROUND,z],scale:[.014+(i%3)*.009,.01,.018],color:[.13,.09,.058],kind:2,yaw:a,opacity:z>0?1-cut:1});
      }
      // The seed waits above the field, falls, then opens underground.
      const drop=Math.pow(clamp01((p-.02)/.11),2),planted=drop>=1;
      const swell=1+smoothPhase(p,.13,.2)*.12;
      draw(meshes.sphere,{position:[0,mix(.06+Math.sin(time*1.1)*.035,SEED_Y,drop),.09],scale:[.078*swell,.132*swell,.07*swell],color:[.5,.3,.09],kind:3,yaw:planted?.5:.5+time*.35*(1-drop),roll:-.4-drop*.7,opacity:planted?cut:1});
      draw(meshes.roots,{position:[0,SEED_Y-.04,.1],color:[.62,.5,.29],kind:6,reveal:smoothPhase(p,.1,.29)*1.02,opacity:cut*smoothPhase(p,.115,.14)});
      const shoot=smoothPhase(p,.13,.19);
      draw(meshes.stem,{position:[0,SEED_Y+.06,.07],scale:[.017,.3*shoot,.017],color:[.42,.46,.2],opacity:cut});
      const stemColor=mixColor([.15,.27,.06],[.42,.31,.1],harvest),leafColor=mixColor([.1,.24,.035],[.37,.29,.065],harvest);
      STALKS.forEach((stalk,index)=>{
        const height=stalk.height*smoothPhase(p,.14+stalk.delay,.68+stalk.delay*.5),{lean}=stalk,position=[stalk.x,GROUND-.02,stalk.z];
        draw(meshes.stem,{position,scale:[.006+.0055*height,height,.006+.0055*height],color:stemColor,lean});
        for(let i=0;i<7;i++)draw(meshes.leaf,{...leafPose(stalk,i,p),color:mixColor(leafColor,[.17,.33,.05],i/14*(1-harvest)),kind:1,lean,flutter:1,stress:stress*(index===0?1:i%2?.7:.25)});
        const eared=smoothPhase(p,.7+stalk.delay*.5,.9+stalk.delay*.5);
        draw(meshes.ear,{position:[stalk.x,GROUND-.04+height,stalk.z],scale:[1.15*eared,1.15*eared,1.15*eared],color:mixColor([.27,.34,.08],[.66,.42,.1],harvest),kind:3,lean,roll:lean[0]*-3});
      });

      // Airborne layer
      gl.useProgram(air.program);gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      gl.uniformMatrix4fv(air.at.uViewProjection,false,viewProjection);gl.uniform1f(air.at.uTime,time);gl.uniform1f(air.at.uSize,size);
      gl.bindBuffer(gl.ARRAY_BUFFER,airBuffer);gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);
      const rain=smoothPhase(p,.6,.68)*(1-smoothPhase(p,.8,.87));
      gl.vertexAttribPointer(0,4,gl.FLOAT,false,40,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,40,16);
      gl.uniform1f(air.at.uRain,0);gl.uniform4f(air.at.uTint,1,.84,.5,(.42+harvest*.4)*(1-cut*.6)*(1-rain*.8));
      gl.drawArrays(gl.POINTS,0,AIR);
      if(rain>.01){
        gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16);
        gl.uniform1f(air.at.uRain,1);gl.uniform4f(air.at.uTint,.72,.86,.9,1.5*rain);
        gl.drawArrays(gl.LINES,0,AIR*2);
      }
      gl.depthMask(true);
    }

    // Root surface with helpful microbes settled on it and harmful ones kept outside.
    function rootCloseUp({p,time}) {
      const u=main.at,guard=smoothPhase(p,.2,.32);
      gl.useProgram(main.program);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(u.uViewProjection,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,-.2,0,0,-CLOSE_Y,0,1]));
      gl.uniform3fv(u.uEye,[0,CLOSE_Y,6]);gl.uniform3fv(u.uSun,[1.15,1,.78]);gl.uniform1f(u.uTime,time);
      const place=(x,y,z)=>[x,CLOSE_Y+y,z];
      draw(meshes.quad,{position:place(0,0,-3),scale:[1.1,1.1,1],color:[.2,.125,.07],kind:9});
      draw(meshes.closeRoot,{position:place(0,0,0),color:[.66,.54,.33],kind:10});
      draw(meshes.threads,{position:place(0,0,0),color:[.62,.68,.42],kind:8,opacity:.85});
      const microbe=([along,side,out],i,mesh,size,color,wander,spin)=>{
        const o=closeRoot(along),d=.25+out,sway=Math.sin(time*.8+i*2.1)*wander,drift=Math.cos(time*.6+i*1.3)*wander;
        draw(mesh,{position:place(o[0]+side*d*.61+sway,o[1]+side*d*.79+drift,.5+i*.03),scale:[size,size,size],color,kind:8,roll:i*1.9+spin});
      };
      GOOD.forEach((spot,i)=>{
        const born=smoothPhase(guard,i/GOOD.length*.55-.2,i/GOOD.length*.55+.25);
        microbe(spot,i,i%3===2?meshes.colony:meshes.rod,(i%3===2?.1:.115)*born,i%3===2?[.24,.62,.27]:[.42,.74,.12],.014,Math.sin(time*.9+i)*.2);
      });
      BAD.forEach(([along,side,out],i)=>{
        // They keep nosing in towards the root and are turned back.
        const reach=(.5+.5*Math.sin(time*.7+i*1.9))*.12;
        microbe([along,side,out-.12+guard*.13-reach*(1-guard*.4)],i+20,i%2?meshes.spiky:meshes.sickle,i%2?.12:.235,i%2?[.7,.13,.2]:[.82,.2,.08],.02,time*(i%2?.25:-.18));
      });
    }

    // time is in seconds. lenses are optional 2D canvases that show live close-ups.
    // Returns where each belongs on the main canvas, as 0-1 fractions.
    function render(progress, pointer={x:0,y:0}, time=0, {leaf:leafLens=null,root:rootLens=null}={}) {
      const p=clamp01(progress),growth=smoothPhase(p,.3,.72),harvest=smoothPhase(p,.78,.98);
      const cut=smoothPhase(p,.05,.13)*(1-smoothPhase(p,.34,.43)),stress=smoothPhase(p,.38,.47)*(1-smoothPhase(p,.6,.72));
      const cssWidth=canvas.clientWidth,cssHeight=canvas.clientHeight,narrow=cssWidth<=700;
      const dpr=Math.min(window.devicePixelRatio||1,1.5)*quality;
      const width=Math.max(1,Math.round(cssWidth*dpr)),height=Math.max(1,Math.round(cssHeight*dpr));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      const zoom=3.6+growth*3.1-smoothPhase(p,.84,1)*.15;
      const orbit=pointer.x*.09+mix(-.12,.16,p);
      const eye=[Math.sin(orbit)*zoom,.32+pointer.y*.12-cut*.2,Math.cos(orbit)*zoom];
      const view=camera(eye,[0,-.42+growth*.72-cut*.72,0],width/height);
      const scale=narrow?(cssHeight<640?.58:.64):1;
      const viewProjection=placed(scale,scale,narrow?.26:.35,narrow?scale-1:0,view);
      const common={p,time,eye,cut,harvest,stress,
        sun:mixColor(mixColor([1.1,.92,.66],[1.12,1.08,.86],smoothPhase(p,.2,.5)),[1.5,1.02,.5],harvest),
        fog:mixColor([.33,.35,.24],[.62,.45,.22],harvest)};
      gl.clearColor(0,0,0,0);

      const stalk=STALKS[0],pose=leafPose(stalk,narrow?2:3,p);
      const tip=apply(matrices(pose.position,pose.scale,pose.yaw,pose.roll)[0],[...bladePoint(.5,.5)]);
      const h=Math.max(0,tip[1]+.98);tip[0]+=stalk.lean[0]*h*h;
      const clip=apply(viewProjection,tip),ndc=[clip[0]/clip[3],clip[1]/clip[3]];
      // Draws a close-up in a corner of the main canvas, then copies it into the lens.
      const magnify=(lens,resolution,paint)=>{
        const side=Math.min(width,height,Math.round(lens.clientWidth*resolution));
        if(side<2)return;
        if(lens.width!==side){lens.width=side;lens.height=side;}
        gl.viewport(0,0,side,side);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        paint(side);
        const context=lens.getContext('2d');
        context.clearRect(0,0,side,side);context.drawImage(canvas,0,height-side,side,side,0,0,side,side);
      };
      if(leafLens&&stress>.02)magnify(leafLens,dpr*1.3,side=>{
        const power=3.3*side/(leafLens.clientWidth*dpr),kx=power*width/side,ky=power*height/side;
        scene(placed(kx,ky,-ndc[0]*kx,-ndc[1]*ky,viewProjection),{...common,size:0});
      });
      const rootOpen=p>.195&&p<.345;
      if(rootLens&&p>.18&&p<.38)magnify(rootLens,Math.max(1.25,dpr*1.3),()=>rootCloseUp(common));
      const spot=apply(viewProjection,[.41,SEED_Y-.36,.1]);
      gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      scene(viewProjection,{...common,size:height*.034*scale});
      return {leaf:{x:ndc[0]*.5+.5,y:.5-ndc[1]*.5},root:{x:spot[0]/spot[3]*.5+.5,y:.5-spot[1]/spot[3]*.5},rootOpen};
    }
    return {render,dispose,setQuality:value=>{quality=value;}};
  } catch(error){dispose();throw error;}
}
