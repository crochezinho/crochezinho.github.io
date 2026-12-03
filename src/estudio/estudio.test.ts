import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anguloPara, caixaGirada, contem, elementoEm, encaixar, grudar, redimensionar, zoomParaCaber } from './geometria.ts';
import { desfazer, historicoVazio, refazer, registrar } from './historico.ts';
import { quebrarLinhas } from './texto.ts';
import type { ElementoForma } from './tipos.ts';

const forma = (p: Partial<ElementoForma>): ElementoForma => ({
  id: 'f',
  tipo: 'forma',
  forma: 'retangulo',
  x: 0,
  y: 0,
  w: 100,
  h: 50,
  rot: 0,
  opacidade: 1,
  preenchimento: '#000',
  borda: null,
  espessuraBorda: 0,
  raio: 0,
  ...p
});
const perto = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('quebra o texto pela largura (1 letra = 10 px)', () => {
  const medir = (s: string) => s.length * 10;
  assert.deepEqual(quebrarLinhas('oi tudo bem', 70, medir), ['oi tudo', 'bem']);
  assert.deepEqual(quebrarLinhas('linha um\nlinha dois', 1000, medir), ['linha um', 'linha dois']);
  assert.deepEqual(quebrarLinhas('abcdefghij', 40, medir), ['abcd', 'efgh', 'ij'], 'palavra maior que a largura é partida');
  assert.deepEqual(quebrarLinhas('oi abcdefghij', 40, medir), ['oi', 'abcd', 'efgh', 'ij']);
  assert.deepEqual(quebrarLinhas('', 40, medir), ['']);
});

test('acerta o elemento de cima, inclusive girado', () => {
  const baixo = forma({ id: 'baixo', w: 200, h: 200 });
  const cima = forma({ id: 'cima', x: 50, y: 50, w: 20, h: 20 });
  assert.equal(elementoEm([baixo, cima], { x: 60, y: 60 })?.id, 'cima');
  assert.equal(elementoEm([baixo, cima], { x: 150, y: 150 })?.id, 'baixo');
  assert.equal(elementoEm([baixo, { ...cima, oculto: true }], { x: 60, y: 60 })?.id, 'baixo', 'oculto não pega clique');
  const girado = forma({ x: 0, y: 0, w: 100, h: 10, rot: 90 });
  assert.ok(contem(girado, { x: 50, y: 50 }));
  assert.ok(!contem(girado, { x: 5, y: 5 }));
  assert.ok(contem(girado, { x: 50, y: 0 }), 'girado 90°, fica em pé no meio');
});

test('caixa de um elemento girado 90°', () => {
  const c = caixaGirada(forma({ x: 0, y: 0, w: 100, h: 20, rot: 90 }));
  perto(c.x, 40);
  perto(c.y, -40);
  perto(c.w, 20);
  perto(c.h, 100);
});

test('redimensionar pelo canto mantém o canto oposto parado', () => {
  const e = forma({ x: 10, y: 10, w: 100, h: 50 });
  const r = redimensionar(e, { dx: 1, dy: 1 }, { x: 210, y: 110 }, false);
  assert.deepEqual([r.x, r.y, r.w, r.h], [10, 10, 200, 100]);
  const p = redimensionar(e, { dx: 1, dy: 1 }, { x: 310, y: 60 }, true);
  assert.deepEqual([p.w, p.h, p.escala], [300, 150, 3], 'proporcional usa a maior escala');
  const lado = redimensionar(e, { dx: -1, dy: 0 }, { x: -40, y: 999 }, false);
  assert.deepEqual([lado.x, lado.w, lado.h], [-40, 150, 50], 'alça do lado só muda a largura');
});

test('redimensionar girado: o canto oposto continua no mesmo lugar da tela', () => {
  const e = forma({ x: 0, y: 0, w: 100, h: 100, rot: 90 });
  // girado 90°, o canto local (-1,-1) fica em (100, 0) na tela
  const r = redimensionar(e, { dx: 1, dy: 1 }, { x: -100, y: 200 }, false);
  const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const canto = { x: c.x + r.h / 2, y: c.y - r.w / 2 };
  perto(canto.x, 100);
  perto(canto.y, 0);
  perto(r.w, 200);
  perto(r.h, 200);
});

test('girar gruda nos ângulos retos e de 15 em 15 com shift', () => {
  const e = { x: 0, y: 0, w: 100, h: 100 };
  assert.equal(anguloPara(e, { x: 50, y: -100 }, false), 0);
  assert.equal(anguloPara(e, { x: 200, y: 52 }, false), 90);
  assert.equal(anguloPara(e, { x: 120, y: -20 }, true), 45);
});

test('grudar no centro da página e nas bordas de outro elemento', () => {
  const pagina = { largura: 1000, altura: 1000 };
  const r = grudar({ x: 447, y: 10, w: 100, h: 100 }, [], pagina, 6);
  assert.equal(r.dx, 3, 'centro 497 → 500');
  assert.deepEqual(r.guias, [{ eixo: 'x', valor: 500 }]);
  const o = grudar({ x: 203, y: 600, w: 50, h: 50 }, [{ x: 100, y: 100, w: 100, h: 100 }], pagina, 6);
  assert.equal(o.dx, -3, 'borda esquerda encosta na direita do outro');
  assert.equal(grudar({ x: 300, y: 300, w: 10, h: 10 }, [], pagina, 6).guias.length, 0);
});

test('encaixar e zoom para caber', () => {
  assert.deepEqual(encaixar(200, 100, { largura: 1000, altura: 1000 }, 0.5), { x: 250, y: 375, w: 500, h: 250 });
  perto(zoomParaCaber({ largura: 1080, altura: 1920 }, { w: 800, h: 1000 }, 40), 920 / 1920);
});

test('desfazer e refazer', () => {
  let h = historicoVazio<number>();
  h = registrar(h, 1);
  h = registrar(h, 2);
  const d = desfazer(h, 3)!;
  assert.equal(d.estado, 2);
  const r = refazer(d.h, 2)!;
  assert.equal(r.estado, 3);
  assert.equal(desfazer(historicoVazio<number>(), 1), null);
  assert.deepEqual(registrar(d.h, 9).futuro, [], 'mudança nova apaga o refazer');
  let cheio = historicoVazio<number>();
  for (let i = 0; i < 5; i++) cheio = registrar(cheio, i, 3);
  assert.deepEqual(cheio.passado, [2, 3, 4]);
});

import { arquivosDaPagina, lerPacoteModelos, remapearPagina } from './pacoteModelos.ts';
import type { Pagina } from './tipos.ts';

const paginaComMarca = (): Pagina => ({
  largura: 1080,
  altura: 1080,
  fundo: '#fff',
  elementos: [
    forma({ id: 'a' }),
    { id: 'img', tipo: 'imagem', fotoId: 'f1', ajuste: 'cobrir', raio: 0, x: 0, y: 0, w: 10, h: 10, rot: 0, opacidade: 1 },
    { id: 'logo', tipo: 'svg', recursoId: 'r1', fotoId: 'f2', cor: null, x: 0, y: 0, w: 10, h: 10, rot: 0, opacidade: 1 }
  ]
});
const dado = 'data:image/png;base64,AAAA';

test('arquivo de modelos: lista os arquivos e troca os ids ao importar', () => {
  assert.deepEqual(arquivosDaPagina(paginaComMarca()), { fotos: ['f1', 'f2'], recursos: ['r1'] });
  const nova = remapearPagina(paginaComMarca(), new Map([['f1', 'n1'], ['f2', 'n2']]), new Map([['r1', 'nr1']]));
  const [, img, logo] = nova.elementos;
  assert.equal(img.tipo === 'imagem' && img.fotoId, 'n1');
  assert.deepEqual(logo.tipo === 'svg' && [logo.fotoId, logo.recursoId], ['n2', 'nr1']);
});

test('arquivo de modelos: valida antes de importar', () => {
  const bom = { app: 'crochezinho-modelos', versao: 1, modelos: [{ nome: 'Post', pagina: paginaComMarca() }], arquivos: { f1: dado, f2: dado }, recursos: { r1: { nome: 'Logo', largura: 10, altura: 4, fotoId: 'f2' } } };
  assert.equal(lerPacoteModelos(bom).modelos.length, 1);
  assert.throws(() => lerPacoteModelos({ app: 'outro' }), /não é um arquivo de modelos/);
  assert.throws(() => lerPacoteModelos({ ...bom, modelos: [] }), /nenhum modelo/);
  assert.throws(() => lerPacoteModelos({ ...bom, arquivos: { f2: dado } }), /1 imagem/);
  assert.throws(() => lerPacoteModelos({ ...bom, arquivos: { f1: dado, f2: 'http://x' } }), /corrompido/);
});
