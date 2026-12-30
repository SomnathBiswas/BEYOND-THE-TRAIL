import * as T from "three";
const pixels = new Uint8Array(256 * 256 * 4);
let seed = 917;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const field = Float32Array.from({ length: 65536 }, random);
// Periodic lattice keeps the detail continuous across terrain tiles.
function noise(x: number, y: number, size: number) {
  const i = Math.floor(x / size),
    j = Math.floor(y / size),
    n = 256 / size;
  const at = (a: number, b: number) => field[(a % n) + 256 * (b % n)];
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const u = smooth(x / size - i),
    v = smooth(y / size - j);
  return (
    (1 - v) * ((1 - u) * at(i, j) + u * at(i + 1, j)) +
    v * ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1))
  );
}
for (let y = 0; y < 256; y++)
  for (let x = 0; x < 256; x++) {
    const i = 4 * (x + y * 256);
    pixels[i] =
      255 *
      (0.58 * noise(x, y, 32) + 0.29 * noise(x, y, 8) + 0.13 * noise(x, y, 2));
    pixels[i + 1] = 255 * random();
    pixels[i + 2] = 255 * noise(x, y, 4);
    pixels[i + 3] = 255;
  }
export const grain = new T.DataTexture(pixels, 256, 256);
grain.wrapS = grain.wrapT = T.RepeatWrapping;
grain.generateMipmaps = true;
grain.minFilter = T.LinearMipmapLinearFilter;
grain.magFilter = T.LinearFilter;
grain.needsUpdate = true;
export const moisture = { value: 0.08 };
export const groundMat = new T.MeshStandardMaterial({
  flatShading: true,
  vertexColors: true,
});
groundMat.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: grain };
  s.uniforms.moisture = moisture;
  s.vertexShader =
    "varying vec2 groundUV;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ngroundUV=position.xz/16.;",
    );
  s.fragmentShader =
    "varying vec2 groundUV;uniform sampler2D grain;uniform float moisture;\n" +
    s.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 soil=texture2D(grain,groundUV).rgb;
 vec3 grit=texture2D(grain,groundUV*4.).rgb;
 float wet=smoothstep(.68,.85,soil.r+.12*(grit.r-.5)+moisture*.44);
 diffuseColor.rgb*= (.73+.35*soil.b+.2*grit.g+.18*smoothstep(.72,.87,soil.g))*(1.-.42*wet);
 `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 roughnessFactor=mix(.81+.18*soil.b,.13,wet*wet);
 `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
 normal=normalize(normal+mat3(viewMatrix)*vec3(grit.r-.5,0.,grit.b-.5)*.32*(1.-wet));`,
      );
};
