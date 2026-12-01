import { comIdsNovos } from './formatos.ts';
import type { ModeloPronto, Pagina } from './tipos.ts';

/**
 * Modelos prontos do Estúdio. Cada um é uma página comum: ao usar, vira uma arte nova,
 * com todos os elementos editáveis. Imagens e SVGs de um modelo precisam vir junto com ele.
 */
export const MODELOS_PRONTOS: ModeloPronto[] = [];

export function paginaDoModelo(m: ModeloPronto): Pagina {
  return { ...structuredClone(m.pagina), elementos: m.pagina.elementos.map(comIdsNovos) };
}
