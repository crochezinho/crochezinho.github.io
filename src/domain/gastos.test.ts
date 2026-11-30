import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diaDe, diaValido, gastosDoMes, porCategoria, primeiroMes, somaGastos, type GastoDoMes } from './gastos.ts';

const g = (dia: string, valorCentavos: number, categoria: GastoDoMes['categoria'], criadoEm = 0, excluidoEm: number | null = null): GastoDoMes => ({
  id: `${dia}-${valorCentavos}`,
  dia,
  valorCentavos,
  categoria,
  descricao: '',
  criadoEm,
  excluidoEm
});

test('gastos do mês, mais recentes primeiro, sem os excluídos', () => {
  const lista = [g('2026-11-20', 1290, 'embalagem'), g('2026-11-28', 2850, 'fios'), g('2026-10-31', 999, 'fios'), g('2026-11-25', 500, 'outros', 0, 123)];
  assert.deepEqual(
    gastosDoMes(lista, '2026-11').map((x) => x.dia),
    ['2026-11-28', '2026-11-20']
  );
});

test('no mesmo dia, o anotado por último vem primeiro', () => {
  const lista = [g('2026-11-20', 100, 'fios', 1), g('2026-11-20', 200, 'fios', 2)];
  assert.deepEqual(
    gastosDoMes(lista, '2026-11').map((x) => x.valorCentavos),
    [200, 100]
  );
});

test('soma e divide por categoria, maior primeiro', () => {
  const lista = [g('2026-11-28', 2850, 'fios'), g('2026-11-20', 1290, 'embalagem'), g('2026-11-21', 150, 'fios')];
  assert.equal(somaGastos(lista), 4290);
  assert.deepEqual(porCategoria(lista), [
    { categoria: 'fios', nome: 'Fios', total: 3000 },
    { categoria: 'embalagem', nome: 'Embalagem', total: 1290 }
  ]);
});

test('categoria desconhecida conta como "Outros"', () => {
  assert.deepEqual(porCategoria([{ valorCentavos: 100, categoria: 'linha' as GastoDoMes['categoria'] }]), [{ categoria: 'outros', nome: 'Outros', total: 100 }]);
});

test('dia no fuso do aparelho e validação', () => {
  assert.equal(diaDe(new Date(2026, 10, 3, 23, 50).getTime()), '2026-11-03');
  assert.equal(diaValido('2026-11-30'), true);
  assert.equal(diaValido('2026-02-30'), false);
  assert.equal(diaValido('30/11/2026'), false);
});

test('primeiro mês com movimento', () => {
  assert.equal(primeiroMes(['2026-10', '2026-11', ''], '2026-11'), '2026-10');
  assert.equal(primeiroMes([], '2026-11'), '2026-11');
});
