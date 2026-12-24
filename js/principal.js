import { USUARIO, NOME, corDaLinguagem } from './config.js';
import { carregarRepos } from './dados.js';
import { montarSistema, filtrar } from './sistema.js';

const $ = (id) => document.getElementById(id);
const canvas = $('cena');
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const estreita = matchMedia('(max-width: 599px), (max-width: 859px) and (orientation: portrait)');

const estado = { linguagem: null, escolhido: null, animando: !reduzir, listaAberta: false };
let cena = null;
let sistema = null;
let visiveis = [];

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const dataLonga = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

const tamanho = (kb) => (kb < 1024 ? `${numero.format(kb)} KB` : `${numero.format(kb / 1024)} MB`);
const plural = (n) => `${n} ${n === 1 ? 'repositório' : 'repositórios'}`;

function progresso(valor, texto) {
  $('carregando-barra').value = valor;
  $('carregando-texto').textContent = texto;
}

function ponto(linguagem) {
  const el = document.createElement('i');
  el.className = 'ponto';
  el.style.background = corDaLinguagem(linguagem);
  return el;
}

function textoOrigem({ origem, quando }) {
  const minutos = Math.round((quando - Date.now()) / 60000);
  const ha = Math.abs(minutos) < 60 ? relativo.format(minutos, 'minute')
    : Math.abs(minutos) < 2880 ? relativo.format(Math.round(minutos / 60), 'hour')
      : relativo.format(Math.round(minutos / 1440), 'day');
  return {
    api: 'Dados do GitHub, de agora.',
    cache: `Dados do GitHub, salvos ${ha}.`,
    'cache-antigo': `O GitHub não respondeu. Usando dados salvos ${ha}.`,
    reserva: `O GitHub não respondeu. Usando a cópia de ${dataLonga.format(quando)}.`,
  }[origem];
}

// ---------- Busca, filtro e lista ----------
function montarLinguagens() {
  const contagem = new Map();
  for (const { repo } of sistema.planetas) contagem.set(repo.language, (contagem.get(repo.language) ?? 0) + 1);
  const opcoes = [...contagem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const criar = (rotulo, total, valor) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    if (valor) botao.append(ponto(valor));
    const n = document.createElement('span');
    n.textContent = total;
    botao.append(`${rotulo} `, n);
    botao.setAttribute('aria-pressed', String(estado.linguagem === valor));
    botao.addEventListener('click', () => {
      estado.linguagem = valor;
      for (const b of $('linguagens').children) b.setAttribute('aria-pressed', String(b === botao));
      aplicarFiltro();
    });
    return botao;
  };
  $('linguagens').replaceChildren(
    criar('Todas', sistema.planetas.length, null),
    ...opcoes.map(([linguagem, total]) => criar(linguagem, total, linguagem)),
  );
}

function aplicarFiltro() {
  visiveis = filtrar(sistema.planetas, $('busca').value, estado.linguagem);
  cena?.filtrar(visiveis);
  if (estado.escolhido && !visiveis.includes(estado.escolhido)) escolher(null);

  $('contagem').textContent = visiveis.length
    ? plural(visiveis.length)
    : 'Nenhum repositório encontrado. Tente outra palavra ou outra linguagem.';
  $('limpar').hidden = !$('busca').value && !estado.linguagem;
  $('lista').replaceChildren(...visiveis.map((p) => {
    const item = document.createElement('li');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.append(ponto(p.repo.language), p.repo.name);
    if (p === estado.escolhido) botao.setAttribute('aria-current', 'true');
    botao.addEventListener('click', () => {
      if (cena) abrirLista(false);
      escolher(p);
      $('painel-nome').focus({ preventScroll: true });
    });
    item.append(botao);
    return item;
  }));
  if (!visiveis.length) abrirLista(true);
}

function abrirLista(aberta) {
  estado.listaAberta = aberta || !cena; // sem 3D a lista é o conteúdo principal
  $('lista-area').hidden = !estado.listaAberta;
  $('abrir-lista').setAttribute('aria-expanded', String(estado.listaAberta));
  document.body.classList.toggle('lista-aberta', estado.listaAberta);
}

// ---------- Painel ----------
function escolher(planeta) {
  if (planeta === estado.escolhido) return;
  estado.escolhido = planeta;
  $('painel').hidden = !planeta;
  document.body.classList.toggle('com-painel', Boolean(planeta));
  if (planeta) {
    const { repo } = planeta;
    $('painel-nome').textContent = repo.name;
    $('painel-descricao').textContent = repo.description || 'Este repositório não tem descrição.';
    const linhas = [
      ['Linguagem', repo.language === 'Outros' ? 'Não informada' : repo.language],
      ['Atualizado', dataLonga.format(Date.parse(repo.pushed_at))],
      ['Tamanho', tamanho(repo.size)],
      ...(repo.fork ? [['Origem', 'Fork']] : []),
    ];
    $('painel-dados').replaceChildren(...linhas.flatMap(([termo, valor]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = termo;
      if (termo === 'Linguagem') dd.append(ponto(repo.language));
      dd.append(valor);
      return [dt, dd];
    }));
    $('painel-github').href = repo.html_url;
    $('painel-site').hidden = !repo.homepage;
    if (repo.homepage) $('painel-site').href = repo.homepage;
    else $('painel-site').removeAttribute('href');
    $('painel').scrollTop = 0;
    $('anuncio').textContent = `${repo.name}. ${repo.description}`;
  } else {
    $('anuncio').textContent = 'Visão geral';
  }
  cena?.focar(planeta);
  medirArea();
}

function vizinho(passo) {
  if (!visiveis.length) return;
  const atual = visiveis.indexOf(estado.escolhido);
  const indice = atual < 0 ? (passo > 0 ? 0 : visiveis.length - 1) : atual + passo;
  escolher(visiveis[(indice + visiveis.length) % visiveis.length]);
}

function voltar() {
  const foco = $('painel').contains(document.activeElement);
  escolher(null);
  if (foco && cena) canvas.focus({ preventScroll: true });
}

function alternarOrbitas() {
  estado.animando = !estado.animando;
  cena?.animar(estado.animando);
  $('pausar').textContent = estado.animando ? 'Pausar órbitas' : 'Animar órbitas';
}

// ---------- Layout ----------
/** Mede o que a interface cobre, para o planeta ficar centralizado no espaço que sobra. */
function medirArea() {
  if (!cena) return;
  const topo = $('topo').getBoundingClientRect();
  const painel = $('painel').getBoundingClientRect(); // zeros quando oculto
  const rodape = $('rodape').getBoundingClientRect();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (estreita.matches) {
    const inicio = $('linguagens').getBoundingClientRect().bottom;
    const fim = painel.height ? painel.top : rodape.top;
    cena.definirArea({ x: 0, y: inicio, w, h: Math.max(80, fim - inicio) });
  } else {
    const fim = painel.width ? painel.left : w;
    cena.definirArea({ x: topo.right, y: 0, w: Math.max(80, fim - topo.right), h: rodape.top });
  }
}

function ligarEventos() {
  $('busca').addEventListener('input', () => {
    if ($('busca').value) abrirLista(true);
    aplicarFiltro();
  });
  $('busca').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && visiveis.length) $('lista').querySelector('button').click();
  });
  $('abrir-lista').addEventListener('click', () => abrirLista(!estado.listaAberta));
  $('limpar').addEventListener('click', () => {
    $('busca').value = '';
    $('linguagens').firstElementChild.click();
    $('busca').focus();
  });
  $('fechar').addEventListener('click', voltar);
  $('anterior').addEventListener('click', () => vizinho(-1));
  $('proximo').addEventListener('click', () => vizinho(1));
  $('pausar').addEventListener('click', alternarOrbitas);
  $('geral').addEventListener('click', () => {
    if (estado.escolhido) escolher(null);
    else cena?.focar(null);
  });

  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const acao = {
      ArrowRight: () => vizinho(1),
      ArrowLeft: () => vizinho(-1),
      '+': () => cena?.zoom(0.85),
      '=': () => cena?.zoom(0.85),
      '-': () => cena?.zoom(1.18),
      ' ': alternarOrbitas,
      Enter: () => estado.escolhido && $('painel-nome').focus(),
    }[e.key];
    if (acao) { e.preventDefault(); acao(); }
  });
  addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== $('busca')) {
      e.preventDefault();
      $('busca').focus();
    } else if (e.key === 'Escape') {
      if (estado.listaAberta && cena) abrirLista(false);
      else if (estado.escolhido) voltar();
    }
  });
  new ResizeObserver(medirArea).observe(canvas);
}

// ---------- Início ----------
function temWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

function modoSem3d(mensagem) {
  cena = null;
  document.body.classList.add('sem-3d');
  $('aviso-3d').textContent = mensagem;
  $('aviso-3d').hidden = false;
  $('fechar').setAttribute('aria-label', 'Fechar');
  abrirLista(true);
}

async function carregarDados(opcoes) {
  const dados = await carregarRepos(opcoes);
  sistema = montarSistema(dados.repos);
  $('resumo').textContent = sistema.planetas.length
    ? `${plural(sistema.planetas.length)} em órbita. Os mais recentes ficam perto do sol.`
    : 'Nenhum repositório público por enquanto.';
  $('origem-texto').textContent = textoOrigem(dados);
}

async function iniciar() {
  $('nome').textContent = NOME;
  $('nome').href = `https://github.com/${USUARIO}`;
  $('pausar').textContent = estado.animando ? 'Pausar órbitas' : 'Animar órbitas';

  progresso(15, 'Buscando repositórios');
  await carregarDados();

  if (temWebGL()) {
    try {
      progresso(50, 'Carregando o 3D');
      const modulo = await import('./cena.js');
      progresso(80, 'Montando o sistema solar');
      cena = await modulo.criarCena({ canvas, rotulos: $('rotulos'), sistema, reduzir, aoEscolher: escolher });
    } catch (erro) {
      console.error(erro);
      modoSem3d('O 3D não carregou. Verifique a conexão e recarregue a página. Os repositórios estão na lista abaixo.');
    }
  } else {
    modoSem3d('Seu navegador está sem WebGL 2, então o sistema solar não aparece. Ative a aceleração por hardware ou use outro navegador. Os repositórios estão na lista abaixo.');
  }

  montarLinguagens();
  ligarEventos();
  aplicarFiltro();
  $('atualizar').addEventListener('click', async () => {
    $('atualizar').disabled = true;
    $('origem-texto').textContent = 'Buscando no GitHub.';
    await carregarRepos({ forcar: true });
    location.reload(); // remonta a cena a partir do cache que acabou de ser gravado
  });
  canvas.addEventListener('webglcontextlost', () => {
    modoSem3d('O navegador interrompeu o 3D para liberar memória. Recarregue a página para voltar ao sistema solar.');
  });

  progresso(100, 'Pronto');
  document.fonts.ready.then(medirArea);
  medirArea();
  cena?.entrar();
  $('carregando').classList.add('fim');
  setTimeout(() => $('carregando').remove(), 700);
}

iniciar().catch((erro) => {
  console.error(erro);
  progresso(0, 'Não foi possível abrir o portfólio. Recarregue a página para tentar de novo.');
});
