import type { BaseFinanceira } from '../db/repo.ts';
import type { Modelo, Projeto, Sessao } from '../db/types.ts';
import { vendaDe } from '../domain/financeiro.ts';
import { resumoDoModelo, type FeitoDoModelo, type ResumoModelo } from '../domain/modelos.ts';
import { totalDoProjeto } from '../domain/tempo.ts';
import { divisaoDe } from './financeiro.ts';

export function feitosDosProjetos(projetos: Projeto[], sessoes: Sessao[], base: BaseFinanceira, agora: number): FeitoDoModelo[] {
  return projetos
    .filter((p) => p.modeloId)
    .map((p) => {
      const v = p.venda ? vendaDe(p) : null;
      const d = p.entregueEm && v && v.valorCentavos > 0 ? divisaoDe(p, sessoes, base, agora) : null;
      return {
        modeloId: p.modeloId,
        quantidade: p.quantidade ?? 1,
        minutos: totalDoProjeto(sessoes, p.id, agora) / 60_000,
        valorCentavos: v?.valorCentavos ?? 0,
        concluido: p.status === 'concluido',
        quando: p.entregueEm ?? p.concluidoEm ?? p.criadoEm,
        horaReal: d?.horaReal ?? null
      };
    });
}

export function resumosDosModelos(modelos: Modelo[], feitos: FeitoDoModelo[]): Map<string, ResumoModelo> {
  return new Map(modelos.map((m) => [m.id, resumoDoModelo(m.id, feitos)]));
}

/** Preço para mostrar no cartão: o de tabela, ou o da última venda. */
export const precoDoModelo = (m: Modelo, r: ResumoModelo | undefined): number | null => m.precoCentavos ?? r?.ultimoValorPorPeca ?? null;
