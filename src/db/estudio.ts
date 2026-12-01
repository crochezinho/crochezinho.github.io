/** Artes do Estúdio e a biblioteca da marca. */
import { prepararImagemArte } from '../app/foto.ts';
import { normalizarSvg } from '../domain/arquivos.ts';
import { comIdsNovos } from '../estudio/formatos.ts';
import type { Pagina } from '../estudio/tipos.ts';
import { db, novoId } from './db.ts';
import { lerConfig, salvarConfig } from './repo.ts';
import { guardarFoto } from './sync.ts';
import type { Arte, Id, Recurso } from './types.ts';

const agora = () => Date.now();
const ativo = <T extends { excluidoEm: number | null }>(r: T) => !r.excluidoEm;

export async function listarArtes(): Promise<Arte[]> {
  return (await db.artes.toArray()).filter(ativo).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}

export async function lerArte(id: Id): Promise<Arte | undefined> {
  const a = await db.artes.get(id);
  return a && !a.excluidoEm ? a : undefined;
}

export async function criarArte(nome: string, pagina: Pagina): Promise<Id> {
  const t = agora();
  const arte: Arte = { id: novoId(), nome: nome.trim() || 'Arte sem nome', pagina, criadoEm: t, atualizadoEm: t, excluidoEm: null };
  await db.artes.add(arte);
  return arte.id;
}

export async function salvarPagina(id: Id, pagina: Pagina): Promise<void> {
  await db.artes.update(id, { pagina, atualizadoEm: agora() });
}

export async function renomearArte(id: Id, nome: string): Promise<void> {
  await db.artes.update(id, { nome: nome.trim() || 'Arte sem nome', atualizadoEm: agora() });
}

export async function duplicarArte(id: Id): Promise<Id | null> {
  const a = await db.artes.get(id);
  if (!a) return null;
  return criarArte(`${a.nome} (cópia)`, { ...structuredClone(a.pagina), elementos: a.pagina.elementos.map(comIdsNovos) });
}

export async function excluirArte(id: Id): Promise<void> {
  const t = agora();
  await db.artes.update(id, { excluidoEm: t, atualizadoEm: t });
}

export async function restaurarArte(id: Id): Promise<void> {
  await db.artes.update(id, { excluidoEm: null, atualizadoEm: agora() });
}

// ---------- Biblioteca da marca ----------

export async function listarRecursos(): Promise<Recurso[]> {
  return (await db.recursos.toArray()).filter(ativo).sort((a, b) => b.criadoEm - a.criadoEm);
}

const semExtensao = (nome: string) => nome.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();

export async function adicionarSvg(arquivo: File): Promise<Recurso> {
  if (arquivo.size > 3 * 1024 * 1024) throw new Error('SVG grande demais (até 3 MB).');
  const { svg, largura, altura } = normalizarSvg(await arquivo.text());
  const fotoId = await guardarFoto(new Blob([svg], { type: 'image/svg+xml' }));
  const t = agora();
  const r: Recurso = { id: novoId(), nome: semExtensao(arquivo.name) || 'Marca', fotoId, largura, altura, criadoEm: t, atualizadoEm: t, excluidoEm: null };
  await db.recursos.add(r);
  return r;
}

export async function excluirRecurso(id: Id): Promise<void> {
  const t = agora();
  await db.recursos.update(id, { excluidoEm: t, atualizadoEm: t });
}

export async function restaurarRecurso(id: Id): Promise<void> {
  await db.recursos.update(id, { excluidoEm: null, atualizadoEm: agora() });
}

export const CHAVE_CORES_MARCA = 'marca.cores';

export const lerCoresDaMarca = () => lerConfig<string[]>(CHAVE_CORES_MARCA, []);

export async function salvarCoresDaMarca(cores: string[]): Promise<void> {
  await salvarConfig(CHAVE_CORES_MARCA, [...new Set(cores.map((c) => c.toLowerCase()))].slice(0, 24));
}

// ---------- Imagens ----------

export async function guardarImagemArte(arquivo: File): Promise<{ fotoId: string; largura: number; altura: number }> {
  const { blob, largura, altura } = await prepararImagemArte(arquivo);
  return { fotoId: await guardarFoto(blob), largura, altura };
}
