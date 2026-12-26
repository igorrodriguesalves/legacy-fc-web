// As torres das duas laterais lançam penumbras curtas em direções distintas.
// A malha de contato segue o tronco e já acompanha corrida, salto, queda
// e replay. À noite ampliamos esse mesmo plano, sem projetar mais malhas.
const VERT = `
uniform float uBanks;
varying vec2 vFloor, vOrigin;
`;
const FRAG = VERT + `
float patchAt(vec2 light) {
  // Medidas relativas ao diâmetro da mancha de contato. A sombra fica
  // mais curta e escura do lado do refletor mais próximo.
  vec2 from = vOrigin - light;
  float distance2 = dot(from,from);
  vec2 axis = from * inversesqrt(max(distance2,1.));
  float depth = dot(vFloor,axis);
  float width = dot(vFloor,vec2(axis.y,-axis.x));
  float spread = .135+.19*smoothstep(.08,1.65,depth);
  float reach = .92+1.16*smoothstep(800.,12500.,distance2);
  float soft = 1.-smoothstep(.06,1.,abs(width)/spread);
  float body = smoothstep(-.12,.25,depth)*(1.-smoothstep(.44,1.,depth/reach));
  return soft*body*(.21-.12*smoothstep(400.,12500.,distance2));
}
`;

export function bankContact(mat, banks) {
  mat.customProgramCacheKey = () => 'contato-refletores';
  mat.onBeforeCompile = s => {
    s.uniforms.uBanks = banks;
    s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vOrigin = instanceMatrix[3].xz;
      transformed.xz *= 1. + 3.3*min(1.,uBanks*5.);
      vFloor = transformed.xz;
    `);
    s.fragmentShader = FRAG + s.fragmentShader.replace('#include <map_fragment>', `
      if (uBanks <= .001) {
        #include <map_fragment>
      } else {
        vec4 contact = texture2D(map,clamp(vFloor+.5,0.,1.));
        float a = patchAt(vec2(-33.,-44.)) + patchAt(vec2(33.,-44.))
                + patchAt(vec2(-33.,44.)) + patchAt(vec2(33.,44.));
        float shade = min(.29,a)*uBanks;
        diffuseColor *= vec4(mix(vec3(.013,.026,.035),contact.rgb,contact.a),
                             contact.a+(1.-contact.a)*shade);
      }
    `);
  };
}
