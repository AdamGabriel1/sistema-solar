// Ruído 3D barato (sem sin(), que perde precisão em GPUs de celular).
const RUIDO = /* glsl */ `
  float acaso(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float ruido(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(acaso(i), acaso(i + vec3(1,0,0)), f.x),
          mix(acaso(i + vec3(0,1,0)), acaso(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(acaso(i + vec3(0,0,1)), acaso(i + vec3(1,0,1)), f.x),
          mix(acaso(i + vec3(0,1,1)), acaso(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float camadas(vec3 p) {
    float soma = 0.0, peso = 0.5;
    for (int i = 0; i < 4; i++) { soma += peso * ruido(p); p = p * 2.03 + 7.1; peso *= 0.5; }
    return soma / 0.9375;
  }
`;

const VERTICE = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalMundo;
  varying vec3 vMundo;
  void main() {
    vLocal = normalize(position);
    vNormalMundo = normalize(mat3(modelMatrix) * normal);
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

export const planeta = {
  vertexShader: VERTICE,
  fragmentShader: /* glsl */ `
    uniform vec3 uCor;
    uniform float uSemente;
    uniform float uTipo; // 0 continentes, 1 faixas de gás, 2 gelo rachado
    varying vec3 vLocal;
    varying vec3 vNormalMundo;
    varying vec3 vMundo;
    ${RUIDO}
    void main() {
      vec3 p = vLocal * 2.4 + uSemente;
      vec3 escura = uCor * 0.32;
      vec3 clara = mix(uCor, vec3(1.0), 0.5);
      vec3 cor;
      if (uTipo < 0.5) {
        float n = camadas(p);
        cor = mix(escura, uCor, smoothstep(0.40, 0.52, n));
        cor = mix(cor, clara, smoothstep(0.58, 0.72, n));
      } else if (uTipo < 1.5) {
        float torcao = camadas(p * 1.4) * 1.1;
        float faixa = ruido(vec3(uSemente, vLocal.y * 7.0 + torcao, uSemente));
        cor = mix(uCor * 0.5, uCor, smoothstep(0.2, 0.5, faixa));
        cor = mix(cor, clara, smoothstep(0.55, 0.85, faixa));
      } else {
        float n = abs(camadas(p * 1.5) * 2.0 - 1.0);
        cor = mix(escura, uCor, smoothstep(0.0, 0.09, n));
        cor = mix(cor, clara, smoothstep(0.15, 0.6, n));
      }
      // O sol está na origem do mundo.
      vec3 normal = normalize(vNormalMundo);
      float luz = dot(normal, normalize(-vMundo));
      float dia = smoothstep(-0.2, 0.9, luz);
      float borda = pow(1.0 - max(dot(normal, normalize(cameraPosition - vMundo)), 0.0), 3.0);
      gl_FragColor = vec4(cor * (0.2 + 1.05 * dia) + uCor * borda * (0.15 + 0.7 * dia), 1.0);
      #include <colorspace_fragment>
    }
  `,
};

export const sol = {
  vertexShader: VERTICE,
  fragmentShader: /* glsl */ `
    uniform float uTempo;
    varying vec3 vLocal;
    varying vec3 vNormalMundo;
    varying vec3 vMundo;
    ${RUIDO}
    void main() {
      float n = camadas(vLocal * 3.5 + vec3(0.0, uTempo * 0.08, uTempo * 0.05));
      vec3 cor = mix(vec3(0.15, 0.36, 0.52), vec3(0.72, 0.92, 0.96), smoothstep(0.32, 0.62, n));
      float frente = max(dot(normalize(vNormalMundo), normalize(cameraPosition - vMundo)), 0.0);
      gl_FragColor = vec4(mix(vec3(0.46, 0.76, 0.84), cor, frente) * 1.1, 1.0);
      #include <colorspace_fragment>
    }
  `,
};
