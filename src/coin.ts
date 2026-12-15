import {
  CylinderGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  ExtrudeGeometry,
  Shape,
  Path,
  TorusGeometry,
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  CanvasTexture,
  SRGBColorSpace,
} from 'three'

// The same engraving wraps both sides. Etch the fine marks into a texture to keep draw calls low.
function engraving() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const c = canvas.getContext('2d')!
  c.translate(1024, 1024)
  c.fillStyle = '#b6b6b6'
  c.fillRect(-1024, -1024, 2048, 2048)
  function ring(r: number, w: number, color: string) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  ring(844, 146, '#a8a8a8')
  for (let r = 12; r < 985; r += 4) ring(r, 1, r % 8 === 0 ? '#a2a2a2' : '#c0c0c0')
  for (let r of [958, 931, 906, 774, 742, 719, 686]) {
    ring(r, 8, '#292929')
    ring(r - 5, 3, '#fafafa')
    ring(r + 5, 2, '#f5f5f5')
  }
  for (let i = 0; i < 144; i++) {
    c.save()
    c.rotate((i * Math.PI) / 72)
    c.fillStyle = '#282828'
    c.fillRect(-4, 914, 8, 12)
    c.fillStyle = 'white'
    c.fillRect(-4, 914, 2, 12)
    c.restore()
  }
  c.font = 'bold 68px sans-serif'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  const words = 'BITCOIN   •   DIGITAL CURRENCY   •   DECENTRALIZED   •   PEER TO PEER   •   '
  for (let i = 0; i < words.length; i++) {
    c.save()
    c.rotate(((i - 3) * Math.PI * 2) / words.length)
    c.fillStyle = '#fefefe'
    c.fillText(words[i], -2, -833)
    c.fillStyle = '#141414'
    c.fillText(words[i], 0, -836)
    c.restore()
  }
  for (let i = 0; i < 96; i++) {
    c.save()
    c.rotate((i * Math.PI) / 48)
    const long = i % 4 === 0
    const end = long ? 536 : 607
    c.beginPath()
    c.moveTo(0, 681)
    c.lineTo(0, end + 10)
    c.lineTo(long ? 21 : 0, end)
    c.strokeStyle = '#484848'
    c.lineWidth = 8
    c.stroke()
    c.translate(-3, 0)
    c.strokeStyle = 'white'
    c.lineWidth = 2
    c.stroke()
    if (long) {
      c.beginPath()
      c.arc(21, end, 9, 0, Math.PI * 2)
      c.fillStyle = '#494949'
      c.fill()
    }
    c.restore()
  }
  const t = new CanvasTexture(canvas)
  t.anisotropy = 8
  return t
}

// Embossed, bevelled double-stem B drawn in model space.
function symbol() {
  const path = new Shape()
  path.moveTo(-0.405, 0.49)
  path.lineTo(-0.203, 0.49)
  path.lineTo(-0.203, 0.64)
  path.lineTo(-0.11, 0.64)
  path.lineTo(-0.11, 0.49)
  path.lineTo(-0.018, 0.49)
  path.lineTo(-0.018, 0.64)
  path.lineTo(0.076, 0.64)
  path.lineTo(0.076, 0.486)
  path.bezierCurveTo(0.25, 0.477, 0.362, 0.409, 0.362, 0.254)
  path.bezierCurveTo(0.362, 0.142, 0.314, 0.076, 0.218, 0.042)
  path.bezierCurveTo(0.366, 0.013, 0.425, -0.071, 0.425, -0.208)
  path.bezierCurveTo(0.425, -0.409, 0.276, -0.479, 0.076, -0.487)
  path.lineTo(0.076, -0.64)
  path.lineTo(-0.018, -0.64)
  path.lineTo(-0.018, -0.49)
  path.lineTo(-0.11, -0.49)
  path.lineTo(-0.11, -0.64)
  path.lineTo(-0.203, -0.64)
  path.lineTo(-0.203, -0.49)
  path.lineTo(-0.414, -0.49)
  path.lineTo(-0.389, -0.363)
  path.lineTo(-0.317, -0.363)
  path.quadraticCurveTo(-0.262, -0.363, -0.262, -0.302)
  path.lineTo(-0.262, 0.291)
  path.quadraticCurveTo(-0.262, 0.36, -0.327, 0.36)
  path.lineTo(-0.405, 0.36)
  path.closePath()
  const a = new Path()
  a.moveTo(-0.065, 0.36)
  a.lineTo(-0.065, 0.086)
  a.bezierCurveTo(0.054, 0.086, 0.161, 0.096, 0.161, 0.226)
  a.bezierCurveTo(0.161, 0.343, 0.064, 0.36, -0.065, 0.36)
  const b = new Path()
  b.moveTo(-0.065, -0.046)
  b.lineTo(-0.065, -0.361)
  b.bezierCurveTo(0.071, -0.361, 0.212, -0.355, 0.212, -0.202)
  b.bezierCurveTo(0.212, -0.061, 0.07, -0.046, -0.065, -0.046)
  path.holes.push(a, b)
  return path
}

const vertexShader = `
 varying vec3 N, P, V;
 void main(){
 N=normalize(normalMatrix*normal);
 P=position;
 vec4 pos=modelViewMatrix*vec4(position,1.);
 V=pos.xyz;
 gl_Position=projectionMatrix*pos;
 }`
const fragmentShader = `
 varying vec3 N,P,V;
 uniform float part;
 uniform sampler2D etch;
 float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 float box(float x,float a,float b,float feather){
 return smoothstep(a-feather,a+feather,x)*(1.-smoothstep(b-feather,b+feather,x));}
 void main(){
 vec3 n=normalize(N);
 vec3 v=normalize(V);
 vec3 r=reflect(v,n);
 float x=V.x, y=V.y;
 float angle=atan(P.y,P.x);
 float radius=length(P.xy);

 float spec=sin(10.*r.x+5.*r.y+1.5)+sin(8.*r.z-4.*r.y);
 float stripe=r.y*.68+r.x*.62+r.z*.32;
 float c=.18+.24*(spec*.5+.5)+.41*box(stripe,-.33,.14,.035)+.61*box(stripe,.52,.88,.04);
 c+=.5*box(r.x,-.95,-.8,.025)+.52*box(r.y,.86,.98,.02);
 c+=.18*sin(19.*r.x+9.*r.y+2.);
 float grain=noise(gl_FragCoord.xy)-.5;
 float line=noise(vec2(floor(P.y*1450.),floor(P.x*4.)))-.5;
 float orient=atan(n.x,n.z);
 float slope=.73*x+.61*y-.32*orient;
 if(part==1.){
 // Graphite disc with etched grooves and a brushed finish.
 float marks=texture2D(etch,P.xy*.5+.5).r;
 float glare=.5+.5*cos(2.*angle+1.9);
 float brushed=.52+.26*cos(slope*4.5+1.25)+.16*glare;
 brushed+=.11*sin(angle*6.+.4)*smoothstep(.28,.74,radius);
 brushed+=.18*box(slope,-.5,-.34,.22);
 brushed-=.28*box(slope,.19,.47,.16);
 c=brushed*(marks*1.16+.06)+.06;
 c+=line*.08+grain*.085;
 }
 if(part==2.){
 // fluted edge
 float groove=sin(atan(P.x,P.z)*188.);
 c=(c*.78+.17)*(groove>.0?1.:.28)+.15*groove;
 }
 if(part==3.){
 // bright raised face
 float shine=.72+.24*cos(slope*5.+.48)+.10*sin(slope*9.+.7)+.17*y;
 c=shine+.07*grain+.067*line;
 }
 if(part==4.)c=.10;
 if(part==5.)c*=.87;
 // Keep only the raised emblem in color. Broad specular bands light the black metal.
 float key=smoothstep(.16,1.1,y-.55*x);
 float graphite=clamp(.045+c*.23+key*.17,0.,1.);
 if(part==1.) graphite=.04+max(c,0.)*.285+key*.10;
 if(part==2.) graphite=.035+pow(max(c,0.),1.32)*.46;
 if(part==0.) graphite=.04+pow(max(c,0.),1.7)*.46;
 if(part==4.) graphite=.016;
 vec3 color=vec3(graphite);
 if(part==3.){
  color=vec3(.98,.485,.055)*(.83+.21*c)+vec3(.16,.24,.23)*max(0.,c-.55);
 }
 if(part==5.){
  color=vec3(.94,.38,.025)*(.40+.77*c)+vec3(.07,.25,.45)*max(0.,c-.76);
 }
 gl_FragColor=vec4(color+grain*.018,1.);
 }`

export function makeCoin(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  })
  renderer.outputColorSpace = SRGBColorSpace
  const scene = new Scene()
  const model = new Group()
  scene.add(model)
  const camera = new PerspectiveCamera(24, 1, 0.1, 100)
  camera.position.z = 5.13
  const texture = engraving()
  const mat = (part: number) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { part: { value: part }, etch: { value: texture } },
    })
  const metal = mat(0),
    disk = mat(1),
    edge = mat(2),
    shiny = mat(3),
    dark = mat(4),
    rim = mat(5)
  const body = new Mesh(new CylinderGeometry(0.996, 0.996, 0.172, 256), [edge, dark, dark])
  body.rotation.x = Math.PI / 2
  model.add(body)
  const faceShape = new Shape()
  faceShape.absarc(0, 0, 0.986, 0, Math.PI * 2, false)
  const plate = new ExtrudeGeometry(faceShape, {
    depth: 0.004,
    bevelEnabled: false,
    curveSegments: 120,
  })
  const bitcoin = new ExtrudeGeometry(symbol(), {
    depth: 0.061,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelSize: 0.018,
    bevelThickness: 0.016,
    curveSegments: 30,
  })
  const shadow = new ExtrudeGeometry(symbol(), {
    depth: 0.004,
    bevelEnabled: true,
    bevelSize: 0.033,
    bevelThickness: 0.001,
    curveSegments: 20,
  })
  for (const side of [1, -1]) {
    const g = new Group()
    model.add(g)
    if (side < 0) g.rotation.y = Math.PI
    const f = new Mesh(plate, disk)
    f.position.z = 0.086
    g.add(f)
    for (const [rad, tube, z] of [
      [0.982, 0.018, 0.084],
      [0.961, 0.009, 0.094],
      [0.936, 0.01, 0.091],
      [0.892, 0.005, 0.091],
      [0.755, 0.007, 0.093],
      [0.706, 0.013, 0.094],
      [0.675, 0.005, 0.093],
    ]) {
      const ring = new Mesh(new TorusGeometry(rad, tube, 16, 240), metal)
      ring.position.z = z
      g.add(ring)
    }
    const logo = new Mesh(bitcoin, [shiny, rim])
    logo.scale.set(0.835, 0.835, 1)
    logo.position.z = 0.107
    g.add(logo)
    const shade = new Mesh(shadow, dark)
    shade.scale.set(0.835, 0.835, 1)
    shade.position.set(0.011, -0.015, 0.091)
    g.add(shade)
  }
  const render = (x = 0, y = 0) => {
    model.rotation.set(-0.24 + y, 0.52 + x, -0.26, 'YXZ')
    renderer.render(scene, camera)
  }
  renderer.setSize(900, 900, false)
  render()
  return {
    render,
    dispose() {
      scene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose()
      })
      ;[metal, disk, edge, shiny, dark, rim].forEach((m) => m.dispose())
      texture.dispose()
      renderer.dispose()
    },
  }
}
