import type { Unidade } from '../domain/unidades.ts';
import type { Fechamento, Venda } from '../domain/financeiro.ts';
import type { CategoriaGasto } from '../domain/gastos.ts';
import type { Pagina } from '../estudio/tipos.ts';

export type { Unidade };

export type Id = string;

export interface Registro {
  id: Id;
  atualizadoEm: number;
  excluidoEm: number | null;
}

export type StatusProjeto = 'fazendo' | 'concluido';

export interface FioUsado {
  noveloId: Id;
  gramas: number;
  unidadeId?: Id | null;
  aPesar?: boolean;
  antesG?: number;
}

export interface FioDescontado {
  noveloId: Id;
  gramas: number;
  unidade?: Unidade;
  criada?: boolean;
}

export interface FioCalculo {
  noveloId: Id | null;
  gramas: number;
  precoPorGramaCentavos: number;
  unidadeId?: Id | null;
  aPesar?: boolean;
  antesG?: number;
  nome?: string;
  valorCentavos?: number;
}

export interface CustoExtra {
  nome: string;
  valorCentavos: number;
}

export interface Calculo {
  fios: FioCalculo[];
  minutos: number;
  valorHoraCentavos: number;
  extras: CustoExtra[];
  margemPct: number;
  quantidade?: number;
  /** O preço já soma as taxas da Shopee: totalCentavos é o preço de anúncio. */
  comShopee?: boolean;
  totalCentavos: number;
  calculadoEm: number;
}

export interface Projeto extends Registro {
  nome: string;
  fotoId: Id | null;
  tipo: string;
  agulha: string;
  capaCor: string;
  quantidade: number;
  anotacoes: string;
  receitaUrl: string;
  cliente: string;
  entregaEm: string | null;
  entregueEm: number | null;
  status: StatusProjeto;
  fios: FioUsado[];
  calculo: Calculo | null;
  precoCentavos: number | null;
  criadoEm: number;
  concluidoEm: number | null;
  descontado?: FioDescontado[];
  fiosAntesDeConcluir?: FioUsado[];
  /** Valor combinado, frete e sinal (encomendas). */
  venda?: Venda | null;
  /** Tempo, valor da hora e material congelados no dia da entrega. */
  fechamento?: Fechamento | null;
  /** Modelo do catálogo de onde o projeto saiu. */
  modeloId?: Id | null;
  /** Fotos de referência da encomenda (até 15). */
  fotosRef?: Id[];
}

export interface Modelo extends Registro {
  nome: string;
  tipo: string;
  agulha: string;
  capaCor: string;
  fotoId: Id | null;
  receitaUrl: string;
  anotacoes: string;
  /** Preço de tabela por peça. */
  precoCentavos: number | null;
  criadoEm: number;
}

/** Uma arte do Estúdio. */
export interface Arte extends Registro {
  nome: string;
  pagina: Pagina;
  criadoEm: number;
  /** Modelo pronto: aparece em "Modelos" e vira uma arte nova ao ser usado. */
  modelo?: boolean;
}

/** Item da biblioteca da marca (SVG). O arquivo fica guardado como as fotos. */
export interface Recurso extends Registro {
  nome: string;
  fotoId: Id;
  largura: number;
  altura: number;
  criadoEm: number;
}

export interface Gasto extends Registro {
  valorCentavos: number;
  categoria: CategoriaGasto;
  descricao: string;
  /** "2026-11-28" */
  dia: string;
  criadoEm: number;
}

export interface Sessao extends Registro {
  projetoId: Id;
  inicio: number;
  fim: number | null;
  ajuste: boolean;
  editada: boolean;
}

export type Textura = 'liso' | 'brilho' | 'felpudo';

export interface Novelo extends Registro {
  fotoId: Id | null;
  cor: string;
  marca: string;
  tipo: string;
  gramatura: number;
  precoCentavos: number;
  lote: string;
  agulha: string;
  unidades: Unidade[];
  estoqueG: number;
  ultimoNumero?: number;
  capaCor: string;
  textura: Textura;
}

export interface Rascunho {
  fios: (FioCalculo & { chave: string })[];
  quantidade?: number;
  minutos: number;
  minutosDoCrono: boolean;
  valorHoraCentavos: number;
  extras: (CustoExtra & { chave: string })[];
  margemPct: number;
  comShopee?: boolean;
}

export interface Foto {
  id: Id;
  blob: Blob;
  criadoEm: number;
  enviada: boolean;
}

export interface Config {
  chave: string;
  valor: unknown;
  atualizadoEm?: number;
}
