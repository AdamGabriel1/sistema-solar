// Regras do sistema solar, sem Three.js nem DOM, para poderem ser testadas no Node.

export const RAIO_SOL = 4.5;
const MAX_ORBITAS = 10;
const DIA = 86400000;

/** Raio do planeta. A potência 0,2 comprime a escala: de 4 KB a 100 MB tudo continua visível. */
export const raioPlaneta = (kb) => Math.min(3.2, Math.max(0.35, 0.28 * kb ** 0.2));

const inicioDoDia = (iso) => new Date(iso).setHours(0, 0, 0, 0);

/** Agrupa por dia. Com dias demais, junta os mais próximos entre si até caber em MAX_ORBITAS. */
export function agruparPorData(repos) {
  const grupos = [];
  const ordenados = [...repos].sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at));
  for (const repo of ordenados) {
    const dia = inicioDoDia(repo.pushed_at);
    const ultimo = grupos.at(-1);
    if (ultimo?.ate === dia) ultimo.repos.push(repo);
    else grupos.push({ ate: dia, de: dia, repos: [repo] });
  }
  while (grupos.length > MAX_ORBITAS) {
    let menor = 1;
    for (let i = 2; i < grupos.length; i++) {
      const vao = (k) => grupos[k - 1].de - grupos[k].ate;
      if (vao(i) <= vao(menor)) menor = i;
    }
    const [antigo] = grupos.splice(menor, 1);
    grupos[menor - 1].de = antigo.de;
    grupos[menor - 1].repos.push(...antigo.repos);
  }
  return grupos;
}

/** Calcula órbitas e planetas: mais recente perto do sol, mais antigo longe. */
export function montarSistema(repos) {
  const planetas = [];
  const orbitas = [];
  let borda = RAIO_SOL + 2;
  let diaAnterior = null;

  for (const grupo of agruparPorData(repos)) {
    const itens = grupo.repos.map((repo) => {
      const raio = raioPlaneta(repo.size);
      return { repo, raio, extensao: repo.homepage ? raio * 2 : raio }; // com site publicado, tem anel
    });
    const maior = Math.max(...itens.map((i) => i.extensao));
    const volta = itens.reduce((soma, i) => soma + i.extensao * 2 + 1.4, 0);
    const dias = diaAnterior === null ? 0 : (diaAnterior - grupo.ate) / DIA;
    const raio = Math.max(borda + 0.8 + Math.log2(1 + dias) + maior, volta / (2 * Math.PI));
    const orbita = { raio, de: grupo.de, ate: grupo.ate, velocidade: 2.2 * raio ** -1.5 };

    // Cada planeta ocupa um arco proporcional ao próprio tamanho, então nunca há colisão.
    let angulo = orbitas.length * 2.4;
    for (const item of itens) {
      const meioArco = ((item.extensao * 2 + 1.4) / volta) * Math.PI;
      angulo += meioArco;
      planetas.push({ ...item, orbita, angulo });
      angulo += meioArco;
    }
    orbitas.push(orbita);
    borda = raio + maior;
    diaAnterior = grupo.de;
  }
  return { planetas, orbitas, raioTotal: borda };
}

const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Todas as palavras da busca precisam aparecer no nome, na descrição ou na linguagem. */
export function filtrar(planetas, busca, linguagem) {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  return planetas.filter(({ repo }) => {
    if (linguagem && repo.language !== linguagem) return false;
    const texto = semAcento(`${repo.name} ${repo.description} ${repo.language}`);
    return termos.every((t) => texto.includes(t));
  });
}
