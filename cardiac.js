// Additional meshes in the local coordinate system of the cutaway.
// Activation times are illustrative fractions of the cycle, with S1 at 0.28.
import * as T from './vendor/three.js'
const {sin,cos,PI,exp} = Math
const pt = (x,y,z) => new T.Vector3(x-561,701-y,z)
const vertexShader = `
  attribute float onset;
  varying float t;
  varying vec3 N;
  void main(){
    N=normalMatrix*normal;
    t=onset;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader = `
  uniform float id, picked, clock;
  varying float t;
  varying vec3 N;
  void main(){
    vec3 n=normalize(N);
    if(n.z<0.) n=-n;
    float rim=pow(1.-min(1.,n.z),2.);
    float shine=pow(max(0.,dot(n,normalize(vec3(-.45,.55,.76)))),19.);
    float light=.48+.55*n.z+.16*n.y;
    bool selected=abs(picked-id)<.5;
    vec3 base=id<7.5 ? vec3(.12,.24,.60) : id<8.5 ? vec3(.30,.55,.87) : vec3(.31,.39,.78);
    if(selected) base=vec3(1.,.55,.12);
    vec3 c=base*(light+.45*rim)+vec3(.78,.87,1.)*(shine*.54+rim*.31);
    if(id>9.5){
      float age=mod(clock-t+1.,1.);
      float flash=exp(-age*age*120.);
      float focus=(picked<9.5 || selected || id>13.5) ? 1. : .63;
      vec3 wire=mix(vec3(.99,.47,.055),vec3(1.,.91,.48),n.z*n.z);
      c=wire*(focus+.22*shine)+vec3(.36,.77,.95)*flash;
      if(selected) c+=vec3(.15,.18,.24);
    }
    gl_FragColor=vec4(c,1.);
  }`
export function cardiacDetails(){
  const group=new T.Group(), picked={value:0},clock={value:0}
  const layers=new Map()
  // Merge patches by structure so each structure needs only one draw call.
  function patch(id,cols,rows,point) {
    if(!layers.has(id)) layers.set(id,{xyz:[],times:[],indices:[]})
    const {xyz,times,indices}=layers.get(id)
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      const [p,t=0]=point(i/cols,j/rows,j)
      const d=times.length
      xyz.push(p.x,p.y,p.z)
      times.push(t)
      if(i && j){
        const a=d-cols-2
        indices.push(a,d-1,a+1,a+1,d-1,d)
      }
    }
  }
  function strand(id,path,r1,r2,start=0,stop=0){
    const spline=new T.CatmullRomCurve3(path.map(p=>pt(...p)))
    const count=path.length*6
    const rings=spline.computeFrenetFrames(count,false)
    const centers=spline.getSpacedPoints(count)
    patch(id,id===9?18:9,count,(u,v,j)=>{
      const a=u*2*PI
      const r=(r1+(r2-r1)*v)*(id===9 ? 1.24-.36*sin(PI*v)+.05*cos(3*a+7*v) : 1)
      const p=centers[j].clone()
        .addScaledVector(rings.normals[j],r*cos(a))
        .addScaledVector(rings.binormals[j],r*sin(a))
      return [p,start+(stop-start)*v]
    })
  }
  // Medial wall of the right atrium. The fossa occupies a bowl inside
  // a raised limbus, continuous with the same curved patch at the seam.
  function wall(u,r){
    const a=2*PI*u
    const dx=37*r*cos(a),dy=50*r*sin(a)
    const z=-47+.73*dx+.13*dy+.008*dx*dx+.001*dy*dy
      +19*exp(-(((r-.92)/.18)**2))-13*exp(-r*r*2)-95*Math.max(0,r-1.1)**2
    return [pt(354+dx-dy*.10,612+dy,z)]
  }
  patch(7,60,22,(u,v)=>wall(u,1.14+v*.93))
  patch(8,60,28,(u,v)=>wall(u,v*1.14))
  strand(9,[[493,934,38],[454,944,16],[404,960,14],[367,975,23],[332,979,13],[301,976,-18]],17,14)
  // Conduction schematic. Times advance across the atria, pause at the
  // AV node, then travel along the septum before reaching the free walls.
  function node(id,x,y,z,w,h,t){
    patch(id,26,16,(u,v)=>{
      const a=2*PI*u,b=(v-.5)*PI
      return [pt(x+w*cos(a)*cos(b)-.18*h*sin(b),y+h*sin(b),z+w*sin(a)*cos(b)),t]
    })
  }
  node(10,254,469,74,17,27,0)
  node(11,385,705,94,18,16,.125)
  const atrial=(path,end=.125)=>strand(14,path,5.4,2.4,.008,end)
  atrial([[254,469,74],[286,521,42],[290,589,18],[327,659,62],[385,705,94]])
  atrial([[254,469,74],[213,518,36],[192,595,25],[233,675,54],[318,695,69],[385,705,94]])
  atrial([[254,469,74],[326,443,102],[436,426,125],[560,430,211],[707,463,71],[797,515,38],[824,609,45]])
  atrial([[254,469,74],[331,491,61],[401,545,83],[511,568,170],[590,568,201],[693,563,31],[751,617,23]])
  strand(12,[[385,705,94],[417,721,121],[468,765,115],[505,809,100]],10,7,.20,.233)
  // Right bundle branch, including the crossing over the moderator band.
  strand(15,[[505,809,100],[475,864,70],[455,946,43],[367,975,45],[302,976,27]],6.3,4,.233,.265)
  strand(15,[[505,809,100],[487,931,90],[478,1037,63],[455,1149,43]],5.8,4,.233,.265)
  strand(15,[[505,809,100],[539,879,70],[552,1006,32],[587,1152,32]],7,4.5,.233,.265)
  strand(15,[[539,879,70],[607,922,22],[659,950,39],[710,1032,52]],5.6,4,.245,.27)
  // Terminal subendocardial arborizations on both ventricular walls.
  const trees=[
    [[302,976,27],[260,920,41],[243,872,40],[223,830,41]],
    [[302,976,27],[335,1052,46],[405,1106,36],[455,1149,43]],
    [[455,1149,43],[426,1150,42],[368,1111,52],[320,1042,54],[286,995,56]],
    [[455,1149,43],[423,1082,49],[400,1012,46],[392,926,46]],
    [[587,1152,32],[634,1125,43],[690,1088,49],[710,1032,52],[753,970,56],[801,895,49],[825,815,36]],
    [[587,1152,32],[616,1061,28],[611,986,13],[655,890,29]],
    [[710,1032,52],[714,973,46],[696,939,34],[680,896,38]],
  ]
  trees.forEach((knots,k)=>{
    const t=k===6?.27:.265
    strand(13,knots,5.3,2,t,.35)
    for(let j=1;j<knots.length-1;j++){
      const [x,y,z]=knots[j]
      const side=(k+j)%2===0?1:-1, a=t+(.35-t)*j/(knots.length-1)
      const tip=[x+side*40,y-53,z+7]
      strand(13,[[x,y,z],[x+side*24,y-22,z+6],tip,[x+side*46,y-93,z+14]],3.6,1.1,a,a+.05)
      strand(13,[tip,[x+side*61,y-63,z+9],[x+side*70,y-78,z+10]],2.55,.65,a+.03,a+.06)
    }
  })
  for(const [id,{xyz,times,indices}] of layers){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('onset',new T.Float32BufferAttribute(times,1))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.userData.detail=id
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:2,
      uniforms:{picked,clock,id:{value:id}}})
    group.add(new T.Mesh(g,material))
  }
  function update(mode,selection,t){
    picked.value=selection
    clock.value=t
    for(const m of group.children){
      const id=m.geometry.userData.detail
      m.visible=mode!=='flow' && (id<10 || mode==='signal')
    }
  }
  return {group,update}
}
