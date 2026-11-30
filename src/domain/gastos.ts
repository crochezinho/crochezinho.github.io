/** Gastos do negócio que não são de uma encomenda: fio comprado, embalagem, envio, ferramentas. */

export type CategoriaGasto = 'fios' | 'embalagem' | 'envio' | 'ferramentas' | 'outros';

export const CATEGORIAS: { id: CategoriaGasto; nome: string }[] = [
  { id: 'fios', nome: 'Fios' },
  { id: 'embalagem', nome: 'Embalagem' },
  { id: 'envio', nome: 'Envio' },
  { id: 'ferramentas', nome: 'Ferramentas' },
  { id: 'outros', nome: 'Outros' }
];

export const nomeDaCategoria = (c: CategoriaGasto): string => CATEGORIAS.find((x) => x.id === c)?.nome ?? 'Outros';

export interface GastoDoMes {
  id: string;
  valorCentavos: number;
  categoria: CategoriaGasto;
  descricao: string;
  /** Dia do gasto, "2026-11-28", no fuso do aparelho. */
  dia: string;
  criadoEm: number;
  excluidoEm: number | null;
}

/** "2026-11-30" no fuso do aparelho. */
export function diaDe(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function diaValido(dia: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const [a, m, d] = dia.split('-').map(Number);
  const data = new Date(a, m - 1, d);
  return data.getFullYear() === a && data.getMonth() === m - 1 && data.getDate() === d;
}

export function gastosDoMes<T extends GastoDoMes>(gastos: T[], mes: string): T[] {
  return gastos
    .filter((g) => !g.excluidoEm && g.dia.slice(0, 7) === mes)
    .sort((a, b) => (a.dia === b.dia ? b.criadoEm - a.criadoEm : a.dia < b.dia ? 1 : -1));
}

export const somaGastos = (gastos: Pick<GastoDoMes, 'valorCentavos'>[]): number => gastos.reduce((s, g) => s + Math.max(0, g.valorCentavos), 0);

export function porCategoria(gastos: Pick<GastoDoMes, 'valorCentavos' | 'categoria'>[]): { categoria: CategoriaGasto; nome: string; total: number }[] {
  return CATEGORIAS.map((c) => ({
    categoria: c.id,
    nome: c.nome,
    total: somaGastos(gastos.filter((g) => (CATEGORIAS.some((x) => x.id === g.categoria) ? g.categoria : 'outros') === c.id))
  }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
}

/** Primeiro mês com alguma coisa (entrega ou gasto), para o seletor de mês não voltar para o vazio. */
export function primeiroMes(meses: string[], atual: string): string {
  return meses.reduce((m, x) => (x && x < m ? x : m), atual);
}
