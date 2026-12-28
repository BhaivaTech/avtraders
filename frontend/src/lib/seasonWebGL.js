// Small, dependency-free WebGL scene. Geometry is owned by this renderer and
// released on teardown; it does not alter the app's data or routing.
export const clamp01 = value => Math.max(0, Math.min(1, value));
export const smoothPhase = (p, start, end) => {
  const t = clamp01((p - start) / (end - start));
  return t * t * (3 - 2 * t);
};

const vertexSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUv;
uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform mat3 uNormal;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
void main(){
  vec4 world=uModel*vec4(aPosition,1.0);
  vWorld=world.xyz;vNormal=normalize(uNormal*aNormal);vUv=aUv;
  gl_Position=uViewProjection*world;
}`;

const fragmentSource = `
precision mediump float;
uniform vec3 uColor;
uniform vec3 uEye;
uniform float uKind;
uniform float uStress;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
  vec3 light=normalize(vec3(-0.5,0.9,0.55));
  vec3 view=normalize(uEye-vWorld);
  vec3 color=uColor;
  float alpha=uOpacity;
  float roughness=0.25;
  if(uKind>0.5&&uKind<1.5){
    float grain=noise(vUv*vec2(75.0,30.0));
    float vein=exp(-abs(vUv.y-0.5)*100.0);
    float fine=pow(abs(sin(vUv.y*120.0+vUv.x*5.0)),18.0)*0.08;
    color*=0.83+grain*0.24+fine;
    color=mix(color,vec3(0.34,0.46,0.12),vein*0.55);
    float spots=smoothstep(0.66,0.78,noise(vUv*vec2(18.0,9.0)));
    color=mix(color,vec3(0.25,0.12,0.035),spots*uStress*0.9);
    color=mix(color,vec3(0.35,0.27,0.075),uStress*0.2);
    roughness=0.42;
  }
  if(uKind>1.5&&uKind<2.5){
    float a=noise(vWorld.xz*28.0),b=noise(vWorld.xz*95.0);
    color*=0.52+a*0.64+b*0.22;
    color=mix(color,vec3(0.07,0.045,0.023),smoothstep(0.72,0.84,b)*0.6);
    roughness=0.02;
  }
  if(uKind>2.5&&uKind<3.5){
    color*=0.8+noise(vUv*55.0)*0.3;
    color*=1.0-0.35*exp(-abs(vUv.x-.5)*45.0);
    roughness=0.3;
  }
  if(uKind>3.5&&uKind<4.5){
    color*=0.6+noise(vWorld.xz*38.0)*0.65+noise(vWorld.xz*110.0)*0.15;
    alpha*=1.0-smoothstep(.65,1.0,vUv.y);
    roughness=0.02;
  }
  float diffuse=max(dot(n,light),0.0);
  float wrap=max(dot(n,light)*0.5+0.5,0.0);
  float spec=pow(max(dot(n,normalize(light+view)),0.0),36.0)*roughness;
  float rim=pow(1.0-max(dot(n,view),0.0),3.0)*0.12;
  vec3 lit=color*(vec3(.22,.27,.18)+diffuse*vec3(1.15,1.02,.75)+wrap*.2);
  if(uKind>.5&&uKind<1.5)lit+=color*max(dot(-n,light),0.0)*.45;
  lit+=vec3(1.0,.82,.5)*spec+vec3(.55,.65,.35)*rim;
  gl_FragColor=vec4(pow(max(lit,vec3(0.0)),vec3(.78)),alpha);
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

function surface(rows, columns, point) {
  const vertices=[],indices=[];
  for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
    const u=c/columns,v=r/rows,p=point(u,v),dx=point(Math.min(1,u+.001),v),dy=point(u,Math.min(1,v+.001));
    const px=u===1?point(u-.001,v):p,py=v===1?point(u,v-.001):p;
    const n=normalize(cross(dx.map((x,i)=>x-px[i]),dy.map((x,i)=>x-py[i])));
    vertices.push(...p,...n,u,v);
    if(r<rows&&c<columns){const i=r*(columns+1)+c;indices.push(i,i+1,i+columns+1,i+1,i+columns+2,i+columns+1);}
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
function sphere() {
  return surface(18,28,(u,v)=>{
    const a=u*Math.PI*2,b=v*Math.PI;
    return [Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];
  });
}
function cylinder() {
  return surface(1,18,(u,v)=>[Math.cos(u*Math.PI*2)*(1-v*.2),v,Math.sin(u*Math.PI*2)*(1-v*.2)]);
}
function blade() {
  return surface(10,36,(u,v)=>{
    const width=Math.pow(Math.sin(Math.PI*u),.85)*.135;
    return [u*1.2,Math.sin(u*Math.PI)*.35-u*u*.24+Math.pow(Math.abs(v-.5)*2,1.8)*width*.5,(v-.5)*2*width];
  });
}
function soilSurface() {
  return surface(18,64,(u,v)=>{
    const a=u*Math.PI*2,r=v*1.35;
    const detail=(Math.sin(a*13+r*49)*.012+Math.cos(a*7-r*21)*.016)*v;
    return [Math.cos(a)*r,(1-v*v)*.12+detail,Math.sin(a)*r*.72];
  });
}

export function createSeasonRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:false});
  if(!gl)throw new Error('WebGL unavailable');
  const shaders=[],buffers=[];
  let program;
  function dispose(){buffers.forEach(buffer=>gl.deleteBuffer(buffer));shaders.forEach(shader=>gl.deleteShader(shader));if(program)gl.deleteProgram(program);}
  try {
    const compile=(type,source)=>{
      const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertexSource));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragmentSource));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attributes=['aPosition','aNormal','aUv'].map(name=>gl.getAttribLocation(program,name));
    const uniforms=Object.fromEntries(['uViewProjection','uModel','uNormal','uColor','uKind','uStress','uOpacity','uEye'].map(name=>[name,gl.getUniformLocation(program,name)]));
    const upload=geometry=>{
      const vertex=gl.createBuffer(),index=gl.createBuffer();buffers.push(vertex,index);
      gl.bindBuffer(gl.ARRAY_BUFFER,vertex);gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
      return {vertex,index,count:geometry.indices.length};
    };
    const meshes={sphere:upload(sphere()),stem:upload(cylinder()),leaf:upload(blade()),soil:upload(soilSurface())};
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    const draw=(mesh,position,scale,color,kind=0,yaw=0,roll=0,opacity=1)=>{
      if(scale.some(s=>s<.0001)||opacity<.002)return;
      const [model,normal]=matrices(position,scale,yaw,roll);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vertex);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index);
      attributes.forEach((attribute,i)=>{gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,i===2?2:3,gl.FLOAT,false,32,i===0?0:i===1?12:24);});
      gl.uniformMatrix4fv(uniforms.uModel,false,model);gl.uniformMatrix3fv(uniforms.uNormal,false,normal);
      gl.uniform3fv(uniforms.uColor,color);gl.uniform1f(uniforms.uKind,kind);gl.uniform1f(uniforms.uOpacity,opacity);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    };
    function render(progress, pointer={x:0,y:0}) {
      const p=clamp01(progress),growth=smoothPhase(p,.13,.7),harvest=smoothPhase(p,.78,1),stress=smoothPhase(p,.4,.49)*(1-smoothPhase(p,.58,.69));
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,rect.width<650?1.5:1.75);
      const width=Math.max(1,Math.round(rect.width*dpr)),height=Math.max(1,Math.round(rect.height*dpr));
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
      const zoom=3.4+growth*2.7;
      const eye=[Math.sin(pointer.x*.09+p*.13)*zoom,.3+pointer.y*.13,zoom];
      gl.uniformMatrix4fv(uniforms.uViewProjection,false,camera(eye,[0,-.42+growth*.68,0],width/height));
      gl.uniform3fv(uniforms.uEye,eye);gl.uniform1f(uniforms.uStress,stress);
      const soilDark=smoothPhase(p,0,.17);
      gl.depthMask(false);
      draw(meshes.soil,[0,-1.02,0],[1,1,1],[.17-soilDark*.04,.105-soilDark*.03,.055],4);
      gl.depthMask(true);
      // Pebbles have fixed, deterministic placement: no shimmer between frames.
      for(let i=0;i<18;i++){
        const a=i*2.3999,r=.38+(i%5)*.17;
        draw(meshes.sphere,[Math.cos(a)*r,-.97,Math.sin(a)*r*.65],[.018+(i%3)*.012,.014,.025],[.2,.15,.09],2,a);
      }
      const seedDrop=smoothPhase(p,.01,.14);
      draw(meshes.sphere,[0,.12-seedDrop*1.04,.12],[.14,.22,.11],[.43,.25,.075],3,.3,-.4,1-smoothPhase(p,.14,.23));
      // Root branches draw into the exposed soil beneath the crown.
      const rootGrowth=smoothPhase(p,.12,.3);
      for(let i=0;i<9;i++){
        const a=i*2.4;
        draw(meshes.stem,[0,-1.03,0],[.004,.2*rootGrowth+(i%3)*.045*rootGrowth,.004],[.45,.34,.15],0,a,2.3+(i%3)*.3);
      }
      for(let stalk=0;stalk<3;stalk++){
        const offset=(stalk-1)*.15,stalkGrow=smoothPhase(p,.15+stalk*.035,.66+stalk*.025),height=(stalk===1?2.6:2.15)*stalkGrow;
        const stemColor=[.13+harvest*.2,.25+harvest*.03,.055];
        draw(meshes.stem,[offset,-.94,stalk*.045],[.016,height,.016],stemColor);
        for(let i=0;i<6;i++){
          const leafGrow=smoothPhase(p,.16+i*.065+stalk*.012,.28+i*.065+stalk*.012);
          const yaw=i*2.5+stalk*1.3+.3;
          const color=[.11+harvest*.24,.25+harvest*.025,.035+harvest*.01];
          const scale=leafGrow*(1-i*.065)*(stalk===1?1:.82);
          draw(meshes.leaf,[offset,-.94+height*(.17+i*.125),stalk*.045],[scale,scale,scale],color,1,yaw,.2-i*.025-stress*.08);
        }
        const ear=smoothPhase(p,.72,.94);
        draw(meshes.stem,[offset,-.94+height,stalk*.045],[.008,.46*ear,.008],[.3+harvest*.14,.3,.07]);
        for(let i=0;i<14;i++){
          const side=i%2===0?-1:1,y=-.94+height+.03+i*.028*ear;
          draw(meshes.sphere,[offset+side*.035*ear,y,stalk*.045],[.034*ear,.061*ear,.024*ear],[.28+harvest*.24,.31+harvest*.025,.075],3,0,side*-.55);
          draw(meshes.stem,[offset+side*.054*ear,y+.025,stalk*.045],[.0014,.12*ear,.0014],[.36+harvest*.13,.34,.1],0,0,side*-.3);
        }
      }
    }
    return {render,dispose};
  } catch(error){dispose();throw error;}
}
