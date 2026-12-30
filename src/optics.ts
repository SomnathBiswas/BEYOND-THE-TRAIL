import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { Sky } from "./sky";
import type { Save } from "./data";

const vertexShader = `
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const common = `
varying vec2 v;
uniform sampler2D image,depth;
uniform vec2 pixel,clip,light;
uniform float sunPower,quality,focus,blur,ao;
float distanceAt(vec2 uv){
  float z=texture2D(depth,uv).r;
  return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
}
float clearSky(vec2 uv){
  return step(.999999,texture2D(depth,uv).r);
}
`;
// Integrate the fog up to the first visible surface. The inverse projection
// includes camera offsets used by the garage and title screen.
const lighting =
  common +
  `
uniform mat4 unproject;
uniform vec3 eye,lamp,direction;
uniform float mist,headlights;
void main(){
  float z=distanceAt(v);
  float shade=0.;
  if(ao>0. && z<65.){
    vec2 radius=pixel*clamp(.35/(pixel.y*z),2.,26.);
    for(int i=0;i<4;i++){
      float a=float(i)*.785398;
      vec2 offset=vec2(cos(a),sin(a))*radius*(i%2==0?.56:1.);
      float a1=z-distanceAt(v+offset), a2=z-distanceAt(v-offset);
      // Opposite samples cancel the slope of a flat road.
      float valley=max(0.,a1+a2-.045);
      shade+=smoothstep(.0,.52,valley)*(1.-smoothstep(.75,2.4,max(abs(a1),abs(a2))));
    }
  }
  vec3 ray=(unproject*vec4(v*2.-1.,1.,1.)).xyz;
  float lengthInFog=min(65.,z*length(ray));
  ray=normalize(ray);
  float density=0.,cone=0.;
  int steps=quality>1.?12:6;
  for(int i=0;i<12;i++){
    if(i>=steps)break;
    float travel=(float(i)+.5)*lengthInFog/float(steps);
    vec3 delta=ray*travel;
    float layer=exp(-max(delta.y+1.,0.)*.23);
    density+=layer*lengthInFog/float(steps);
    if(headlights>0.){
      vec3 relative=eye+delta-lamp;
      float f=dot(relative,direction);
      float radial=length(relative-direction*f);
      cone+=(1.-smoothstep(.11,.43,radial/max(.1,f)))*step(.1,f)*(1.-smoothstep(4.,34.,f))*lengthInFog/float(steps);
    }
  }
  float shafts=0.;
  if(sunPower>0.){
    for(int i=1;i<=12;i++){
      vec2 uv=mix(v,light,float(i)/13.);
      shafts+=clearSky(uv)*(1.-float(i)*.054);
    }
    shafts*=sunPower*.065*(1.-smoothstep(.0,.65,length(v-light)));
  }
  gl_FragColor=vec4(shade*.12*ao,shafts,1.-exp(-density*mist),min(.75,cone*mist*2.6));
}
`;
const composite =
  common +
  `
uniform float motion;
uniform sampler2D scattering;
uniform vec3 haze;
float ghost(vec2 xy,float size){return 1.-smoothstep(size*.74,size,length(xy));}
void main(){
  vec3 color=texture2D(image,v).rgb;
  vec4 fx=texture2D(scattering,v);
  float z=distanceAt(v);
  float coc=blur*smoothstep(focus+3.,focus+32.,z);
  if(coc>.08){
    float weight=1.;
    for(int i=0;i<10;i++){
      float phi=float(i)*2.39996;
      vec2 q=v+vec2(cos(phi),sin(phi))*pixel*sqrt(float(i)+1.)*coc;
      float w=smoothstep(focus+2.,focus+6.,distanceAt(q));
      color+=texture2D(image,q).rgb*w;
      weight+=w;
    }
    color/=weight;
  }
  // Speed streaks at the edges keep the vehicle and HUD sharp.
  if(motion>0.){
    vec2 delta=v-vec2(.5,.51);
    float edge=smoothstep(.21,.63,length(delta));
    if(edge>0.){
      vec2 stepUV=delta*motion*edge*.012;
      for(int i=1;i<=4;i++) color+=texture2D(image,v-stepUV*float(i)).rgb;
      color*=.2;
    }
  }
  color=mix(color*(1.-fx.r),haze,fx.b*.6);
  color+=vec3(1.,.78,.43)*(fx.g*.38+fx.a);
  if(sunPower>0.){
    vec2 aspect=vec2(pixel.y/pixel.x,1.);
    vec2 d=(v-light)*aspect,axis=(.5-light)*aspect;
    float visible=clearSky(light)*smoothstep(.7,.99,texture2D(image,light).r);
    vec3 flare=vec3(1.,.59,.2)*.022/(length(d)+.035);
    flare+=vec3(.05,.14,.19)*ghost(d-axis*1.53,.063);
    flare+=vec3(.13,.06,.02)*ghost(d-axis*1.92,.118);
    flare+=vec3(.2,.13,.05)*ghost(d-axis*.59,.025);
    color+=flare*visible*sunPower;
  }
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}
`;
export class Optics {
  private frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
  });
  private lightPass = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private uniforms = {
    image: { value: this.frame.texture },
    depth: { value: this.frame.depthTexture },
    scattering: { value: this.lightPass.texture },
    pixel: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    light: { value: new T.Vector2() },
    unproject: { value: new T.Matrix4() },
    eye: { value: new T.Vector3() },
    lamp: { value: new T.Vector3() },
    direction: { value: new T.Vector3() },
    haze: { value: new T.Color() },
    mist: { value: 0 },
    headlights: { value: 0 },
    quality: { value: 0 },
    ao: { value: 0 },
    focus: { value: 0 },
    blur: { value: 0 },
    motion: { value: 0 },
    sunPower: { value: 0 },
  };
  private pass(fragmentShader: string) {
    return new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }
  private volume = this.pass(lighting);
  private final = this.pass(composite);
  private sun = new T.Vector3();
  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    cam: T.PerspectiveCamera,
    sky: Sky,
    p: Save,
    subject: T.Vector3,
    photo: boolean,
    interior: boolean,
    battery: boolean,
    speed: number,
  ) {
    if (battery && !photo) {
      renderer.render(scene, cam);
      return;
    }
    const { width, height } = renderer.domElement;
    const u = this.uniforms;
    const level = photo ? Math.max(1, p.quality) : p.quality;
    const divisor = level === 0 ? 4 : level === 1 ? 3 : 2;
    this.frame.setSize(width, height);
    this.lightPass.setSize(
      Math.ceil(width / divisor),
      Math.ceil(height / divisor),
    );
    renderer.setRenderTarget(this.frame);
    renderer.render(scene, cam);
    u.pixel.value.set(1 / width, 1 / height);
    u.clip.value.set(cam.near, cam.far);
    u.eye.value.copy(cam.position);
    u.unproject.value
      .extractRotation(cam.matrixWorld)
      .multiply(cam.projectionMatrixInverse);
    u.lamp.value.copy(sky.lamp.position);
    u.direction.value
      .subVectors(sky.lamp.target.position, sky.lamp.position)
      .normalize();
    u.headlights.value = sky.lamp.intensity;
    u.haze.value.copy(sky.fog.color);
    u.mist.value = sky.fog.density * 0.21;
    u.motion.value =
      p.motionBlur && !photo
        ? Math.min(1, Math.max(0, (Math.abs(speed) - 4) / 22))
        : 0;
    u.quality.value = level;
    u.focus.value = cam.position.distanceTo(subject);
    u.blur.value =
      interior || (!level && !photo)
        ? 0
        : (p.dof * (photo ? 2.6 : 0.72) * height) / 720;
    u.ao.value = p.ao ? 1 : 0;
    this.sun
      .copy(cam.position)
      .addScaledVector(sky.u.sun.value, 300)
      .project(cam);
    u.light.value.set(0.5 + 0.5 * this.sun.x, 0.5 + 0.5 * this.sun.y);
    const edge = Math.max(Math.abs(this.sun.x), Math.abs(this.sun.y));
    u.sunPower.value =
      p.rays && this.sun.z < 1 && edge < 1
        ? Math.min(1, (1 - edge) * 9) *
          sky.u.day.value *
          Math.max(0, 1 - sky.u.cloud.value)
        : 0;
    renderer.setRenderTarget(this.lightPass);
    this.volume.render(renderer);
    renderer.setRenderTarget(null);
    this.final.render(renderer);
  }
}
