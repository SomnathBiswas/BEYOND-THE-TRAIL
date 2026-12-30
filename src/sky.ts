import * as T from "three";
import { clamp, type Save } from "./data";
const color = (x: number) => new T.Color(x);
export class Sky {
  bolt = 0;
  drops = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, strength: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform float clock,strength;
    void main(){
      vec2 p=v*vec2(32.,15.);
      p.y+=clock*.69;
      vec2 cell=floor(p);
      float seed=fract(sin(dot(cell,vec2(23.71,13.28)))*1453.72);
      vec2 q=fract(p)-vec2(.21+.55*seed,.46);
      q.y*=.69;
      float a=1.-smoothstep(.06,.092,length(q));
      gl_FragColor=vec4(vec3(.81,.93,1.),a*strength*step(.79,seed)*(.14+.48*smoothstep(.01,.07,length(q))));
    }`,
    }),
  );
  sun = new T.DirectionalLight(0xffdfa0, 2);
  fill = new T.HemisphereLight(0xfffaff, 0xffc79c, 1.7);
  lamp = new T.SpotLight(0xffefc0, 0, 44, 0.59, 0.6, 1.3);
  fog = new T.FogExp2(0xffdfb0, 0.009);
  u = {
    layers: { value: 4 },
    day: { value: 1 },
    haze: { value: this.fog.color },
    sun: { value: new T.Vector3() },
    time: { value: 0 },
    cloud: { value: 0 },
  };
  dome = new T.Mesh(
    new T.SphereGeometry(600, 32, 18),
    new T.ShaderMaterial({
      uniforms: this.u,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
varying vec3 d;
void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
varying vec3 d;uniform vec3 haze,sun;uniform float day,time,cloud,layers;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.5,19.2)))*43758.54);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec3 r=normalize(d);float h=max(0.,r.y),s=distance(r,sun);
vec3 col=mix(haze,mix(vec3(.009,.022,.08),vec3(.09,.46,.79),day),smoothstep(.01,.48,h));
float sunset=day*(1.-smoothstep(.16,.52,sun.y));
col=mix(col,vec3(1.,.32,.12),sunset*.53*(1.-smoothstep(.0,.42,h)));
vec2 p=r.xz/(h+.055)*3.+time*.046;
float n=noise(p)*.68+noise(p*3.+time*.04)*.32;
float transmission=1.;
vec3 scatter=vec3(0.);
if(h>.035){
 for(int i=0;i<8;i++){
  if(float(i)>=layers)break;
  float altitude=(float(i)+.5)/layers;
  vec2 q=p+r.xz*altitude*.7/(h+.14);
  float field=.64*noise(q)+.26*noise(q*2.8+time*.027)+.1*n;
  float density=smoothstep(.52-cloud*.19,.72,field)*sin(altitude*3.14159);
  float alpha=1.-exp(-density*4./layers);
  vec3 light=mix(vec3(.29,.34,.46),vec3(1.,.96,.86),altitude+.23);
  scatter+=transmission*alpha*light*(.12+day*.91);
  transmission*=1.-alpha;
 }
 col=mix(col,col*transmission+scatter,smoothstep(.04,.19,h));
}
col+=vec3(step(.997,hash(floor(r.xy*380.)))*(1.-day)*h);
col=mix(col,haze,cloud*.77);
col+=vec3(1.,.62,.21)*day*transmission*(1.-cloud)*(.065/(s+.035)+1.-smoothstep(.052,.055,s));
for(int i=0;i<3;i++){
float a=float(i);vec2 v=normalize(r.xz)*(4.+a*2.)+a*7.;
float ridge=.031+(.34-a*.081)*noise(v)+.06*noise(v*4.)+.018*noise(v*13.);
if(r.y<ridge){
vec3 rock=mix(vec3(.18,.25,.34),vec3(.046,.15,.16),a*.5)*(.18+.82*day);
rock*=.8+.42*noise(floor(v*6.));
if(r.y>.248-a*.035+.052*noise(v*7.))rock=mix(rock,vec3(1.,.95,.84),.78*day);
col=mix(rock,haze,.6-a*.16);
}}
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
    }),
  );
  particles = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.09,
      transparent: true,
      opacity: 0.68,
    }),
  );
  constructor(scene: T.Scene) {
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 100;
    scene.add(this.drops);
    scene.fog = this.fog;
    scene.add(
      this.dome,
      this.sun,
      this.sun.target,
      this.fill,
      this.lamp,
      this.lamp.target,
      this.particles,
    );
    Object.assign(this.sun.shadow.camera, {
      left: -27,
      right: 27,
      top: 27,
      bottom: -27,
      near: 1,
      far: 140,
    });
    this.sun.shadow.normalBias = 0.045;
    this.particles.geometry.setAttribute(
      "position",
      new T.BufferAttribute(
        Float32Array.from({ length: 4500 }, () => Math.random() * 36 - 18),
        3,
      ),
    );
  }
  private probe = new T.WebGLCubeRenderTarget(64, { type: T.HalfFloatType });
  private capture = new T.CubeCamera(0.1, 950, this.probe);
  private skyScene = new T.Scene();
  private lastProbe = "";
  reflect(renderer: T.WebGLRenderer, scene: T.Scene, p: Save) {
    const key = [
      Math.round(p.hour * 4),
      Math.round(this.u.cloud.value * 5),
    ].join("/");
    if (this.lastProbe === key) return;
    if (!this.skyScene.children.length)
      this.skyScene.add(new T.Mesh(this.dome.geometry, this.dome.material));
    if (!renderer.extensions.has("EXT_color_buffer_float"))
      this.probe.texture.type = T.UnsignedByteType;
    this.capture.update(renderer, this.skyScene);
    scene.environment = this.probe.texture;
    scene.environmentIntensity = 0.38;
    this.lastProbe = key;
  }
  update(
    p: Save,
    cam: T.Camera,
    target: T.Vector3,
    dt: number,
    lights: boolean,
    yaw: number,
  ) {
    let rad = ((p.hour - 6) * Math.PI) / 12,
      day = clamp(Math.sin(rad) * 2.9 + 0.22),
      cloud = (this.u.cloud.value +=
        ([0, 0.22, 0.82, 0.68, 0.92, 1, 0.7, 0.63, 0.6][p.sky] * p.intensity -
          this.u.cloud.value) *
        Math.min(1, dt * 2));
    cloud = clamp(cloud);
    let sun = this.u.sun.value
      .set(-Math.cos(rad) * 0.75, Math.max(0.16, Math.sin(rad)), -0.82)
      .normalize();
    this.u.layers.value = [2, 4, 6, 8][p.quality];
    this.u.time.value += dt * p.wind;
    this.drops.visible = p.sky >= 3 && p.sky <= 5 && p.intensity > 0;
    this.drops.material.uniforms.clock.value += dt;
    this.drops.material.uniforms.strength.value =
      p.intensity * (p.sky === 3 ? 0.38 : 0.76);
    this.u.day.value = day;
    this.dome.position.copy(cam.position);
    this.fog.color.lerp(
      color(0x354264)
        .lerp(
          color(0xffdcab).lerp(
            color(0xc2ebff),
            clamp(Math.sin(rad) * 2 - 0.65),
          ),
          day,
        )
        .lerp(
          color(p.sky === 8 ? 0xe3ac70 : 0xb8c6d2).multiplyScalar(
            0.24 + 0.76 * day,
          ),
          cloud,
        ),
      clamp(dt * 5),
    );
    this.fog.density +=
      (([0.014, 0.008, 0.007, 0.005][p.quality] +
        (p.sky === 6 || p.sky === 8 ? 0.035 : cloud * 0.009) * p.intensity) *
        p.fog -
        this.fog.density) *
      clamp(dt * 3);
    this.sun.position.copy(target).addScaledVector(sun, 75);
    this.sun.target.position.copy(target);
    this.sun.intensity = (0.42 + day * 2.15) * (1 - cloud * 0.8);
    this.sun.color.copy(color(0x819eff).lerp(color(0xffdfac), day));
    this.bolt = Math.max(0, this.bolt - dt);
    this.fill.color.copy(color(0x798cec).lerp(color(0xfffaff), day));
    this.fill.groundColor.copy(color(0x614482).lerp(color(0xffc79c), day));
    this.fill.intensity = this.bolt * 22 + 0.48 + day * 1.49 - cloud * 0.24;
    this.sun.castShadow = p.quality > 0;
    let res = p.quality === 1 ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== res) {
      this.sun.shadow.mapSize.set(res, res);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    let dir = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    this.lamp.position.copy(target).addScaledVector(dir, 1.8);
    this.lamp.position.y += 1.3;
    this.lamp.target.position.copy(target).addScaledVector(dir, 13);
    this.lamp.intensity = lights ? 190 : 0;
    let snow = p.sky === 7,
      attr = this.particles.geometry.attributes.position;
    this.particles.visible = (p.sky >= 3 && p.sky <= 5) || p.sky >= 7;
    if (this.particles.visible) {
      this.particles.position.copy(target);
      this.particles.geometry.setDrawRange(
        0,
        Math.min(
          1500,
          (p.quality + 1) * 380 * p.intensity * (p.sky === 3 ? 0.4 : 1),
        ),
      );
      this.particles.material.color.set(p.sky === 8 ? 0xeabc6b : 0xffffff);
      for (let i = 0; i < this.particles.geometry.drawRange.count; i++) {
        let y = attr.getY(i) - dt * (snow ? 2 : 18),
          x = attr.getX(i) + dt * p.wind * 3;
        attr.setY(i, y < -4 ? 18 : y);
        attr.setX(i, x > 18 ? -18 : x);
      }
      attr.needsUpdate = true;
    }
  }
}
