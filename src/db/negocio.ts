/** Gastos gerais e catálogo de modelos. */
import { db, novoId } from './db.ts';
import { CAPA_PADRAO, criarProjeto } from './repo.ts';
import type { Gasto, Id, Modelo } from './types.ts';

const agora = () => Date.now();
const ativo = <T extends { excluidoEm: number | null }>(r: T) => !r.excluidoEm;

// ---------- Gastos ----------

export type CamposGasto = Pick<Gasto, 'valorCentavos' | 'categoria' | 'descricao' | 'dia'>;

export async function listarGastos(): Promise<Gasto[]> {
  return (await db.gastos.toArray()).filter(ativo);
}

export async function criarGasto(c: CamposGasto): Promise<Id> {
  const t = agora();
  const gasto: Gasto = {
    id: novoId(),
    valorCentavos: Math.max(0, Math.round(c.valorCentavos)),
    categoria: c.categoria,
    descricao: c.descricao.trim(),
    dia: c.dia,
    criadoEm: t,
    atualizadoEm: t,
    excluidoEm: null
  };
  await db.gastos.add(gasto);
  return gasto.id;
}

export async function editarGasto(id: Id, c: CamposGasto): Promise<void> {
  await db.gastos.update(id, { ...c, valorCentavos: Math.max(0, Math.round(c.valorCentavos)), descricao: c.descricao.trim(), atualizadoEm: agora() });
}

export async function excluirGasto(id: Id): Promise<void> {
  const t = agora();
  await db.gastos.update(id, { excluidoEm: t, atualizadoEm: t });
}

export async function restaurarGasto(id: Id): Promise<void> {
  await db.gastos.update(id, { excluidoEm: null, atualizadoEm: agora() });
}

// ---------- Catálogo ----------

export type CamposModelo = Pick<Modelo, 'nome' | 'tipo' | 'agulha' | 'capaCor' | 'fotoId' | 'receitaUrl' | 'anotacoes' | 'precoCentavos'>;

export async function listarModelos(): Promise<Modelo[]> {
  return (await db.modelos.toArray()).filter(ativo);
}

export async function criarModelo(c: Partial<CamposModelo> & { nome: string }): Promise<Id> {
  const t = agora();
  const modelo: Modelo = {
    id: novoId(),
    tipo: 'Amigurumi',
    agulha: '',
    capaCor: CAPA_PADRAO,
    fotoId: null,
    receitaUrl: '',
    anotacoes: '',
    precoCentavos: null,
    ...c,
    nome: c.nome.trim() || 'Modelo',
    criadoEm: t,
    atualizadoEm: t,
    excluidoEm: null
  };
  await db.modelos.add(modelo);
  return modelo.id;
}

export async function editarModelo(id: Id, c: CamposModelo): Promise<void> {
  await db.modelos.update(id, {
    ...c,
    nome: c.nome.trim() || 'Modelo',
    receitaUrl: c.receitaUrl.trim(),
    precoCentavos: c.precoCentavos && c.precoCentavos > 0 ? Math.round(c.precoCentavos) : null,
    atualizadoEm: agora()
  });
}

/** Tira do catálogo. Os projetos continuam existindo; só deixam de apontar para um modelo visível. */
export async function excluirModelo(id: Id): Promise<void> {
  const t = agora();
  await db.modelos.update(id, { excluidoEm: t, atualizadoEm: t });
}

export async function restaurarModelo(id: Id): Promise<void> {
  await db.modelos.update(id, { excluidoEm: null, atualizadoEm: agora() });
}

export async function ligarAoModelo(projetoId: Id, modeloId: Id | null): Promise<void> {
  await db.projetos.update(projetoId, { modeloId, atualizadoEm: agora() });
}

/** Projeto novo (ou encomenda, com cliente) a partir de um modelo. */
export async function projetoDoModelo(modeloId: Id, cliente = ''): Promise<Id> {
  const m = await db.modelos.get(modeloId);
  if (!m) throw new Error('Modelo não encontrado.');
  return criarProjeto(m.nome, {
    tipo: m.tipo,
    agulha: m.agulha,
    capaCor: m.capaCor,
    fotoId: m.fotoId,
    receitaUrl: m.receitaUrl,
    cliente: cliente.trim(),
    modeloId: m.id
  });
}
