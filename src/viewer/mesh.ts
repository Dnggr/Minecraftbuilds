import * as THREE from 'three';
import type { Build } from '../engine/generate';
import { facesOf, type Part } from './faces';
import { TEX_KEYS, paint } from './textures';

let array: THREE.DataArrayTexture | null = null;
export function textureArray() {
  if (array) return array;
  const data = new Uint8Array(16 * 16 * 4 * TEX_KEYS.length);
  TEX_KEYS.forEach((k, i) => data.set(paint(k), i * 1024));
  array = new THREE.DataArrayTexture(data, 16, 16, TEX_KEYS.length);
  array.colorSpace = THREE.SRGBColorSpace;
  array.magFilter = THREE.NearestFilter; array.minFilter = THREE.LinearMipmapLinearFilter;
  array.generateMipmaps = true; array.wrapS = array.wrapT = THREE.RepeatWrapping; array.needsUpdate = true;
  return array;
}

/** Shared by the visible materials and the shadow pass, so shadows follow falling blocks. */
export const uniforms = () => ({
  uTex: { value: textureArray() }, uP: { value: 0 }, uFall: { value: 6 }, uDrop: { value: 7 },
  uCut: { value: 999 }, uCutStep: { value: 0 }, uLift: { value: 0 }, uGlow: { value: 0.3 },
});
export type U = ReturnType<typeof uniforms>;
const VERT_HEAD = `
attribute vec4 aData; attribute vec2 aCell; attribute float aLit;
uniform float uP, uFall, uDrop, uCut, uCutStep, uLift;
varying vec3 vTex; varying float vShade; varying float vNew; varying float vLit;
`;
const VERT_BODY = `
#include <begin_vertex>
vTex = vec3(uv, aData.y); vShade = aData.z; vLit = aLit;
float age = clamp((uP - aData.x) / max(uFall, 0.001), 0.0, 1.0);
vNew = 1.0 - age;
float e = 1.0 - age; 
transformed.y += uDrop * e * e * e;
bool lifted = aCell.x >= uCut && aCell.y < uCutStep;
if (lifted) transformed.y += uLift * uLift * 16.0;
if (uP <= aData.x || (lifted && uLift >= 0.999)) transformed = vec3(0.0, -9999.0, 0.0);
`;
export function patch(m: THREE.Material, u: U, depth = false) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    s.fragmentShader = `precision highp sampler2DArray;\nuniform sampler2DArray uTex; uniform float uGlow;\nvarying vec3 vTex; varying float vShade; varying float vNew; varying float vLit;\n` + s.fragmentShader;
    if (depth) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (texture(uTex, vec3(vTex.xy, floor(vTex.z + 0.5))).a < 0.5) discard;');
    else {
      s.fragmentShader = s.fragmentShader
        .replace('#include <map_fragment>', 'vec4 tx = texture(uTex, vec3(vTex.xy, floor(vTex.z + 0.5))); diffuseColor *= tx; diffuseColor.rgb *= min(vShade, 1.0) * (1.0 - 0.7 * step(1.5, vShade));')
        .replace('#include <emissivemap_fragment>', `
          float gl = step(1.5, vShade);
          totalEmissiveRadiance += tx.rgb * gl * 0.78;
          totalEmissiveRadiance += tx.rgb * vec3(1.0, 0.78, 0.5) * vLit * vLit * uGlow * (1.0 - gl);
          totalEmissiveRadiance += vec3(0.30, 0.27, 0.16) * vNew;`);
    }
  };
  m.customProgramCacheKey = () => `bw-${depth ? 'd' : 'c'}`;
}

function geometry(f: Part) {
  const g = new THREE.BufferGeometry(), set = (name: string, a: Float32Array | Int8Array, n: number) => g.setAttribute(name, new THREE.BufferAttribute(a, n));
  set('position', f.p, 3); set('normal', f.n, 3); set('uv', f.uv, 2); set('aData', f.d, 4); set('aCell', f.c, 2); set('aLit', f.l, 1);
  g.setIndex(new THREE.BufferAttribute(f.i, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  return g;
}
export function buildMeshes(build: Build, u: U) {
  const { solid, clear } = build.faces ?? facesOf(build);
  const opaque = new THREE.MeshLambertMaterial({ alphaTest: 0.5 }), glass = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  patch(opaque, u); patch(glass, u);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  patch(depth, u, true);
  const a = new THREE.Mesh(geometry(solid), opaque), b = new THREE.Mesh(geometry(clear), glass);
  a.castShadow = a.receiveShadow = true; a.customDepthMaterial = depth; b.receiveShadow = true; a.frustumCulled = b.frustumCulled = false; b.renderOrder = 2;
  return { meshes: [a, b], dispose() { a.geometry.dispose(); b.geometry.dispose(); opaque.dispose(); glass.dispose(); depth.dispose(); } };
}
