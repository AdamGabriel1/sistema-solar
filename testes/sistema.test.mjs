import test from 'node:test';
import assert from 'node:assert/strict';
import { montarSistema, agruparPorData, raioPlaneta, filtrar } from '../js/sistema.js';
import { normalizar } from '../js/dados.js';
import { RESERVA } from '../js/reserva.js';

const repo = (i, dias) => ({
  name: `r${i}`, description: '', language: 'Go', size: 10 * i, homepage: null,
  pushed_at: new Date(Date.UTC(2026, 0, 1) - dias * 86400000).toISOString(),
});

test('tamanho do planeta cresce com o tamanho do repositório', () => {
  assert.ok(raioPlaneta(4) < raioPlaneta(200) && raioPlaneta(200) < raioPlaneta(100782));
  assert.ok(raioPlaneta(0) > 0);
});

test('mais recente fica mais perto do sol e nada colide', () => {
  const { planetas } = montarSistema(normalizar(RESERVA));
  assert.equal(planetas.length, RESERVA.length);
  for (let i = 1; i < planetas.length; i++) {
    assert.ok(planetas[i - 1].orbita.raio <= planetas[i].orbita.raio);
  }
  for (const a of planetas) for (const b of planetas) {
    if (a === b) continue;
    const mesma = a.orbita === b.orbita;
    const dist = mesma
      ? 2 * a.orbita.raio * Math.abs(Math.sin((a.angulo - b.angulo) / 2))
      : Math.abs(a.orbita.raio - b.orbita.raio);
    assert.ok(dist > a.extensao + b.extensao - 1e-6, `${a.repo.name} x ${b.repo.name}`);
  }
});

test('limita o número de órbitas sem perder repositórios nem a ordem', () => {
  const grupos = agruparPorData(Array.from({ length: 60 }, (_, i) => repo(i, i * i)));
  assert.equal(grupos.length, 10);
  assert.equal(grupos.flatMap((g) => g.repos).length, 60);
  for (let i = 1; i < 10; i++) assert.ok(grupos[i - 1].de > grupos[i].ate);
});

test('lista vazia não quebra', () => {
  assert.deepEqual(montarSistema([]).planetas, []);
});

test('busca ignora acento e combina com linguagem', () => {
  const { planetas } = montarSistema(normalizar(RESERVA));
  assert.ok(filtrar(planetas, 'historico', null).some((p) => p.repo.name === 'apiscope'));
  assert.ok(filtrar(planetas, '', 'Rust').every((p) => p.repo.language === 'Rust'));
  assert.equal(filtrar(planetas, 'xyz-nao-existe', null).length, 0);
});

test('normalizar descarta URL perigosa e item inválido', () => {
  const [r, ...resto] = normalizar([
    { name: 'a', pushed_at: '2026-01-01T00:00:00Z', homepage: 'javascript:alert(1)', html_url: 'javascript:1' },
    { name: 'sem-data' }, null,
  ]);
  assert.equal(r.homepage, null);
  assert.equal(r.html_url, 'https://github.com/AdamGabriel1/a');
  assert.equal(resto.length, 0);
});

test('repositórios da OFS ganham categoria própria', () => {
  const de = (name, description = '') => normalizar([{ name, description, language: 'Shell', pushed_at: '2026-01-01T00:00:00Z' }])[0].language;
  for (const nome of ['ofs-libs', 'blog-ofs', 'ofsplay', 'ofsweb', 'Obsidian-Fault-Script']) assert.equal(de(nome), 'OFS', nome);
  assert.equal(de('outro', 'Escrito em OFS'), 'OFS');
  assert.equal(de('rsh', 'Shell em Rust'), 'Shell');
});
