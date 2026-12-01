import { useEffect, useState } from 'preact/hooks';
import { lerIds } from '../domain/combinar.ts';

export type Rota =
  | { nome: 'inicio' }
  | { nome: 'projetos' }
  | { nome: 'projeto'; id: string }
  | { nome: 'projetoForm'; id: string | null; cliente?: string; modeloId?: string }
  | { nome: 'cliente'; chave: string }
  | { nome: 'orcamento'; projetoId: string | null; valor: number | null }
  | { nome: 'novelos'; escolher?: boolean }
  | { nome: 'novelo'; id: string }
  | { nome: 'noveloForm'; id: string | null }
  | { nome: 'combinar'; ids: string[] }
  | { nome: 'calcular'; projetoId: string | null }
  | { nome: 'crono'; projetoId: string | null }
  | { nome: 'dicasShopee' }
  | { nome: 'financeiro'; mes: string | null; aba: AbaFinanceiro; novoGasto: boolean }
  | { nome: 'catalogo' }
  | { nome: 'modelo'; id: string }
  | { nome: 'modeloForm'; id: string | null; projetoId?: string }
  | { nome: 'menu' }
  | { nome: 'estudio'; nova: boolean }
  | { nome: 'arte'; id: string }
  | { nome: 'config'; secao: string | null };

export type AbaFinanceiro = 'encomendas' | 'gastos';
const MES = /^\d{4}-\d{2}$/;

export const ABAS = ['inicio', 'projetos', 'novelos', 'calcular', 'menu'] as const;
export type Aba = (typeof ABAS)[number];

export function lerRota(hash: string = location.hash): Rota {
  const partes = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  switch (partes[0]) {
    case 'projetos':
      if (partes[1] === 'novo')
        return {
          nome: 'projetoForm',
          id: null,
          cliente: partes[2] === 'para' && partes[3] ? decodeURIComponent(partes[3]) : undefined,
          modeloId: partes[2] === 'de' && partes[3] ? partes[3] : undefined
        };
      if (partes[1] && partes[2] === 'editar') return { nome: 'projetoForm', id: partes[1] };
      if (partes[1]) return { nome: 'projeto', id: partes[1] };
      return { nome: 'projetos' };
    case 'novelos':
      if (partes[1] === 'novo') return { nome: 'noveloForm', id: null };
      if (partes[1] === 'escolher') return { nome: 'novelos', escolher: true };
      if (partes[1] === 'combinar') return { nome: 'combinar', ids: lerIds(partes[2]) };
      if (partes[1] && partes[2] === 'editar') return { nome: 'noveloForm', id: partes[1] };
      if (partes[1]) return { nome: 'novelo', id: partes[1] };
      return { nome: 'novelos' };
    case 'calcular':
      return { nome: 'calcular', projetoId: partes[1] ?? null };
    case 'crono':
      return { nome: 'crono', projetoId: partes[1] ?? null };
    case 'dicas':
      return { nome: 'dicasShopee' };
    case 'orcamento': {
      const valor = Number(partes[2]);
      return { nome: 'orcamento', projetoId: partes[1] && partes[1] !== 'avulso' ? partes[1] : null, valor: Number.isFinite(valor) && partes[2] ? valor : null };
    }
    case 'clientes':
      return partes[1] ? { nome: 'cliente', chave: decodeURIComponent(partes[1]) } : { nome: 'projetos' };
    case 'financeiro': {
      const resto = partes.slice(1);
      const mes = resto[0] && MES.test(resto[0]) ? resto.shift()! : null;
      const aba: AbaFinanceiro = resto[0] === 'gastos' ? 'gastos' : 'encomendas';
      return { nome: 'financeiro', mes, aba, novoGasto: aba === 'gastos' && resto[1] === 'novo' };
    }
    case 'catalogo':
      if (partes[1] === 'novo') return { nome: 'modeloForm', id: null, projetoId: partes[2] === 'de' && partes[3] ? partes[3] : undefined };
      if (partes[1] && partes[2] === 'editar') return { nome: 'modeloForm', id: partes[1] };
      if (partes[1]) return { nome: 'modelo', id: partes[1] };
      return { nome: 'catalogo' };
    case 'menu':
      return { nome: 'menu' };
    case 'estudio':
      if (partes[1] && partes[1] !== 'nova') return { nome: 'arte', id: partes[1] };
      return { nome: 'estudio', nova: partes[1] === 'nova' };
    case 'config':
      return { nome: 'config', secao: partes[1] ?? null };
    default:
      return { nome: 'inicio' };
  }
}

export const href = {
  inicio: '#/',
  projetos: '#/projetos',
  projeto: (id: string) => `#/projetos/${id}`,
  novoProjeto: '#/projetos/novo',
  novaEncomendaPara: (cliente: string) => `#/projetos/novo/para/${encodeURIComponent(cliente)}`,
  projetoDoModelo: (modeloId: string) => `#/projetos/novo/de/${modeloId}`,
  cliente: (chave: string) => `#/clientes/${encodeURIComponent(chave)}`,
  orcamento: (projetoId: string | null, valor?: number) => `#/orcamento/${projetoId ?? 'avulso'}${valor != null ? `/${Math.round(valor)}` : ''}`,
  editarProjeto: (id: string) => `#/projetos/${id}/editar`,
  novelos: '#/novelos',
  novelo: (id: string) => `#/novelos/${id}`,
  novoNovelo: '#/novelos/novo',
  editarNovelo: (id: string) => `#/novelos/${id}/editar`,
  escolherParaCombinar: '#/novelos/escolher',
  combinar: (ids: string[]) => `#/novelos/combinar/${ids.map(encodeURIComponent).join(',')}`,
  calcular: '#/calcular',
  calcularPara: (projetoId: string) => `#/calcular/${projetoId}`,
  crono: (projetoId?: string) => (projetoId ? `#/crono/${projetoId}` : '#/crono'),
  dicasShopee: '#/dicas/shopee',
  financeiro: (mes?: string | null, aba: AbaFinanceiro = 'encomendas') => `#/financeiro${mes ? `/${mes}` : ''}${aba === 'gastos' ? '/gastos' : ''}`,
  novoGasto: '#/financeiro/gastos/novo',
  catalogo: '#/catalogo',
  modelo: (id: string) => `#/catalogo/${id}`,
  novoModelo: '#/catalogo/novo',
  modeloDoProjeto: (projetoId: string) => `#/catalogo/novo/de/${projetoId}`,
  editarModelo: (id: string) => `#/catalogo/${id}/editar`,
  menu: '#/menu',
  estudio: '#/estudio',
  novaArte: '#/estudio/nova',
  arte: (id: string) => `#/estudio/${id}`,
  config: '#/config',
  configSecao: (secao: string) => `#/config/${secao}`
};

type Estado = { d?: number; folha?: number } | null;
const estado = (): Estado => history.state as Estado;
const profundidade = (): number => estado()?.d ?? 0;
const avisar = () => window.dispatchEvent(new Event('rota'));

let voltasPendentes = 0;
let fila: (() => void)[] = [];
let seqFolha = 0;
const noHistorico = new Set<number>();
const canceladas = new Set<number>();

function tirarDoTopo(id: number): void {
  noHistorico.delete(id);
  voltasPendentes++;
  history.back();
}

function quandoLivre(acao: () => void): void {
  if (voltasPendentes > 0) fila.push(acao);
  else acao();
}

function depoisDasFolhas(acao: () => void): boolean {
  if (voltasPendentes > 0) {
    fila.push(acao);
    return true;
  }
  const topo = estado()?.folha;
  if (topo === undefined) return false;
  tirarDoTopo(topo);
  fila.push(acao);
  return true;
}

if (typeof window !== 'undefined') {
  if (estado()?.folha !== undefined) history.replaceState({ d: profundidade() }, '');
  window.addEventListener('popstate', () => {
    if (voltasPendentes === 0) return;
    voltasPendentes--;
    if (voltasPendentes === 0) {
      const acoes = fila;
      fila = [];
      acoes.forEach((a) => a());
    }
  });
}

export function abrirFolha(): number {
  const id = ++seqFolha;
  quandoLivre(() => {
    if (canceladas.delete(id)) return;
    history.pushState({ d: profundidade(), folha: id }, '');
    noHistorico.add(id);
  });
  return id;
}

export function fecharFolha(id: number): void {
  if (!noHistorico.has(id)) {
    if (id > 0 && voltasPendentes > 0) canceladas.add(id);
    return;
  }
  if (estado()?.folha === id) tirarDoTopo(id);
  else noHistorico.delete(id);
}

export function folhaAberta(id: number): boolean {
  if (!noHistorico.has(id)) return !canceladas.has(id);
  if (estado()?.folha === id) return true;
  noHistorico.delete(id);
  return false;
}

export function ir(destino: string, substituir = false): void {
  if (depoisDasFolhas(() => ir(destino, substituir))) return;
  if (substituir) history.replaceState({ d: profundidade() }, '', destino);
  else history.pushState({ d: profundidade() + 1 }, '', destino);
  avisar();
}

export function voltar(padrao: string = href.inicio): void {
  if (depoisDasFolhas(() => voltar(padrao))) return;
  if (profundidade() > 0) history.back();
  else ir(padrao, true);
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota());
  useEffect(() => {
    const aoMudar = () => setRota(lerRota());
    window.addEventListener('rota', aoMudar);
    window.addEventListener('popstate', aoMudar);
    window.addEventListener('hashchange', aoMudar);
    return () => {
      window.removeEventListener('rota', aoMudar);
      window.removeEventListener('popstate', aoMudar);
      window.removeEventListener('hashchange', aoMudar);
    };
  }, []);
  return rota;
}
