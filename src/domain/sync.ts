/** 4: gastos, modelos do catálogo, artes e biblioteca da marca. Um pacote 3 (sem essas listas) continua sendo lido. */
export const VERSAO_PACOTE = 4;

export const CONFIG_SINCRONIZADA = ['nome', 'valorHoraCentavos', 'margemPct', 'calc.comShopee', 'valorHora.conta', 'orcamento.estilo', 'orcamento.logo', 'marca.cores'];

export const PREFIXO_EMBALAGEM = 'embalagem.';
export const PREFIXO_CLIENTE = 'cliente.';

export function ehConfigSincronizada(chave: string): boolean {
  return CONFIG_SINCRONIZADA.includes(chave) || chave.startsWith(PREFIXO_EMBALAGEM) || chave.startsWith(PREFIXO_CLIENTE);
}

interface ComData {
  id: string;
  atualizadoEm: number;
}

export interface ConfigItem {
  chave: string;
  valor: unknown;
  atualizadoEm?: number;
}

export interface Pacote<P extends ComData = ComData, S extends ComData = ComData, N extends ComData = ComData, G extends ComData = ComData, M extends ComData = ComData> {
  app: 'crochezinho';
  versao: number;
  geradoEm: number;
  projetos: P[];
  sessoes: S[];
  novelos: N[];
  config: ConfigItem[];
  gastos?: G[];
  modelos?: M[];
  artes?: ComData[];
  recursos?: ComData[];
}

export interface ResultadoTabela<T> {
  resultado: T[];
  paraLocal: T[];
  remotoMudou: boolean;
}

export function mesclarTabela<T>(local: T[], remoto: T[], chave: (x: T) => string, data: (x: T) => number): ResultadoTabela<T> {
  const mapa = new Map<string, T>();
  for (const r of remoto) mapa.set(chave(r), r);
  const paraLocal: T[] = [];
  let remotoMudou = false;
  const vistos = new Set<string>();

  for (const l of local) {
    const k = chave(l);
    vistos.add(k);
    const r = mapa.get(k);
    if (!r || data(l) > data(r)) {
      mapa.set(k, l);
      remotoMudou = true;
    } else if (data(r) > data(l)) {
      paraLocal.push(r);
    }
  }
  for (const r of remoto) if (!vistos.has(chave(r))) paraLocal.push(r);

  return { resultado: [...mapa.values()], paraLocal, remotoMudou };
}

export interface ResultadoMescla<P extends ComData, S extends ComData, N extends ComData, G extends ComData = ComData, M extends ComData = ComData> {
  pacote: Pacote<P, S, N, G, M>;
  paraLocal: { projetos: P[]; sessoes: S[]; novelos: N[]; config: ConfigItem[]; gastos: G[]; modelos: M[]; artes: ComData[]; recursos: ComData[] };
  remotoMudou: boolean;
}

export function mesclarPacotes<P extends ComData, S extends ComData, N extends ComData, G extends ComData = ComData, M extends ComData = ComData>(
  local: Pacote<P, S, N, G, M>,
  remoto: Pacote<P, S, N, G, M> | null,
  agora: number
): ResultadoMescla<P, S, N, G, M> {
  const r = remoto ?? { ...local, projetos: [], sessoes: [], novelos: [], config: [], gastos: [], modelos: [], artes: [], recursos: [] };
  const porId = (x: ComData) => x.id;
  const porData = (x: ComData) => x.atualizadoEm ?? 0;
  const projetos = mesclarTabela(local.projetos, r.projetos, porId, porData);
  const sessoes = mesclarTabela(local.sessoes, r.sessoes, porId, porData);
  const novelos = mesclarTabela(local.novelos, r.novelos, porId, porData);
  const gastos = mesclarTabela(local.gastos ?? [], r.gastos ?? [], porId, porData);
  const modelos = mesclarTabela(local.modelos ?? [], r.modelos ?? [], porId, porData);
  const artes = mesclarTabela(local.artes ?? [], r.artes ?? [], porId, porData);
  const recursos = mesclarTabela(local.recursos ?? [], r.recursos ?? [], porId, porData);
  const config = mesclarTabela(
    local.config.filter((c) => ehConfigSincronizada(c.chave)),
    r.config.filter((c) => ehConfigSincronizada(c.chave)),
    (c) => c.chave,
    (c) => c.atualizadoEm ?? 0
  );
  return {
    pacote: {
      app: 'crochezinho',
      versao: VERSAO_PACOTE,
      geradoEm: agora,
      projetos: projetos.resultado,
      sessoes: sessoes.resultado,
      novelos: novelos.resultado,
      config: config.resultado,
      gastos: gastos.resultado,
      modelos: modelos.resultado,
      artes: artes.resultado,
      recursos: recursos.resultado
    },
    paraLocal: {
      projetos: projetos.paraLocal,
      sessoes: sessoes.paraLocal,
      novelos: novelos.paraLocal,
      config: config.paraLocal,
      gastos: gastos.paraLocal,
      modelos: modelos.paraLocal,
      artes: artes.paraLocal,
      recursos: recursos.paraLocal
    },
    remotoMudou:
      !remoto || projetos.remotoMudou || sessoes.remotoMudou || novelos.remotoMudou || config.remotoMudou || gastos.remotoMudou || modelos.remotoMudou || artes.remotoMudou || recursos.remotoMudou
  };
}

export function validarPacote(obj: unknown): Pacote {
  const p = obj as Partial<Pacote> | null;
  if (!p || typeof p !== 'object' || p.app !== 'crochezinho') throw new Error('Este arquivo não é um backup do Crochêzinho.');
  if (typeof p.versao !== 'number' || p.versao > VERSAO_PACOTE) throw new Error('Backup de uma versão mais nova do app. Atualize o app e tente de novo.');
  for (const t of ['projetos', 'sessoes', 'novelos', 'config'] as const) {
    if (!Array.isArray(p[t])) throw new Error('Backup incompleto ou corrompido.');
  }
  for (const t of ['gastos', 'modelos', 'artes', 'recursos'] as const) {
    if (p[t] !== undefined && !Array.isArray(p[t])) throw new Error('Backup incompleto ou corrompido.');
  }
  for (const t of ['projetos', 'sessoes', 'novelos', 'gastos', 'modelos', 'artes', 'recursos'] as const) {
    for (const r of p[t] ?? []) {
      if (!r || typeof r.id !== 'string' || typeof r.atualizadoEm !== 'number') throw new Error('Backup incompleto ou corrompido.');
    }
  }
  return p as Pacote;
}

export function textoParaBase64(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ParaTexto(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
