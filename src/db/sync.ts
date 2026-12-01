import { VERSAO_PACOTE, ehConfigSincronizada, mesclarPacotes, validarPacote, type Pacote } from '../domain/sync.ts';
import { normalizarArte, normalizarGasto, normalizarModelo, normalizarNovelo, normalizarProjeto, normalizarRecurso } from '../domain/migracao.ts';
import { db, novoId } from './db.ts';
import { ErroGitHub, baixarFoto, enviarFoto, gravarRemoto, lerRemoto, testarConexao, type ConexaoGitHub } from './github.ts';
import { lerConfig, salvarConfig, apagarConfig } from './repo.ts';
import type { Arte, Gasto, Modelo, Novelo, Projeto, Recurso, Sessao } from './types.ts';

type PacoteApp = Pacote<Projeto, Sessao, Novelo, Gasto, Modelo>;

export const CHAVES_SYNC = {
  conexao: 'sync.conexao',
  /** Repositório onde estão as fotos marcadas como enviadas neste aparelho. Fica só no aparelho. */
  repoDasFotos: 'sync.repoDasFotos',
  ultimoEm: 'sync.ultimoEm',
  erro: 'sync.erro',
  backupEm: 'backup.ultimoEm'
};

export async function montarPacote(): Promise<PacoteApp> {
  const [projetos, sessoes, novelos, config, gastos, modelos, artes, recursos] = await Promise.all([
    db.projetos.toArray(),
    db.sessoes.toArray(),
    db.novelos.toArray(),
    db.config.toArray(),
    db.gastos.toArray(),
    db.modelos.toArray(),
    db.artes.toArray(),
    db.recursos.toArray()
  ]);
  return {
    app: 'crochezinho',
    versao: VERSAO_PACOTE,
    geradoEm: Date.now(),
    projetos,
    sessoes,
    novelos,
    config: config.filter((c) => ehConfigSincronizada(c.chave)),
    gastos,
    modelos,
    artes,
    recursos
  };
}

async function mesclarComLocal(remoto: PacoteApp | null) {
  const local = await montarPacote();
  const m = mesclarPacotes(local, remoto, Date.now());
  const { sessoes, config } = m.paraLocal;
  const projetos = m.paraLocal.projetos.map(normalizarProjeto);
  const novelos = m.paraLocal.novelos.map(normalizarNovelo);
  const gastos = m.paraLocal.gastos.map(normalizarGasto);
  const modelos = m.paraLocal.modelos.map(normalizarModelo);
  const artes = (m.paraLocal.artes as Arte[]).map(normalizarArte);
  const recursos = (m.paraLocal.recursos as Recurso[]).map(normalizarRecurso);
  if (projetos.length || sessoes.length || novelos.length || config.length || gastos.length || modelos.length || artes.length || recursos.length) {
    await db.transaction('rw', [db.projetos, db.sessoes, db.novelos, db.config, db.gastos, db.modelos, db.artes, db.recursos], async () => {
      await db.projetos.bulkPut(projetos);
      await db.sessoes.bulkPut(sessoes);
      await db.novelos.bulkPut(novelos);
      await db.config.bulkPut(config);
      await db.gastos.bulkPut(gastos);
      await db.modelos.bulkPut(modelos);
      await db.artes.bulkPut(artes);
      await db.recursos.bulkPut(recursos);
    });
  }
  return m;
}

export async function lerConexao(): Promise<ConexaoGitHub | null> {
  return lerConfig<ConexaoGitHub | null>(CHAVES_SYNC.conexao, null);
}

export async function salvarConexao(c: ConexaoGitHub | null): Promise<void> {
  if (c) await salvarConfig(CHAVES_SYNC.conexao, c);
  else {
    await apagarConfig(CHAVES_SYNC.conexao);
    await apagarConfig(CHAVES_SYNC.ultimoEm);
    await apagarConfig(CHAVES_SYNC.erro);
  }
}

const nomeDoAparelho = () => {
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  return 'computador';
};

let emAndamento: Promise<ResultadoSync> | null = null;

export type ResultadoSync = { ok: true; recebidos: number; enviou: boolean } | { ok: false; erro: string } | { ok: 'sem-conexao' };

export function sincronizar(): Promise<ResultadoSync> {
  emAndamento ??= executar().finally(() => (emAndamento = null));
  return emAndamento;
}

async function executar(tentativa = 1): Promise<ResultadoSync> {
  const conexao = await lerConexao();
  if (!conexao) return { ok: 'sem-conexao' };
  try {
    if (!(await lerConfig<string | null>(CHAVES_SYNC.repoDasFotos, null))) await salvarConfig(CHAVES_SYNC.repoDasFotos, conexao.repo);
    await enviarFotosPendentes(conexao);
    const { pacote: remoto, sha } = await lerRemoto(conexao);
    const m = await mesclarComLocal(remoto as PacoteApp | null);
    if (m.remotoMudou) await gravarRemoto(conexao, m.pacote, sha, nomeDoAparelho());
    await salvarConfig(CHAVES_SYNC.ultimoEm, Date.now());
    await apagarConfig(CHAVES_SYNC.erro);
    await limparFotosOrfas().catch(() => 0);
    const p = m.paraLocal;
    return { ok: true, recebidos: p.projetos.length + p.sessoes.length + p.novelos.length + p.config.length + p.gastos.length + p.modelos.length + p.artes.length + p.recursos.length, enviou: m.remotoMudou };
  } catch (e) {
    if (e instanceof ErroGitHub && e.status === 409 && tentativa < 3) return executar(tentativa + 1);
    const erro = e instanceof Error ? e.message : 'Erro desconhecido ao sincronizar.';
    await salvarConfig(CHAVES_SYNC.erro, erro);
    return { ok: false, erro };
  }
}

/** Arquivos citados por algum registro: capas, fotos de referência, biblioteca da marca e imagens das artes. */
async function fotosCitadas(soAtivos: boolean): Promise<Set<string>> {
  const [projetos, novelos, modelos, recursos, artes] = await Promise.all([
    db.projetos.toArray(),
    db.novelos.toArray(),
    db.modelos.toArray(),
    db.recursos.toArray(),
    db.artes.toArray()
  ]);
  const ids = new Set<string>();
  for (const r of [...projetos, ...novelos, ...modelos]) {
    if (soAtivos && r.excluidoEm) continue;
    if (r.fotoId) ids.add(r.fotoId);
  }
  for (const p of projetos) {
    if (soAtivos && p.excluidoEm) continue;
    for (const id of p.fotosRef ?? []) ids.add(id);
  }
  for (const r of recursos) if (!(soAtivos && r.excluidoEm) && r.fotoId) ids.add(r.fotoId);
  for (const a of artes) {
    if (soAtivos && a.excluidoEm) continue;
    for (const e of a.pagina?.elementos ?? []) if ((e.tipo === 'imagem' || e.tipo === 'svg') && e.fotoId) ids.add(e.fotoId);
  }
  return ids;
}

const fotosEmUso = () => fotosCitadas(true);

async function enviarFotosPendentes(conexao: ConexaoGitHub): Promise<void> {
  const emUso = await fotosEmUso();
  const pendentes = (await db.fotos.toArray()).filter((f) => !f.enviada && emUso.has(f.id));
  for (const f of pendentes) {
    await enviarFoto(conexao, f.id, f.blob, nomeDoAparelho());
    await db.fotos.update(f.id, { enviada: true });
  }
}

const DIA = 86_400_000;

export async function limparFotosOrfas(agora = Date.now()): Promise<number> {
  const emUso = await fotosEmUso();
  const citadas = await fotosCitadas(false);
  const orfas = (await db.fotos.toArray()).filter((f) => !emUso.has(f.id) && (f.enviada || (!citadas.has(f.id) && agora - f.criadoEm > DIA)));
  await db.fotos.bulkDelete(orfas.map((f) => f.id));
  return orfas.length;
}

/**
 * Ao conectar num repositório diferente do anterior, as fotos deste aparelho voltam a ser enviadas,
 * porque o repositório novo ainda não tem nenhuma.
 */
export async function prepararFotosParaRepo(repo: string): Promise<number> {
  const anterior = await lerConfig<string | null>(CHAVES_SYNC.repoDasFotos, null);
  await salvarConfig(CHAVES_SYNC.repoDasFotos, repo);
  if (anterior?.toLowerCase() === repo.toLowerCase()) return 0;
  return db.fotos.toCollection().modify({ enviada: false });
}

/** Traz para este aparelho todas as fotos em uso que ainda só estão no GitHub (antes de trocar de repositório). */
export async function baixarTodasAsFotos(aoAvancar?: (feitas: number, total: number) => void): Promise<{ total: number; baixadas: number; faltaram: number }> {
  const conexao = await lerConexao();
  if (!conexao) throw new Error('Conecte a sincronização primeiro.');
  const emUso = [...(await fotosEmUso())];
  const locais = new Set(await db.fotos.toCollection().primaryKeys());
  const pendentes = emUso.filter((id) => !locais.has(id));
  let baixadas = 0;
  let faltaram = 0;
  aoAvancar?.(0, pendentes.length);
  for (const [i, id] of pendentes.entries()) {
    try {
      const blob = await baixarFoto(conexao, id);
      if (blob) {
        await db.fotos.put({ id, blob, criadoEm: Date.now(), enviada: true });
        baixadas++;
      } else faltaram++;
    } catch (e) {
      if (e instanceof ErroGitHub && e.status === 0) throw e;
      faltaram++;
    }
    aoAvancar?.(i + 1, pendentes.length);
  }
  return { total: emUso.length, baixadas, faltaram };
}

export async function tamanhoDoRepo(): Promise<number | null> {
  const conexao = await lerConexao();
  if (!conexao) return null;
  return (await testarConexao(conexao)).tamanhoKb;
}

export async function guardarFoto(blob: Blob): Promise<string> {
  const id = novoId();
  await db.fotos.add({ id, blob, criadoEm: Date.now(), enviada: false });
  return id;
}

export async function obterFoto(id: string): Promise<Blob | null> {
  const local = await db.fotos.get(id);
  if (local) return local.blob;
  const conexao = await lerConexao();
  if (!conexao) return null;
  const blob = await baixarFoto(conexao, id);
  if (blob) await db.fotos.put({ id, blob, criadoEm: Date.now(), enviada: true });
  return blob;
}

export async function exportarBackup(): Promise<void> {
  const pacote = await montarPacote();
  const blob = new Blob([JSON.stringify(pacote, null, 1)], { type: 'application/json' });
  const data = new Date().toISOString().slice(0, 10);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `crochezinho-backup-${data}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await salvarConfig(CHAVES_SYNC.backupEm, Date.now());
}

export async function importarBackup(arquivo: File): Promise<{ projetos: number; novelos: number; gastos: number; modelos: number }> {
  let pacote: Pacote;
  try {
    pacote = validarPacote(JSON.parse(await arquivo.text()));
  } catch (e) {
    throw new Error(e instanceof SyntaxError ? 'Este arquivo não é um backup do Crochêzinho.' : (e as Error).message);
  }
  const m = await mesclarComLocal(pacote as PacoteApp);
  return { projetos: m.paraLocal.projetos.length, novelos: m.paraLocal.novelos.length, gastos: m.paraLocal.gastos.length, modelos: m.paraLocal.modelos.length };
}
