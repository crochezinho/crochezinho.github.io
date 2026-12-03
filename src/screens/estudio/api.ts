import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Imagens } from '../../estudio/render.ts';
import type { Elemento, Pagina } from '../../estudio/tipos.ts';
import type { Recurso } from '../../db/types.ts';

export type Ordem = 'frente' | 'tras' | 'topo' | 'fundo';
export type Alinhar = 'esquerda' | 'centro' | 'direita' | 'topo' | 'meio' | 'base';

/** O que as partes do editor podem fazer com a arte aberta. */
export interface ApiEditor {
  pagina: Pagina;
  nomeDaArte: string;
  sel: string | null;
  selecionado: Elemento | null;
  imagens: Imagens;
  recursos: Recurso[];
  coresMarca: string[];
  editandoTexto: string | null;
  selecionar: (id: string | null) => void;
  /** Troca a página. Com `historico`, dá para desfazer. */
  definir: (p: Pagina, historico?: boolean) => void;
  /** Guarda um estado anterior no histórico (fim de um arraste). */
  guardarAntes: (antes: Pagina) => void;
  /** Muda um elemento. Mudanças seguidas com a mesma `chave` viram um passo só no desfazer. */
  atualizar: (id: string, parte: Partial<Elemento>, chave?: string) => void;
  adicionar: (e: Elemento) => void;
  remover: (id: string) => void;
  duplicar: (id: string) => void;
  ordenar: (id: string, como: Ordem) => void;
  alinhar: (id: string, como: Alinhar) => void;
  editarTexto: (id: string | null) => void;
  desfazer: () => void;
  refazer: () => void;
  podeDesfazer: boolean;
  podeRefazer: boolean;
}

export const ContextoEditor = createContext<ApiEditor | null>(null);

export function useEditor(): ApiEditor {
  const api = useContext(ContextoEditor);
  if (!api) throw new Error('Fora do editor.');
  return api;
}
