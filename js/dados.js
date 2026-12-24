import { USUARIO, CACHE_MS } from './config.js';

const CHAVE = `sistema-solar:${USUARIO}`;

// O GitHub não conhece a OFS e classifica esses repositórios como Shell, HTML etc.
// Vale o nome (ofs-x, x-ofs, ofsplay) ou a sigla/nome da linguagem na descrição.
const DA_OFS = /(^|-)ofs|obsidian[- ]fault/i;
const eDaOfs = (r) => DA_OFS.test(r.name) || /\bofs\b|obsidian fault/i.test(r.description ?? '');

const urlSegura = (valor) => (/^https?:\/\//i.test(valor ?? '') ? valor : null);

/** Converte a resposta da API (ou do cache) para o formato do app e descarta itens inválidos. */
export function normalizar(lista) {
  if (!Array.isArray(lista)) throw new Error('Formato inesperado');
  return lista
    .filter((r) => r && typeof r.name === 'string' && !Number.isNaN(Date.parse(r.pushed_at)))
    .map((r) => ({
      name: r.name,
      description: typeof r.description === 'string' ? r.description.trim() : '',
      html_url: `https://github.com/${USUARIO}/${encodeURIComponent(r.name)}`,
      homepage: urlSegura(r.homepage),
      language: eDaOfs(r) ? 'OFS' : typeof r.language === 'string' ? r.language : 'Outros',
      size: Math.max(0, Number(r.size) || 0),
      pushed_at: r.pushed_at,
      fork: r.fork === true,
    }));
}

function lerCache() {
  try {
    const { quando, repos } = JSON.parse(localStorage.getItem(CHAVE));
    return { quando: Number(quando) || 0, repos: normalizar(repos) };
  } catch {
    return null;
  }
}

function gravarCache(repos) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ quando: Date.now(), repos }));
  } catch {
    // Armazenamento cheio ou bloqueado: o site funciona sem cache.
  }
}

async function buscarNaApi() {
  const todos = [];
  for (let pagina = 1; ; pagina++) {
    const resposta = await fetch(
      `https://api.github.com/users/${USUARIO}/repos?per_page=100&sort=pushed&page=${pagina}`,
      { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000) },
    );
    if (!resposta.ok) throw new Error(`GitHub respondeu ${resposta.status}`);
    const lote = await resposta.json();
    todos.push(...normalizar(lote));
    if (lote.length < 100) return todos;
  }
}

/**
 * Ordem: cache recente, API, cache antigo, dados de reserva.
 * @returns {Promise<{repos: object[], origem: 'api'|'cache'|'cache-antigo'|'reserva', quando: number}>}
 */
export async function carregarRepos({ forcar = false } = {}) {
  const cache = lerCache();
  if (!forcar && cache && Date.now() - cache.quando < CACHE_MS) {
    return { ...cache, origem: 'cache' };
  }
  try {
    const repos = await buscarNaApi();
    gravarCache(repos);
    return { repos, origem: 'api', quando: Date.now() };
  } catch (erro) {
    console.warn('API do GitHub indisponível:', erro.message);
    if (cache) return { ...cache, origem: 'cache-antigo' };
    const { RESERVA, RESERVA_DATA } = await import('./reserva.js');
    return { repos: normalizar(RESERVA), origem: 'reserva', quando: Date.parse(RESERVA_DATA) };
  }
}
