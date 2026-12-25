export const USUARIO = 'AdamGabriel1';
export const NOME = 'Adam Gabriel';

// A API pública do GitHub aceita 60 pedidos por hora por IP. O cache evita gastar esse limite.
export const CACHE_MS = 60 * 60 * 1000;

// Só tons frios, da paleta do portfólio. O nome da linguagem aparece no filtro e no painel.
export const CORES = {
  OFS: '#a78bfa',
  Go: '#b5e3ea',
  Rust: '#8fa3bd',
  Shell: '#7ccbb9',
  Python: '#f2fbfd',
  TypeScript: '#5b8def',
  JavaScript: '#7fc4f0',
  HTML: '#8f86e0',
  CSS: '#c9b4ec',
  'C#': '#3f9f97',
  C: '#6f7b8c',
  Kotlin: '#d6c6f5',
  Nix: '#a9c4ff',
  Outros: '#4f6786',
};

/** Número estável por nome: o mesmo repositório tem sempre a mesma aparência. */
export const semente = (nome) => [...nome].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7);

export const corDaLinguagem = (linguagem) =>
  CORES[linguagem] ?? `hsl(${180 + semente(linguagem) % 90} 45% 68%)`;

/*
 * TROCA POR MODELOS .glb
 * Coloque o arquivo em modelos/ e associe ao nome do repositório.
 * O modelo é centralizado e redimensionado para o raio do planeta.
 * Se o arquivo falhar, o planeta gerado em código continua no lugar.
 *
 * Exemplo: { minidb: 'modelos/minidb.glb' }
 * A chave especial "sol" troca a estrela central.
 */
export const MODELOS = {};
