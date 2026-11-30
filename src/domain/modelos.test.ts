import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarModelos, juntarFotos, ordenarModelos, resumoDoModelo, type FeitoDoModelo } from './modelos.ts';

const feito = (parte: Partial<FeitoDoModelo>): FeitoDoModelo => ({
  modeloId: 'm1',
  quantidade: 1,
  minutos: 0,
  valorCentavos: 0,
  concluido: true,
  quando: 0,
  horaReal: null,
  ...parte
});

test('resumo do modelo: vezes, tempo por peça, último valor e hora média', () => {
  const r = resumoDoModelo('m1', [
    feito({ minutos: 600, quantidade: 2, valorCentavos: 24000, quando: 3, horaReal: 1500 }),
    feito({ minutos: 360, valorCentavos: 11000, quando: 2, horaReal: 900 }),
    feito({ minutos: 100, concluido: false, quando: 4 }),
    feito({ modeloId: 'outro', minutos: 999, quando: 9 })
  ]);
  assert.equal(r.vezes, 3);
  assert.equal(r.pecas, 4);
  assert.equal(r.minutosPorPeca, Math.round((300 + 360) / 2), 'só projetos concluídos contam no tempo');
  assert.equal(r.ultimoValorPorPeca, 12000, 'o mais recente com valor, dividido pelas peças');
  assert.equal(r.horaMedia, 1200);
  assert.equal(r.ultimaEm, 4);
});

test('modelo nunca feito', () => {
  assert.deepEqual(resumoDoModelo('m1', []), { vezes: 0, pecas: 0, minutosPorPeca: null, ultimoValorPorPeca: null, horaMedia: null, ultimaEm: null });
});

test('busca sem acento e por tipo', () => {
  const ms = [
    { nome: 'Boneca bailarina', tipo: 'Amigurumi' },
    { nome: 'Cachecol', tipo: 'Roupa' }
  ];
  assert.deepEqual(
    buscarModelos(ms, 'BAILÁRINA').map((m) => m.nome),
    ['Boneca bailarina']
  );
  assert.deepEqual(
    buscarModelos(ms, 'roupa').map((m) => m.nome),
    ['Cachecol']
  );
  assert.equal(buscarModelos(ms, '  ').length, 2);
});

test('ordena pelos usados mais recentemente', () => {
  const ms = [
    { id: 'a', criadoEm: 10 },
    { id: 'b', criadoEm: 1 }
  ];
  const resumos = new Map([['b', { ...resumoDoModelo('x', []), ultimaEm: 50 }]]);
  assert.deepEqual(
    ordenarModelos(ms, resumos).map((m) => m.id),
    ['b', 'a']
  );
});

test('fotos de referência: no máximo 15, sem repetir', () => {
  const atuais = Array.from({ length: 13 }, (_, i) => `f${i}`);
  const r = juntarFotos(atuais, ['f0', 'n1', 'n2', 'n3']);
  assert.equal(r.fotos.length, 15);
  assert.deepEqual(r.fotos.slice(-2), ['n1', 'n2']);
  assert.equal(r.sobraram, 1);
});
