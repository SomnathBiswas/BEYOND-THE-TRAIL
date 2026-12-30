import * as T from "three";
import { grain } from "./surface.ts";

export const flow = { value: 0 };
export const padShape = new T.CircleGeometry(
  0.5,
  14,
  0.18,
  Math.PI * 2 - 0.36,
).rotateX(-Math.PI / 2);
export const pads = new T.MeshLambertMaterial({ side: T.DoubleSide });
pads.onBeforeCompile = (s) => {
  s.uniforms.flow = flow;
  s.vertexShader =
    "varying vec2 leaf;uniform float flow;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 leaf=position.xz;
 float phase=flow*4.+instanceMatrix[3].x*.97+instanceMatrix[3].z;
 transformed.y+=.013*sin(phase)+position.x*.026*cos(phase);
 transformed.x+=.052*sin(phase*.52);`,
    );
  s.fragmentShader =
    "varying vec2 leaf;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 float radius=length(leaf);
 float vein=pow(abs(cos(atan(leaf.y,leaf.x)*7.)),28.);
 diffuseColor.rgb*=.72+.6*radius+.12*vein;`,
    );
};

const mirror = new T.WebGLRenderTarget(1, 1);
const camera = new T.PerspectiveCamera();
const projection = new T.Matrix4();
const direction = new T.Vector3();
const clip = [new T.Plane(new T.Vector3(0, 1, 0), -5)];
const strength = { value: 0 };
let frame = 0;
export const river = new T.MeshLambertMaterial({ color: 0x10595b });
river.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, {
    flow,
    grain: { value: grain },
    mirrorMap: { value: mirror.texture },
    mirrorVP: { value: projection },
    strength,
  });
  s.vertexShader =
    "varying vec3 riverPoint;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nriverPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
    );
  s.fragmentShader =
    "varying vec3 riverPoint;uniform sampler2D grain,mirrorMap;uniform float flow,strength;uniform mat4 mirrorVP;\n" +
    s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 vec2 p=riverPoint.xz;
 vec2 wave=texture2D(grain,p*vec2(.0625,.125)-vec2(flow*.053,0.)).rb-.5;
 float ripple=sin(p.y*5.+sin(p.x*1.6+flow*3.)+wave.x+flow*4.);
 vec4 reflection=mirrorVP*vec4(riverPoint,1.);
 vec2 st=.5+.5*reflection.xy/max(.001,reflection.w);
 vec2 offset=vec2(.009*wave.x,.012*wave.y+.002*ripple);
 vec3 reflected=texture2D(mirrorMap,st+offset).rgb;
 float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
 float fresnel=1.-abs(normalize(cameraPosition-riverPoint).y);
 float amount=strength*smoothstep(0.,.025,edge)*(.43+.42*fresnel);
 outgoingLight*=.86+wave.x*.37;
 outgoingLight=mix(outgoingLight,reflected*vec3(.52,.68,.54),amount);
 outgoingLight+=vec3(.1,.18,.19)*smoothstep(.95,1.,ripple)*smoothstep(.13,.42,wave.x);
 #include <opaque_fragment>`,
    );
};

// Reproject the last capture between updates so camera motion stays aligned.
export function reflectRiver(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  cam: T.PerspectiveCamera,
  distance: number,
  quality: number,
  battery: boolean,
  overlay: T.Object3D,
) {
  const range = battery ? 28 : quality === 0 ? 44 : 78;
  if (distance >= range || cam.position.y <= 5.01) {
    strength.value = 0;
    return;
  }
  const size = battery ? 192 : [256, 384, 512, 768][quality];
  const height = Math.round(size / cam.aspect);
  const refresh =
    !strength.value || mirror.width !== size || mirror.height !== height;
  strength.value = Math.min(1, (range - distance) / 12);
  if (!refresh && ++frame % (battery ? 5 : [3, 2, 1, 1][quality])) return;
  mirror.setSize(size, height);
  camera.position.copy(cam.position);
  camera.position.y = 10 - cam.position.y;
  cam.getWorldDirection(direction);
  direction.y *= -1;
  camera.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
  camera.up.y *= -1;
  camera.lookAt(direction.add(camera.position));
  camera.projectionMatrix.copy(cam.projectionMatrix);
  camera.updateMatrixWorld();
  projection.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const target = renderer.getRenderTarget(),
    planes = renderer.clippingPlanes,
    shadows = renderer.shadowMap.autoUpdate,
    drops = overlay.visible;
  try {
    river.visible = overlay.visible = false;
    renderer.clippingPlanes = clip;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = shadows;
    renderer.clippingPlanes = planes;
    river.visible = true;
    overlay.visible = drops;
  }
}
