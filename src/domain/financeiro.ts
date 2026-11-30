import { custoDoFio, precoPorGrama, type FioDoCalculo } from './preco.ts';
import { calcShopee, type ParamsShopee } from './vendas/shopee.ts';

export type Canal = 'direto' | 'shopee';

/** O que foi combinado com a cliente. Valor é o da encomenda inteira (todas as peças), sem o frete. */
export interface Venda {
  valorCentavos: number;
  freteCentavos: number;
  sinalCentavos: number;
  canal: Canal;
}

/** Retrato tirado na entrega, para o mês não mudar quando o valor da hora ou o preço do fio mudarem depois. */
export interface Fechamento {
  minutos: number;
  valorHoraCentavos: number;
  materialCentavos: number;
  taxasCentavos: number;
}

export interface Divisao {
  cobrado: number;
  taxas: number;
  recebido: number;
  material: number;
  /** Horas × valor da hora, mas nunca mais do que sobrou da venda depois do material. */
  ganhos: number;
  /** O que sobra depois dos ganhos. Nunca negativo. */
  lucro: number;
  /** Quanto faltou para pagar as horas pelo valor da hora (inclui o material que a venda não cobriu). */
  faltou: number;
  /** Horas × valor da hora: o que a venda deveria pagar de trabalho. */
  meta: number;
  minutos: number;
  valorHora: number;
  /** Quanto cada hora rendeu de verdade: o que sobrou depois do material e das taxas, dividido pelas horas. */
  horaReal: number | null;
}

export const VENDA_VAZIA: Venda = { valorCentavos: 0, freteCentavos: 0, sinalCentavos: 0, canal: 'direto' };

export function dividir(venda: Venda, f: Fechamento): Divisao {
  const cobrado = Math.max(0, venda.valorCentavos);
  const taxas = venda.canal === 'shopee' ? Math.max(0, f.taxasCentavos) : 0;
  const recebido = cobrado - taxas;
  const material = Math.max(0, f.materialCentavos);
  const meta = Math.round((Math.max(0, f.minutos) / 60) * Math.max(0, f.valorHoraCentavos));
  const disponivel = recebido - material;
  const ganhos = Math.min(meta, Math.max(0, disponivel));
  return {
    cobrado,
    taxas,
    recebido,
    material,
    ganhos,
    lucro: Math.max(0, disponivel - meta),
    faltou: Math.max(0, meta - disponivel),
    meta,
    minutos: f.minutos,
    valorHora: f.valorHoraCentavos,
    horaReal: f.minutos > 0 ? Math.round((recebido - material) / (f.minutos / 60)) : null
  };
}

/** Na Shopee o frete fica com a Shopee e não existe sinal. */
export function faltaReceber(v: Venda): number {
  if (v.canal === 'shopee') return 0;
  return Math.max(0, v.valorCentavos + v.freteCentavos - v.sinalCentavos);
}

export function taxasDaShopee(valorCentavos: number, quantidade: number, regras: Pick<ParamsShopee, 'mais450' | 'campanhaPct'>): number {
  const q = Math.max(1, Math.floor(quantidade) || 1);
  if (valorCentavos <= 0) return 0;
  return Math.round(calcShopee({ ...regras, preco: valorCentavos / q / 100, qtd: q }).total.totalTaxas * 100);
}

interface FioDoProjeto {
  noveloId: string;
  gramas: number;
  aPesar?: boolean;
}
interface NoveloPreco {
  id: string;
  precoCentavos: number;
  gramatura: number;
}
interface ProjetoMaterial {
  quantidade?: number;
  fios: FioDoProjeto[];
  calculo: { fios: (FioDoCalculo & { noveloId: string | null })[]; extras: { valorCentavos: number }[] } | null;
}

/**
 * Custo do material da encomenda inteira. Usa os fios do projeto (o peso real, depois de pesar a sobra)
 * com o preço atual de cada novelo; o que não está no estoque (fio com valor manual e outros custos) vem do cálculo.
 */
export function materialDoProjeto(p: ProjetoMaterial, novelos: NoveloPreco[]): number {
  const q = Math.max(1, Math.floor(p.quantidade ?? 1) || 1);
  const preco = (id: string) => {
    const n = novelos.find((x) => x.id === id);
    return n ? precoPorGrama(n.precoCentavos, n.gramatura) : 0;
  };
  const doCalculo = p.calculo?.fios ?? [];
  const fios = p.fios.length
    ? p.fios.filter((f) => !f.aPesar).reduce((s, f) => s + Math.max(0, f.gramas) * preco(f.noveloId), 0)
    : doCalculo.filter((f) => f.noveloId).reduce((s, f) => s + custoDoFio(f), 0);
  const manuais = doCalculo.filter((f) => !f.noveloId).reduce((s, f) => s + custoDoFio(f), 0);
  const extras = (p.calculo?.extras ?? []).reduce((s, e) => s + Math.max(0, e.valorCentavos), 0);
  return Math.round((fios + manuais + extras) * q);
}

/** "2026-11", no fuso do aparelho. */
export function mesDe(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function mesVizinho(mes: string, passo: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + passo, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function nomeDoMes(mes: string, comAno = false): string {
  const [a, m] = mes.split('-').map(Number);
  return comAno ? `${NOMES_MES[m - 1]} de ${a}` : NOMES_MES[m - 1];
}

export interface Resumo {
  entregas: number;
  cobrado: number;
  taxas: number;
  recebido: number;
  material: number;
  ganhos: number;
  lucro: number;
  faltou: number;
  minutos: number;
}

export function somar(divisoes: Divisao[]): Resumo {
  const r: Resumo = { entregas: divisoes.length, cobrado: 0, taxas: 0, recebido: 0, material: 0, ganhos: 0, lucro: 0, faltou: 0, minutos: 0 };
  for (const d of divisoes) {
    r.cobrado += d.cobrado;
    r.taxas += d.taxas;
    r.recebido += d.recebido;
    r.material += d.material;
    r.ganhos += d.ganhos;
    r.lucro += d.lucro;
    r.faltou += d.faltou;
    r.minutos += Math.max(0, d.minutos);
  }
  return r;
}

/** Quanto a hora rende por mês: (ganhos + lucro) ÷ horas. */
export function horaDoMes(r: Pick<Resumo, 'ganhos' | 'lucro' | 'minutos'>): number | null {
  return r.minutos > 0 ? Math.round((r.ganhos + r.lucro) / (r.minutos / 60)) : null;
}

/** Quanto falta receber das encomendas ainda não entregues que já têm valor combinado. */
export function aReceber(vendas: Venda[]): number {
  return vendas.reduce((s, v) => s + (v.canal === 'shopee' ? Math.max(0, v.valorCentavos) : faltaReceber(v)), 0);
}

/**
 * Quanto a hora rende com um valor de venda: (recebido − material) ÷ horas.
 * Serve para ver, enquanto o valor é digitado, se ele paga o tempo.
 */
export function horaComValor(
  venda: Pick<Venda, 'valorCentavos' | 'canal'>,
  quantidade: number,
  materialCentavos: number,
  minutos: number,
  regras: Pick<ParamsShopee, 'mais450' | 'campanhaPct'>
): number | null {
  if (minutos <= 0 || venda.valorCentavos <= 0) return null;
  const taxas = venda.canal === 'shopee' ? taxasDaShopee(venda.valorCentavos, quantidade, regras) : 0;
  return Math.round((venda.valorCentavos - taxas - Math.max(0, materialCentavos)) / (minutos / 60));
}

interface ProjetoVenda extends ProjetoMaterial {
  venda?: Venda | null;
  precoCentavos: number | null;
  calculo: (ProjetoMaterial['calculo'] & { comShopee?: boolean }) | null;
}

/** A venda anotada ou, se ainda não foi anotada, a que sai do preço calculado. */
export function vendaDe(p: ProjetoVenda): Venda {
  if (p.venda) return p.venda;
  const q = Math.max(1, Math.floor(p.quantidade ?? 1) || 1);
  return { ...VENDA_VAZIA, valorCentavos: (p.precoCentavos ?? 0) * q, canal: p.calculo?.comShopee ? 'shopee' : 'direto' };
}

export function fechar(
  p: ProjetoVenda,
  minutos: number,
  valorHoraCentavos: number,
  novelos: NoveloPreco[],
  regras: Pick<ParamsShopee, 'mais450' | 'campanhaPct'>
): Fechamento {
  const v = vendaDe(p);
  return {
    minutos: Math.max(0, Math.round(minutos)),
    valorHoraCentavos,
    materialCentavos: materialDoProjeto(p, novelos),
    taxasCentavos: v.canal === 'shopee' ? taxasDaShopee(v.valorCentavos, p.quantidade ?? 1, regras) : 0
  };
}
