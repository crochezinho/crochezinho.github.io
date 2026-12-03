import type { Elemento, Pagina } from './tipos.ts';

/**
 * Arquivo de modelos (.json) para levar modelos de um lugar para outro sem passar pelo código:
 * as páginas, os SVGs da marca e as imagens vão dentro do próprio arquivo.
 */
export interface PacoteModelos {
  app: 'crochezinho-modelos';
  versao: 1;
  modelos: { nome: string; pagina: Pagina }[];
  /** Arquivos usados pelas páginas (imagens e SVGs), em data: URI, pelo id antigo. */
  arquivos: Record<string, string>;
  /** Itens da biblioteca da marca usados pelas páginas, pelo id antigo. O SVG fica em `arquivos[fotoId]`. */
  recursos: Record<string, { nome: string; largura: number; altura: number; fotoId: string }>;
}

export function arquivosDaPagina(p: Pagina): { fotos: string[]; recursos: string[] } {
  const fotos = new Set<string>();
  const recursos = new Set<string>();
  for (const e of p.elementos) {
    if (e.tipo === 'imagem') fotos.add(e.fotoId);
    if (e.tipo === 'svg') {
      fotos.add(e.fotoId);
      recursos.add(e.recursoId);
    }
  }
  return { fotos: [...fotos], recursos: [...recursos] };
}

/** Troca os ids antigos pelos novos (depois de guardar os arquivos neste aparelho). */
export function remapearPagina(p: Pagina, fotos: Map<string, string>, recursos: Map<string, string>): Pagina {
  const elementos = p.elementos.map((e): Elemento => {
    if (e.tipo === 'imagem') return { ...e, fotoId: fotos.get(e.fotoId) ?? e.fotoId };
    if (e.tipo === 'svg') return { ...e, fotoId: fotos.get(e.fotoId) ?? e.fotoId, recursoId: recursos.get(e.recursoId) ?? e.recursoId };
    return e;
  });
  return { ...p, elementos };
}

const ehDataUri = (s: unknown) => typeof s === 'string' && /^data:[\w.+/-]+;base64,/.test(s);

export function lerPacoteModelos(obj: unknown): PacoteModelos {
  const p = obj as Partial<PacoteModelos> | null;
  if (!p || p.app !== 'crochezinho-modelos') throw new Error('Este arquivo não é um arquivo de modelos do Crochêzinho.');
  if (p.versao !== 1) throw new Error('Arquivo de modelos de uma versão mais nova. Atualize o app.');
  if (!Array.isArray(p.modelos) || !p.modelos.length) throw new Error('O arquivo não tem nenhum modelo.');
  for (const m of p.modelos) {
    const pg = m?.pagina;
    if (!m || typeof m.nome !== 'string' || !pg || !(pg.largura > 0) || !(pg.altura > 0) || !Array.isArray(pg.elementos)) throw new Error('Arquivo de modelos incompleto ou corrompido.');
  }
  const arquivos = p.arquivos ?? {};
  const recursos = p.recursos ?? {};
  if (Object.values(arquivos).some((a) => !ehDataUri(a))) throw new Error('Arquivo de modelos incompleto ou corrompido.');
  if (Object.values(recursos).some((r) => !r || typeof r.nome !== 'string' || !arquivos[r.fotoId])) throw new Error('Arquivo de modelos incompleto ou corrompido.');
  for (const m of p.modelos) {
    const faltando = arquivosDaPagina(m.pagina).fotos.filter((id) => !arquivos[id]);
    if (faltando.length) throw new Error(`Faltam ${faltando.length === 1 ? '1 imagem' : `${faltando.length} imagens`} no arquivo do modelo "${m.nome}".`);
  }
  return { app: 'crochezinho-modelos', versao: 1, modelos: p.modelos, arquivos, recursos };
}
