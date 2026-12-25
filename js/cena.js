import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { gsap } from 'gsap';
import { MODELOS, semente, corDaLinguagem } from './config.js';
import { RAIO_SOL } from './sistema.js';
import * as shaders from './shaders.js';

const ABERTURA = 45;
const TAN = Math.tan(THREE.MathUtils.degToRad(ABERTURA / 2));
const FUNDO = '#090b0f';
const formatoDia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * @param {object} op
 * @param {HTMLCanvasElement} op.canvas
 * @param {HTMLElement} op.rotulos
 * @param {ReturnType<import('./sistema.js').montarSistema>} op.sistema
 * @param {boolean} op.reduzir  true quando a pessoa pede menos movimento
 * @param {(planeta: object|null) => void} op.aoEscolher
 */
export async function criarCena({ canvas, rotulos, sistema, reduzir, aoEscolher }) {
  const celular = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let densidade = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(densidade);

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(FUNDO);
  const camera = new THREE.PerspectiveCamera(ABERTURA, 1, 0.1, 3000);
  const controles = new OrbitControls(camera, canvas);
  controles.enableDamping = !reduzir;
  controles.dampingFactor = 0.08;
  controles.maxDistance = Math.max(sistema.raioTotal, 20) * 6;
  controles.maxPolarAngle = Math.PI * 0.85;

  // ---------- Objetos ----------
  const esfera = new THREE.SphereGeometry(1, celular ? 40 : 56, celular ? 24 : 36);

  const materialSol = new THREE.ShaderMaterial({ ...shaders.sol, uniforms: { uTempo: { value: 0 } }, transparent: true });
  const grupoSol = new THREE.Group();
  const malhaSol = new THREE.Mesh(esfera, materialSol);
  malhaSol.scale.setScalar(RAIO_SOL);
  malhaSol.renderOrder = 2; // depois do brilho (1), para ele não cortar a esfera vista de perto
  grupoSol.add(malhaSol, criarBrilho());
  cena.add(grupoSol);

  cena.add(criarEstrelas(celular ? 4000 : 9000));

  const orbitas = sistema.orbitas.map((orbita) => {
    const pontos = new THREE.EllipseCurve(0, 0, orbita.raio, orbita.raio).getPoints(200);
    const linha = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pontos).rotateX(Math.PI / 2),
      new THREE.LineBasicMaterial({ color: '#6c84a3', transparent: true, opacity: 0.45 }),
    );
    cena.add(linha);
    const de = formatoDia.format(orbita.de);
    const ate = formatoDia.format(orbita.ate);
    return { ...orbita, linha, rotulo: criarRotulo(de === ate ? ate : `${de} a ${ate}`, 'data') };
  });

  const planetas = sistema.planetas.map(criarPlaneta);
  const porDados = new Map(planetas.map((p) => [p.dados, p]));
  carregarModelos();

  function criarPlaneta(dados) {
    const { repo, raio, extensao } = dados;
    const numero = semente(repo.name);
    const cor = new THREE.Color(corDaLinguagem(repo.language));
    const grupo = new THREE.Group();
    const corpo = new THREE.Mesh(esfera, new THREE.ShaderMaterial({
      ...shaders.planeta,
      uniforms: {
        uCor: { value: cor },
        uSemente: { value: (numero % 97) + 0.37 },
        uTipo: { value: numero % 3 },
      },
    }));
    corpo.scale.setScalar(raio);
    corpo.rotation.z = ((numero % 50) - 25) / 60;
    grupo.add(corpo);

    if (repo.homepage) {
      const anel = new THREE.Mesh(
        new THREE.RingGeometry(raio * 1.4, extensao, 72),
        new THREE.MeshBasicMaterial({
          color: cor.clone().lerp(new THREE.Color('#fff'), 0.4),
          side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false,
        }),
      );
      anel.renderOrder = 3;
      anel.rotation.set(-Math.PI / 2 + 0.35, 0.2, 0);
      grupo.add(anel);
    }
    cena.add(grupo);
    return {
      dados, grupo, corpo, raio, extensao, orbita: dados.orbita, angulo: dados.angulo,
      ativo: true, rotulo: criarRotulo(repo.name, 'planeta'), tela: { x: 0, y: 0, r: 0, z: 0, visivel: false },
    };
  }

  function criarRotulo(texto, classe) {
    const el = document.createElement('span');
    el.className = classe;
    el.textContent = texto;
    rotulos.append(el);
    return { el, largura: el.offsetWidth, altura: el.offsetHeight, visivel: false };
  }

  /** Troca geometrias por .glb conforme MODELOS, em config.js. */
  async function carregarModelos() {
    const pedidos = Object.entries(MODELOS);
    if (!pedidos.length) return;
    cena.add(new THREE.PointLight('#f2fbfd', 3, 0, 0), new THREE.AmbientLight('#6c84a3', 0.7));
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const carregador = new GLTFLoader();
    for (const [nome, url] of pedidos) {
      const planeta = planetas.find((p) => p.dados.repo.name === nome);
      const pai = nome === 'sol' ? grupoSol : planeta?.grupo;
      if (!pai) continue;
      try {
        const modelo = (await carregador.loadAsync(url)).scene;
        const limites = new THREE.Box3().setFromObject(modelo).getBoundingSphere(new THREE.Sphere());
        const escala = (planeta?.raio ?? RAIO_SOL) / limites.radius;
        modelo.scale.multiplyScalar(escala);
        modelo.position.sub(limites.center).multiplyScalar(escala);
        const eixo = new THREE.Group();
        eixo.add(modelo);
        pai.remove(planeta?.corpo ?? malhaSol);
        pai.add(eixo);
        if (planeta) planeta.corpo = eixo;
      } catch (erro) {
        console.warn(`Modelo ${url} não carregou; mantendo a geometria gerada.`, erro);
      }
    }
  }

  // ---------- Câmera ----------
  let area = { x: 0, y: 0, w: 1, h: 1 }; // parte da tela que a interface deixa livre
  let largura = 1;
  let altura = 1;
  let foco = null;
  let mexeu = false;
  let tempoOrbital = 0;
  const ritmo = { valor: reduzir ? 0 : 1 };
  const deslocamento = { x: 0, y: 0 };
  const posFoco = new THREE.Vector3();
  const voo = { t: 1, camera: new THREE.Vector3(), alvo: new THREE.Vector3(), chegada: new THREE.Vector3() };
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  controles.addEventListener('start', () => { mexeu = true; });

  function posicaoGeral(destino) {
    const retrato = area.w < area.h;
    const elevacao = retrato ? 0.95 : 0.55;
    const R = sistema.raioTotal || 20;
    const porLargura = R / ((TAN * area.w) / altura);
    const porAltura = (R * Math.sin(elevacao)) / ((TAN * area.h) / altura);
    // No retrato as bordas podem sair da tela para os planetas não ficarem minúsculos.
    const d = retrato ? Math.max(porLargura * 0.72, porAltura) : Math.max(porLargura, porAltura) * 1.08;
    return destino.set(0, Math.sin(elevacao) * d, Math.cos(elevacao) * d);
  }

  function chegadaNoPlaneta(p, destino) {
    const espaco = Math.min(area.w, area.h) / altura;
    const d = p.extensao / (TAN * 0.5 * espaco);
    // Fica do lado iluminado, de viés, com o sol à direita: atrás do painel, e não do menu.
    destino.copy(p.grupo.position).negate().setY(0).normalize();
    return destino.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -1.05).setY(0.32).normalize().multiplyScalar(d);
  }

  function voar(duracao = 1.6) {
    voo.camera.copy(camera.position);
    voo.alvo.copy(controles.target);
    if (foco) chegadaNoPlaneta(foco, voo.chegada);
    else posicaoGeral(voo.chegada);
    controles.minDistance = foco ? foco.raio * 1.6 : RAIO_SOL * 1.6;
    controles.enabled = false;
    voo.t = 0;
    gsap.to(voo, {
      t: 1, duration: reduzir ? 0 : duracao, ease: 'power3.inOut', overwrite: true,
      onComplete: () => { controles.enabled = true; },
    });
    centralizar(duracao);
  }

  function centralizar(duracao = 0.6) {
    gsap.to(deslocamento, {
      x: largura / 2 - (area.x + area.w / 2),
      y: altura / 2 - (area.y + area.h / 2),
      duration: reduzir ? 0 : duracao, ease: 'power3.inOut', overwrite: true,
    });
  }

  function moverCamera() {
    const alvo = foco ? foco.grupo.position : v2.set(0, 0, 0);
    if (voo.t < 1 || !controles.enabled) {
      controles.target.lerpVectors(voo.alvo, alvo, voo.t);
      camera.position.lerpVectors(voo.camera, v.copy(alvo).add(voo.chegada), voo.t);
      camera.lookAt(controles.target);
    } else {
      if (foco) { // acompanha o planeta na órbita
        v.copy(alvo).sub(posFoco);
        camera.position.add(v);
        controles.target.add(v);
      }
      controles.update();
    }
    if (foco) posFoco.copy(alvo);
    camera.setViewOffset(largura, altura, deslocamento.x, deslocamento.y, largura, altura);
  }

  function ajustarTamanho() {
    largura = canvas.clientWidth || 1;
    altura = canvas.clientHeight || 1;
    camera.aspect = largura / altura;
    renderer.setSize(largura, altura, false);
  }

  // ---------- Rótulos ----------
  let sobre = null;
  let proximaTriagem = 0;

  function projetar(objeto, raio, saida) {
    v.copy(objeto).applyMatrix4(camera.matrixWorldInverse);
    const z = -v.z;
    v.applyMatrix4(camera.projectionMatrix);
    saida.x = (v.x * 0.5 + 0.5) * largura;
    saida.y = (-v.y * 0.5 + 0.5) * altura;
    saida.z = z;
    saida.r = (raio / z / TAN) * (altura / 2);
    saida.visivel = z > 0.1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
  }

  /** Decide a cada 0,3 s quais rótulos cabem sem se sobrepor. */
  function triar() {
    const ocupados = [];
    const cabe = (rotulo, x, y) => {
      const caixa = [x - rotulo.largura / 2 - 6, y - 2, x + rotulo.largura / 2 + 6, y + rotulo.altura + 2];
      if (caixa[0] < area.x || caixa[2] > area.x + area.w || caixa[1] < area.y || caixa[3] > area.y + area.h) return false;
      if (ocupados.some((o) => caixa[0] < o[2] && caixa[2] > o[0] && caixa[1] < o[3] && caixa[3] > o[1])) return false;
      ocupados.push(caixa);
      return true;
    };
    if (foco) {
      const { x, y, r } = foco.tela;
      ocupados.push([x - r, y - r, x + r, y + r]);
    }
    for (const o of orbitas) {
      o.rotulo.visivel = !foco && o.tela.visivel && o.linha.visible && cabe(o.rotulo, o.tela.x, o.tela.y + 3);
      o.rotulo.el.classList.toggle('visivel', o.rotulo.visivel);
    }
    const fila = [...planetas].sort((a, b) => (b === sobre) - (a === sobre) || b.tela.r - a.tela.r);
    for (const p of fila) {
      const { x, y, r, visivel } = p.tela;
      const quer = p.ativo && visivel && p !== foco && (p === sobre || r > 4);
      p.rotulo.visivel = quer && cabe(p.rotulo, x, y + r + 4);
      p.rotulo.el.classList.toggle('visivel', p.rotulo.visivel);
    }
  }

  function posicionarRotulos(agora) {
    // A data fica no ponto da órbita mais próximo da câmera.
    const giro = Math.atan2(camera.position.x, camera.position.z);
    for (const p of planetas) projetar(p.grupo.position, p.extensao, p.tela);
    for (const o of orbitas) {
      o.tela ??= {};
      projetar(v2.set(Math.sin(giro) * o.raio, 0, Math.cos(giro) * o.raio), 0, o.tela);
    }
    if (agora > proximaTriagem) {
      triar();
      proximaTriagem = agora + 300;
    }
    for (const { rotulo, tela } of [...planetas, ...orbitas]) {
      if (!rotulo.visivel) continue;
      const y = tela.y + tela.r + 4;
      rotulo.el.style.transform = `translate(${(tela.x - rotulo.largura / 2).toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  // ---------- Mouse e toque ----------
  // Seleção em pixels, e não por raycast: dá uma área de toque mínima até para planetas pequenos.
  function planetaEm(x, y, folga) {
    let melhor = null;
    let nota = Infinity;
    for (const p of planetas) {
      if (!p.ativo || !p.tela.visivel) continue;
      const d = Math.hypot(p.tela.x - x, p.tela.y - y);
      if (d > Math.max(p.tela.r, folga)) continue;
      const n = d <= p.tela.r ? p.tela.z - 1e6 : d; // dentro do disco ganha o mais próximo da câmera
      if (n < nota) { nota = n; melhor = p; }
    }
    return melhor;
  }

  const inicio = { x: 0, y: 0, valido: false };
  const local = (e) => {
    const caixa = canvas.getBoundingClientRect();
    return [e.clientX - caixa.left, e.clientY - caixa.top];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(e);
    Object.assign(inicio, { x, y, valido: e.isPrimary && e.button === 0 });
    if (!e.isPrimary) inicio.valido = false; // segundo dedo: é pinça, não toque
  });
  canvas.addEventListener('pointerup', (e) => {
    const [x, y] = local(e);
    if (!inicio.valido || Math.hypot(x - inicio.x, y - inicio.y) > 8) return;
    inicio.valido = false;
    const p = planetaEm(x, y, e.pointerType === 'mouse' ? 10 : 24);
    if (p && p !== foco) aoEscolher(p.dados);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    const antes = sobre;
    sobre = planetaEm(...local(e), 10);
    if (sobre !== antes) {
      proximaTriagem = 0;
      canvas.style.cursor = sobre ? 'pointer' : '';
    }
  });
  canvas.addEventListener('pointerleave', () => { sobre = null; });

  // ---------- Laço ----------
  let anterior = 0;
  let quadros = 0;
  let soma = 0;

  function quadro(agora) {
    const bruto = agora - anterior;
    const dt = Math.min(bruto / 1000, 0.05);
    anterior = agora;

    // Se o aparelho não acompanha, reduz a resolução em passos até 1.
    if (bruto < 500) { quadros++; soma += bruto; }
    if (quadros === 90) {
      if (soma / quadros > 28 && densidade > 1) {
        densidade = Math.max(1, densidade - 0.5);
        renderer.setPixelRatio(densidade);
        ajustarTamanho();
      }
      quadros = soma = 0;
    }

    tempoOrbital += dt * ritmo.valor;
    materialSol.uniforms.uTempo.value = tempoOrbital;
    for (const p of planetas) {
      const a = p.angulo + tempoOrbital * p.orbita.velocidade;
      p.grupo.position.set(Math.cos(a) * p.orbita.raio, 0, -Math.sin(a) * p.orbita.raio);
      p.corpo.rotation.y = tempoOrbital * 0.15 + p.angulo;
      p.grupo.visible = p.grupo.scale.x > 0.01;
    }
    moverCamera();
    camera.updateMatrixWorld();
    posicionarRotulos(agora);
    renderer.render(cena, camera);
  }

  const api = {
    focar(dados) {
      foco = dados ? porDados.get(dados) : null;
      sobre = null;
      proximaTriagem = 0;
      if (foco) posFoco.copy(foco.grupo.position);
      else mexeu = false;
      voar();
    },
    filtrar(dadosVisiveis) {
      const conjunto = new Set(dadosVisiveis);
      for (const p of planetas) {
        const ativo = conjunto.has(p.dados);
        if (ativo === p.ativo) continue;
        p.ativo = ativo;
        const s = ativo ? 1 : 0.001;
        gsap.to(p.grupo.scale, { x: s, y: s, z: s, duration: reduzir ? 0 : 0.5, ease: 'power2.out', overwrite: true });
      }
      const usadas = new Set(planetas.filter((p) => p.ativo).map((p) => p.orbita));
      sistema.orbitas.forEach((o, i) => { orbitas[i].linha.visible = usadas.has(o); });
      proximaTriagem = 0;
    },
    animar(ligado) {
      gsap.to(ritmo, { valor: ligado ? 1 : 0, duration: reduzir ? 0 : 0.6, overwrite: true });
    },
    zoom(fator) {
      if (!controles.enabled) return;
      mexeu = true;
      v.copy(camera.position).sub(controles.target);
      v.setLength(THREE.MathUtils.clamp(v.length() * fator, controles.minDistance, controles.maxDistance));
      camera.position.copy(controles.target).add(v);
    },
    /** Informa a área livre da tela. A visão geral se reenquadra enquanto a pessoa não mexer na câmera. */
    definirArea(nova) {
      area = nova;
      ajustarTamanho();
      if (!foco && !mexeu && controles.enabled) voar(0.8);
      else centralizar();
    },
    entrar() {
      posicaoGeral(camera.position);
      camera.position.multiplyScalar(reduzir ? 1 : 1.9);
      camera.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, reduzir ? 0 : -0.7);
      voar(2.4);
      renderer.setAnimationLoop(quadro);
    },
  };

  ajustarTamanho();
  await renderer.compileAsync(cena, camera);
  return api;
}

function criarBrilho() {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 256;
  const ctx = tela.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0.0, 'rgba(210,240,246,.8)');
  g.addColorStop(0.32, 'rgba(181,227,234,.32)');
  g.addColorStop(0.6, 'rgba(108,132,163,.1)');
  g.addColorStop(1.0, 'rgba(108,132,163,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  const brilho = new THREE.Sprite(new THREE.SpriteMaterial({
    map: textura, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  brilho.renderOrder = 1;
  brilho.scale.setScalar(RAIO_SOL * 5);
  return brilho;
}

/** Metade espalhada pelo céu, metade em uma faixa inclinada, como a Via Láctea. */
function criarEstrelas(total) {
  const disco = document.createElement('canvas');
  disco.width = disco.height = 16;
  const ctx = disco.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.arc(8, 8, 7, 0, Math.PI * 2);
  ctx.fill();
  const redondo = new THREE.CanvasTexture(disco);

  const grupo = new THREE.Group();
  const cores = ['#ffffff', '#b5e3ea', '#eef2f6', '#6c84a3'].map((c) => new THREE.Color(c));
  const camada = (quantidade, tamanho) => {
    const pos = new Float32Array(quantidade * 3);
    const cor = new Float32Array(quantidade * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < quantidade; i++) {
      p.randomDirection();
      if (i % 2) p.setY(p.y * 0.3 * Math.random()).normalize();
      p.applyAxisAngle(THREE.Object3D.DEFAULT_UP, 0.5).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.9);
      p.multiplyScalar(1200).toArray(pos, i * 3);
      cores[i % cores.length].clone().multiplyScalar(0.25 + 0.75 * Math.random() ** 2).toArray(cor, i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({
      size: tamanho, sizeAttenuation: false, vertexColors: true, depthWrite: false, map: redondo, transparent: true,
    }));
  };
  grupo.add(camada(Math.round(total * 0.88), 1.6), camada(Math.round(total * 0.12), 2.8));
  return grupo;
}
