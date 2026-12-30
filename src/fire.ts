import * as T from "three";
import { grain } from "./surface.ts";

// A single camera-facing sheet contains the flame, smoke, halo and embers.
export function campfire() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      grain: { value: grain },
      wind: { value: 0 },
    },
    vertexShader: `
 varying vec2 p;
 void main(){
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 p=position.xy;
 gl_Position=projectionMatrix*(center+vec4(p,0.,0.));
 }`,
    fragmentShader: `
 varying vec2 p;
 uniform float clock,wind;
 uniform sampler2D grain;
 void main(){
 float h=max(0.,p.y);
 vec2 flow=vec2(p.x*.34,h*.29-clock*.48);
 float n=texture2D(grain,flow).r-.5;
 float fine=texture2D(grain,flow*2.1+vec2(clock*.11,0.)).r-.5;
 float x=p.x-h*(.085*wind+.11*sin(7.*h-clock*5.)+.38*n);
 float flame=1.-h*.61-abs(x)*1.78+n*.83+fine*.52;
 float alpha=smoothstep(.01,.19,flame)*smoothstep(-.08,.15,p.y);
 vec3 hot=mix(vec3(1.,.09,.005),vec3(1.,.72,.04),smoothstep(.1,.47,flame));
 hot=mix(hot,vec3(1.,1.,.76),smoothstep(.47,.81,flame));
 float halo=exp(-2.7*length(p-vec2(0.,.56)))*(.94+.1*sin(clock*15.));
 float smoke=smoothstep(.72,1.68,h)*(1.-smoothstep(1.7,4.5,h))*exp(-x*x*5.)*(.18+.31*n+.12*fine);
 float sparks=0.;
 for(int i=0;i<13;i++){
 float f=float(i);
 float age=fract(clock*(.36+.013*f)+f*.618);
 vec2 ember=vec2(.26*sin(f*73.+age*5.)+age*(.32*wind+.44*cos(f*41.)),.45+age*(1.85+.73*sin(f*6.7)));
 sparks+= (1.-smoothstep(.006,.024,length((p-ember)*vec2(1.,.48))))*(1.-age);
 }
 float glow=halo+sparks;
 float opacity=alpha+(1.-alpha)*min(1.,glow+smoke);
 vec3 rgb=hot*alpha+(1.-alpha)*(vec3(1.,.26,.026)*glow+vec3(.29,.24,.25)*smoke);
 gl_FragColor=vec4(rgb/max(.001,opacity),opacity);
 #include <colorspace_fragment>
 }`,
  });
  const plane = new T.PlaneGeometry(4, 5.7).translate(0, 1.75, 0);
  return new T.Mesh(plane, material);
}
