import { somaUnidades, unidadesDoEstoque, type Unidade } from './unidades.ts';

const TEXTURAS = ['liso', 'brilho', 'felpudo'];

const idsDaMigracao = (noveloId: string) => {
  let n = 0;
  return () => `${noveloId}-u${++n}`;
};

const unidadeValida = (u: unknown): u is Unidade => {
  const x = u as Unidade;
  return !!x && typeof x.id === 'string' && typeof x.numero === 'number' && typeof x.pesoG === 'number';
};

type Solto = Record<string, unknown>;

export function normalizarNovelo<T>(n: T): T {
  const o = { ...(n as Solto) };
  if (typeof o.tipo !== 'string') o.tipo = typeof o.linha === 'string' ? o.linha : '';
  if (!TEXTURAS.includes(o.textura as string)) o.textura = 'liso';
  delete o.linha;
  delete o.familia;
  delete o.fibra;
  delete o.metros;
  if (typeof o.fotoId !== 'string') o.fotoId = null;
  if (Array.isArray(o.unidades)) {
    o.unidades = (o.unidades as unknown[]).filter(unidadeValida).map((u) => ({ ...u, fechado: !!u.fechado }));
  } else {
    o.unidades = unidadesDoEstoque(Number(o.estoqueG) || 0, Number(o.gramatura) || 0, idsDaMigracao(String(o.id)));
  }
  o.estoqueG = somaUnidades(o.unidades as Unidade[]);
  return o as T;
}

export function normalizarProjeto<T>(p: T): T {
  const o = { ...(p as Solto) };
  if (typeof o.cliente !== 'string') o.cliente = '';
  if (typeof o.anotacoes !== 'string') o.anotacoes = '';
  if (typeof o.receitaUrl !== 'string') o.receitaUrl = '';
  if (typeof o.entregaEm !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.entregaEm)) o.entregaEm = null;
  if (typeof o.entregueEm !== 'number') o.entregueEm = null;
  if (typeof o.fotoId !== 'string') o.fotoId = null;
  if (typeof o.modeloId !== 'string') o.modeloId = null;
  o.fotosRef = Array.isArray(o.fotosRef) ? [...new Set((o.fotosRef as unknown[]).filter((x): x is string => typeof x === 'string'))] : [];
  const q = Number(o.quantidade);
  o.quantidade = Number.isFinite(q) && q >= 1 ? Math.floor(q) : 1;
  return o as T;
}

const CATEGORIAS_GASTO = ['fios', 'embalagem', 'envio', 'ferramentas', 'outros'];

export function normalizarGasto<T>(g: T): T {
  const o = { ...(g as Solto) };
  const v = Number(o.valorCentavos);
  o.valorCentavos = Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  if (!CATEGORIAS_GASTO.includes(o.categoria as string)) o.categoria = 'outros';
  if (typeof o.descricao !== 'string') o.descricao = '';
  if (typeof o.dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.dia)) o.dia = new Date(Number(o.criadoEm) || 0).toISOString().slice(0, 10);
  if (typeof o.criadoEm !== 'number') o.criadoEm = Number(o.atualizadoEm) || 0;
  if (typeof o.excluidoEm !== 'number') o.excluidoEm = null;
  return o as T;
}

export function normalizarArte<T>(a: T): T {
  const o = { ...(a as Solto) };
  if (typeof o.nome !== 'string' || !o.nome.trim()) o.nome = 'Arte';
  const p = (o.pagina && typeof o.pagina === 'object' ? o.pagina : {}) as Solto;
  o.pagina = {
    largura: Number(p.largura) > 0 ? Number(p.largura) : 1080,
    altura: Number(p.altura) > 0 ? Number(p.altura) : 1080,
    fundo: typeof p.fundo === 'string' ? p.fundo : '#ffffff',
    elementos: Array.isArray(p.elementos) ? (p.elementos as Solto[]).filter((e) => e && typeof e.id === 'string' && typeof e.tipo === 'string') : []
  };
  if (typeof o.criadoEm !== 'number') o.criadoEm = Number(o.atualizadoEm) || 0;
  if (typeof o.excluidoEm !== 'number') o.excluidoEm = null;
  return o as T;
}

export function normalizarRecurso<T>(r: T): T {
  const o = { ...(r as Solto) };
  if (typeof o.nome !== 'string') o.nome = 'Marca';
  if (!(Number(o.largura) > 0)) o.largura = 512;
  if (!(Number(o.altura) > 0)) o.altura = 512;
  if (typeof o.criadoEm !== 'number') o.criadoEm = Number(o.atualizadoEm) || 0;
  if (typeof o.excluidoEm !== 'number') o.excluidoEm = null;
  return o as T;
}

export function normalizarModelo<T>(m: T): T {
  const o = { ...(m as Solto) };
  if (typeof o.nome !== 'string' || !o.nome.trim()) o.nome = 'Modelo';
  for (const k of ['tipo', 'agulha', 'receitaUrl', 'anotacoes']) if (typeof o[k] !== 'string') o[k] = '';
  if (typeof o.capaCor !== 'string') o.capaCor = '#C98B86';
  if (typeof o.fotoId !== 'string') o.fotoId = null;
  const p = Number(o.precoCentavos);
  o.precoCentavos = o.precoCentavos === null || o.precoCentavos === undefined || !Number.isFinite(p) ? null : Math.max(0, Math.round(p));
  if (typeof o.criadoEm !== 'number') o.criadoEm = Number(o.atualizadoEm) || 0;
  if (typeof o.excluidoEm !== 'number') o.excluidoEm = null;
  return o as T;
}
