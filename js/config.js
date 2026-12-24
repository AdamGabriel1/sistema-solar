export const USUARIO = 'AdamGabriel1';
export const NOME = 'Adam Gabriel';

// A API pública do GitHub aceita 60 pedidos por hora por IP. O cache evita gastar esse limite.
export const CACHE_MS = 60 * 60 * 1000;

export const CORES = {
  OFS: '#9d6bff',
  Go: '#35c4e8',
  Rust: '#c98a5e',
  Shell: '#8fdc5a',
  Python: '#f2cf4a',
  TypeScript: '#4a7dff',
  JavaScript: '#f59a23',
  HTML: '#f2545b',
  CSS: '#e56bd0',
  'C#': '#2fb36f',
  C: '#9aa7b8',
  Kotlin: '#ff9ecb',
  Nix: '#a9c4ff',
  Outros: '#cdc8b8',
};

/** Número estável por nome: o mesmo repositório tem sempre a mesma aparência. */
export const semente = (nome) => [...nome].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7);

export const corDaLinguagem = (linguagem) =>
  CORES[linguagem] ?? `hsl(${semente(linguagem) % 360} 65% 65%)`;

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
