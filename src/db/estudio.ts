/** Artes do Estúdio e a biblioteca da marca. */
import { lerFoto, prepararImagemArte } from '../app/foto.ts';
import { normalizarSvg } from '../domain/arquivos.ts';
import { comIdsNovos } from '../estudio/formatos.ts';
import { arquivosDaPagina, lerPacoteModelos, remapearPagina, type PacoteModelos } from '../estudio/pacoteModelos.ts';
import type { Pagina } from '../estudio/tipos.ts';
import { db, novoId } from './db.ts';
import { lerConfig, salvarConfig } from './repo.ts';
import { guardarFoto } from './sync.ts';
import type { Arte, Id, Recurso } from './types.ts';

const agora = () => Date.now();
const ativo = <T extends { excluidoEm: number | null }>(r: T) => !r.excluidoEm;

const recentes = (a: Arte, b: Arte) => b.atualizadoEm - a.atualizadoEm;

export async function listarArtes(): Promise<Arte[]> {
  return (await db.artes.toArray()).filter((a) => ativo(a) && !a.modelo).sort(recentes);
}

export async function listarModelosDeArte(): Promise<Arte[]> {
  return (await db.artes.toArray()).filter((a) => ativo(a) && a.modelo).sort(recentes);
}

/** Cópia da página com ids novos nos elementos. */
export const copiarPagina = (p: Pagina): Pagina => ({ ...structuredClone(p), elementos: p.elementos.map(comIdsNovos) });

export async function lerArte(id: Id): Promise<Arte | undefined> {
  const a = await db.artes.get(id);
  return a && !a.excluidoEm ? a : undefined;
}

export async function criarArte(nome: string, pagina: Pagina, modelo = false): Promise<Id> {
  const t = agora();
  const arte: Arte = { id: novoId(), nome: nome.trim() || 'Arte sem nome', pagina, criadoEm: t, atualizadoEm: t, excluidoEm: null, ...(modelo ? { modelo: true } : {}) };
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
  return criarArte(`${a.nome} (cópia)`, copiarPagina(a.pagina), !!a.modelo);
}

export const salvarComoModelo = (nome: string, pagina: Pagina) => criarArte(nome, copiarPagina(pagina), true);

/** Arte nova a partir de um modelo, toda editável (o modelo fica como estava). */
export async function arteDoModelo(modeloId: Id): Promise<Id | null> {
  const m = await db.artes.get(modeloId);
  if (!m) return null;
  return criarArte(m.nome, copiarPagina(m.pagina));
}

const paraDataUri = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => erro(new Error('Não foi possível ler um arquivo do modelo.'));
    r.readAsDataURL(b);
  });

/** Arquivo .json com os modelos e tudo o que eles usam (imagens e SVGs da marca). */
export async function exportarModelos(ids: Id[]): Promise<Blob> {
  const modelos = (await db.artes.bulkGet(ids)).filter((a): a is Arte => !!a);
  const pacote: PacoteModelos = { app: 'crochezinho-modelos', versao: 1, modelos: [], arquivos: {}, recursos: {} };
  for (const m of modelos) {
    pacote.modelos.push({ nome: m.nome, pagina: m.pagina });
    const { fotos, recursos } = arquivosDaPagina(m.pagina);
    for (const id of fotos) {
      if (pacote.arquivos[id]) continue;
      const blob = await lerFoto(id);
      if (!blob) throw new Error(`Uma imagem do modelo "${m.nome}" ainda não chegou neste aparelho.`);
      pacote.arquivos[id] = await paraDataUri(blob);
    }
    for (const id of recursos) {
      const r = await db.recursos.get(id);
      const el = m.pagina.elementos.find((e) => e.tipo === 'svg' && e.recursoId === id);
      if (el && el.tipo === 'svg') pacote.recursos[id] = { nome: r?.nome ?? 'Marca', largura: r?.largura ?? el.w, altura: r?.altura ?? el.h, fotoId: el.fotoId };
    }
  }
  return new Blob([JSON.stringify(pacote)], { type: 'application/json' });
}

/** Lê um arquivo de modelos: guarda as imagens e SVGs neste aparelho e cria os modelos. */
export async function importarModelos(arquivo: File): Promise<number> {
  let pacote: PacoteModelos;
  try {
    pacote = lerPacoteModelos(JSON.parse(await arquivo.text()));
  } catch (e) {
    throw new Error(e instanceof SyntaxError ? 'Este arquivo não é um arquivo de modelos do Crochêzinho.' : (e as Error).message);
  }
  const fotos = new Map<string, string>();
  for (const [antigo, uri] of Object.entries(pacote.arquivos)) {
    const blob = await (await fetch(uri)).blob();
    fotos.set(antigo, await guardarFoto(blob));
  }
  const recursos = new Map<string, string>();
  const t = agora();
  for (const [antigo, r] of Object.entries(pacote.recursos)) {
    const novo: Recurso = { id: novoId(), nome: r.nome, fotoId: fotos.get(r.fotoId)!, largura: r.largura, altura: r.altura, criadoEm: t, atualizadoEm: t, excluidoEm: null };
    await db.recursos.add(novo);
    recursos.set(antigo, novo.id);
  }
  for (const m of pacote.modelos) await criarArte(m.nome, copiarPagina(remapearPagina(m.pagina, fotos, recursos)), true);
  return pacote.modelos.length;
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
