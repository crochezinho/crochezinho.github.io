import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarNovelo, normalizarProjeto } from './migracao.ts';
import { base64ParaTexto, mesclarPacotes, mesclarTabela, textoParaBase64, validarPacote, type Pacote } from './sync.ts';

type R = { id: string; atualizadoEm: number; nome?: string; excluidoEm?: number | null };
const pacote = (p: Partial<Pacote<R, R, R>>): Pacote<R, R, R> => ({
  app: 'crochezinho',
  versao: 1,
  geradoEm: 0,
  projetos: [],
  sessoes: [],
  novelos: [],
  config: [],
  ...p
});

test('vence a edição mais recente, nos dois sentidos', () => {
  const local: R[] = [
    { id: 'a', atualizadoEm: 10, nome: 'local novo' },
    { id: 'b', atualizadoEm: 5, nome: 'local velho' },
    { id: 'c', atualizadoEm: 7, nome: 'só local' }
  ];
  const remoto: R[] = [
    { id: 'a', atualizadoEm: 8, nome: 'remoto velho' },
    { id: 'b', atualizadoEm: 9, nome: 'remoto novo' },
    { id: 'd', atualizadoEm: 3, nome: 'só remoto' }
  ];
  const m = mesclarTabela(local, remoto, (x) => x.id, (x) => x.atualizadoEm);
  const nomes = Object.fromEntries(m.resultado.map((r) => [r.id, r.nome]));
  assert.deepEqual(nomes, { a: 'local novo', b: 'remoto novo', c: 'só local', d: 'só remoto' });
  assert.deepEqual(m.paraLocal.map((r) => r.id).sort(), ['b', 'd']);
  assert.equal(m.remotoMudou, true);
});

test('exclusão mais recente não ressuscita', () => {
  const m = mesclarTabela(
    [{ id: 'a', atualizadoEm: 5, excluidoEm: null } as R],
    [{ id: 'a', atualizadoEm: 9, excluidoEm: 9 } as R],
    (x) => x.id,
    (x) => x.atualizadoEm
  );
  assert.equal(m.resultado[0].excluidoEm, 9);
  assert.equal(m.paraLocal.length, 1);
  assert.equal(m.remotoMudou, false);
});

test('iguais: nada a fazer', () => {
  const x = [{ id: 'a', atualizadoEm: 5 }];
  const m = mesclarTabela(x, [...x], (r) => r.id, (r) => r.atualizadoEm);
  assert.equal(m.paraLocal.length, 0);
  assert.equal(m.remotoMudou, false);
});

test('pacotes: remoto vazio, config filtrada e só chaves sincronizadas', () => {
  const local = pacote({
    projetos: [{ id: 'p', atualizadoEm: 1 }],
    config: [
      { chave: 'nome', valor: 'Bruna', atualizadoEm: 4 },
      { chave: 'sync.token', valor: 'segredo', atualizadoEm: 4 },
      { chave: 'valorHoraCentavos', valor: 800, atualizadoEm: 2 }
    ]
  });
  const remoto = pacote({ config: [{ chave: 'valorHoraCentavos', valor: 1200, atualizadoEm: 3 }] });
  const m = mesclarPacotes(local, remoto, 99);
  assert.equal(m.remotoMudou, true);
  assert.deepEqual(m.pacote.config.map((c) => c.chave).sort(), ['nome', 'valorHoraCentavos']);
  assert.equal(m.pacote.config.find((c) => c.chave === 'valorHoraCentavos')!.valor, 1200);
  assert.deepEqual(m.paraLocal.config.map((c) => c.chave), ['valorHoraCentavos']);
  assert.ok(!JSON.stringify(m.pacote).includes('segredo'), 'o token nunca vai para o pacote');
  assert.equal(mesclarPacotes(local, null, 1).remotoMudou, true);
});

test('pesos de embalagem viajam, um por tipo, sem um aparelho apagar o do outro', () => {
  const local = pacote({ config: [{ chave: 'embalagem.chenille', valor: 5, atualizadoEm: 4 }] });
  const remoto = pacote({ config: [{ chave: 'embalagem.amigurumi', valor: 3, atualizadoEm: 6 }] });
  const m = mesclarPacotes(local, remoto, 99);
  assert.deepEqual(m.pacote.config.map((c) => `${c.chave}=${c.valor}`).sort(), ['embalagem.amigurumi=3', 'embalagem.chenille=5']);
  assert.deepEqual(m.paraLocal.config.map((c) => c.chave), ['embalagem.amigurumi']);
});

test('validação do pacote', () => {
  assert.throws(() => validarPacote({ app: 'outro' }), /não é um backup/);
  assert.throws(() => validarPacote({ ...pacote({}), versao: 99 }), /versão mais nova/);
  assert.throws(() => validarPacote({ ...pacote({}), novelos: 'x' }), /corrompido/);
  assert.throws(() => validarPacote(pacote({ projetos: [{ id: 1 } as unknown as R] })), /corrompido/);
  assert.ok(validarPacote(pacote({})));
  assert.ok(validarPacote({ ...pacote({}), versao: 3 }), 'pacote antigo, sem gastos e modelos');
  assert.throws(() => validarPacote({ ...pacote({}), gastos: 'x' }), /corrompido/);
  assert.throws(() => validarPacote({ ...pacote({}), modelos: [{ id: 'm' }] }), /corrompido/);
});

test('base64 com acentos ida e volta', () => {
  const t = JSON.stringify({ cor: 'Sálvia', nome: 'Coração de crochê ✿' });
  assert.equal(base64ParaTexto(textoParaBase64(t)), t);
});

test('migração v1 → v2 de novelos e projetos', () => {
  const v1 = { id: 'n', atualizadoEm: 1, cor: 'Rosa', linha: 'Amigurumi', familia: 'Rosa', fibra: 'Algodão', metros: 200, capaCor: '#C98B86' };
  const v2 = normalizarNovelo(v1) as Record<string, unknown>;
  assert.equal(v2.tipo, 'Amigurumi');
  assert.equal(v2.textura, 'liso');
  assert.deepEqual(['linha', 'familia', 'fibra', 'metros'].filter((k) => k in v2), []);
  assert.deepEqual(normalizarNovelo(v2), v2, 'idempotente');
  assert.equal((normalizarNovelo({ tipo: 'Chenille', linha: 'X', textura: 'felpudo' }) as { tipo: string }).tipo, 'Chenille');
  assert.deepEqual(normalizarProjeto({ id: 'p' }), {
    id: 'p',
    cliente: '',
    anotacoes: '',
    receitaUrl: '',
    entregaEm: null,
    entregueEm: null,
    fotoId: null,
    modeloId: null,
    fotosRef: [],
    quantidade: 1
  });
  assert.deepEqual((normalizarProjeto({ fotosRef: ['a', 'a', 3, 'b'] }) as { fotosRef: string[] }).fotosRef, ['a', 'b']);
  assert.equal((normalizarProjeto({ entregaEm: '2026-11-20' }) as { entregaEm: string }).entregaEm, '2026-11-20');
  assert.equal((normalizarProjeto({ entregaEm: 'amanhã' }) as { entregaEm: null }).entregaEm, null);
  assert.equal((normalizarProjeto({ quantidade: 5 }) as { quantidade: number }).quantidade, 5);
  assert.equal((normalizarProjeto({ quantidade: 0 }) as { quantidade: number }).quantidade, 1);
});

test('migração v6: estoque antigo vira novelos físicos, igual em todo aparelho e idempotente', () => {
  const antigo = { id: 'n1', estoqueG: 240, gramatura: 100 };
  const a = normalizarNovelo(antigo) as unknown as { unidades: { id: string; numero: number; pesoG: number; fechado: boolean }[]; estoqueG: number };
  assert.deepEqual(a.unidades, [
    { id: 'n1-u1', numero: 1, pesoG: 100, fechado: true },
    { id: 'n1-u2', numero: 2, pesoG: 100, fechado: true },
    { id: 'n1-u3', numero: 3, pesoG: 40, fechado: false }
  ]);
  assert.deepEqual(normalizarNovelo(antigo), a);
  assert.deepEqual(normalizarNovelo(a), a);
  const b = normalizarNovelo({ ...a, estoqueG: 999 }) as unknown as { estoqueG: number };
  assert.equal(b.estoqueG, 240);
});

test('gastos e modelos: pacote remoto antigo (sem as listas) recebe os locais', () => {
  const local = pacote({ gastos: [{ id: 'g', atualizadoEm: 5 }], modelos: [{ id: 'm', atualizadoEm: 5 }] });
  const remoto = pacote({});
  delete remoto.gastos;
  delete remoto.modelos;
  const m = mesclarPacotes(local, remoto, 9);
  assert.equal(m.remotoMudou, true);
  assert.deepEqual(m.pacote.gastos, [{ id: 'g', atualizadoEm: 5 }]);
  assert.deepEqual(m.pacote.modelos, [{ id: 'm', atualizadoEm: 5 }]);
  assert.deepEqual(m.paraLocal.gastos, []);
});

test('gastos novos do outro aparelho chegam aqui', () => {
  const m = mesclarPacotes(pacote({}), pacote({ gastos: [{ id: 'g', atualizadoEm: 5 }] }), 9);
  assert.deepEqual(m.paraLocal.gastos, [{ id: 'g', atualizadoEm: 5 }]);
  assert.equal(m.remotoMudou, false);
});
