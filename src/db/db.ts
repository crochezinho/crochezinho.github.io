import Dexie, { type EntityTable } from 'dexie';
import { normalizarNovelo, normalizarProjeto } from '../domain/migracao.ts';
import type { Arte, Config, Foto, Gasto, Modelo, Novelo, Projeto, Recurso, Sessao } from './types';

export class CrochezinhoDB extends Dexie {
  projetos!: EntityTable<Projeto, 'id'>;
  sessoes!: EntityTable<Sessao, 'id'>;
  novelos!: EntityTable<Novelo, 'id'>;
  config!: EntityTable<Config, 'chave'>;
  fotos!: EntityTable<Foto, 'id'>;
  gastos!: EntityTable<Gasto, 'id'>;
  modelos!: EntityTable<Modelo, 'id'>;
  artes!: EntityTable<Arte, 'id'>;
  recursos!: EntityTable<Recurso, 'id'>;

  constructor() {
    super('crochezinho');
    this.version(1).stores({
      projetos: 'id, status, atualizadoEm',
      sessoes: 'id, projetoId, inicio, atualizadoEm',
      novelos: 'id, marca, atualizadoEm',
      config: 'chave'
    });
    this.version(2)
      .stores({ novelos: 'id, marca, tipo, atualizadoEm' })
      .upgrade(async (tx) => {
        const novelos = await tx.table('novelos').toArray();
        await tx.table('novelos').bulkPut(novelos.map(normalizarNovelo));
        const projetos = await tx.table('projetos').toArray();
        await tx.table('projetos').bulkPut(projetos.map(normalizarProjeto));
        const agrupar = await tx.table('config').get('novelos.agrupar');
        if (agrupar && agrupar.valor === 'cor') await tx.table('config').delete('novelos.agrupar');
      });
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        const projetos = await tx.table('projetos').toArray();
        await tx.table('projetos').bulkPut(projetos.map(normalizarProjeto));
      });
    this.version(4)
      .stores({ fotos: 'id' })
      .upgrade(async (tx) => {
        const projetos = await tx.table('projetos').toArray();
        await tx.table('projetos').bulkPut(projetos.map(normalizarProjeto));
        const novelos = await tx.table('novelos').toArray();
        await tx.table('novelos').bulkPut(novelos.map(normalizarNovelo));
      });
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        const projetos = await tx.table('projetos').toArray();
        await tx.table('projetos').bulkPut(projetos.map(normalizarProjeto));
      });
    this.version(6)
      .stores({})
      .upgrade(async (tx) => {
        const novelos = await tx.table('novelos').toArray();
        await tx.table('novelos').bulkPut(novelos.map(normalizarNovelo));
      });
    this.version(7)
      .stores({ gastos: 'id, dia, atualizadoEm', modelos: 'id, atualizadoEm' })
      .upgrade(async (tx) => {
        const projetos = await tx.table('projetos').toArray();
        await tx.table('projetos').bulkPut(projetos.map(normalizarProjeto));
      });
    this.version(8).stores({ artes: 'id, atualizadoEm', recursos: 'id, atualizadoEm' });
  }
}

export const db = new CrochezinhoDB();

export const novoId = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export async function pedirArmazenamentoPersistente(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
