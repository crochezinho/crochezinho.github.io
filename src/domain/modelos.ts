/** Catálogo: os modelos que você já faz, separados de cada projeto. */

export interface FeitoDoModelo {
  modeloId?: string | null;
  quantidade: number;
  /** Tempo cronometrado do projeto inteiro. */
  minutos: number;
  /** Valor combinado da encomenda inteira (0 quando não houve). */
  valorCentavos: number;
  concluido: boolean;
  /** Data mais recente do projeto: entrega, conclusão ou criação. */
  quando: number;
  /** Valor por hora que a encomenda rendeu, quando já foi entregue. */
  horaReal: number | null;
}

export interface ResumoModelo {
  /** Projetos feitos a partir do modelo. */
  vezes: number;
  pecas: number;
  /** Média de tempo por peça nos projetos concluídos com tempo. */
  minutosPorPeca: number | null;
  /** Valor por peça da encomenda mais recente com valor combinado. */
  ultimoValorPorPeca: number | null;
  /** Média do valor por hora real das encomendas entregues. */
  horaMedia: number | null;
  ultimaEm: number | null;
}

const q = (n: number) => Math.max(1, Math.floor(n) || 1);
const media = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export function resumoDoModelo(modeloId: string, feitos: FeitoDoModelo[]): ResumoModelo {
  const deste = feitos.filter((f) => f.modeloId === modeloId).sort((a, b) => b.quando - a.quando);
  const comTempo = deste.filter((f) => f.concluido && f.minutos > 0);
  const comValor = deste.find((f) => f.valorCentavos > 0);
  return {
    vezes: deste.length,
    pecas: deste.reduce((s, f) => s + q(f.quantidade), 0),
    minutosPorPeca: media(comTempo.map((f) => f.minutos / q(f.quantidade))),
    ultimoValorPorPeca: comValor ? Math.round(comValor.valorCentavos / q(comValor.quantidade)) : null,
    horaMedia: media(deste.filter((f) => f.horaReal !== null).map((f) => f.horaReal!)),
    ultimaEm: deste[0]?.quando ?? null
  };
}

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function buscarModelos<T extends { nome: string; tipo: string; anotacoes?: string }>(modelos: T[], busca: string): T[] {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  if (!termos.length) return modelos;
  return modelos.filter((m) => {
    const alvo = semAcento(`${m.nome} ${m.tipo} ${m.anotacoes ?? ''}`);
    return termos.every((t) => alvo.includes(t));
  });
}

/** Mais usados recentemente primeiro; os nunca usados, pela data de criação. */
export function ordenarModelos<T extends { id: string; criadoEm: number }>(modelos: T[], resumos: Map<string, ResumoModelo>): T[] {
  const chave = (m: T) => resumos.get(m.id)?.ultimaEm ?? m.criadoEm;
  return [...modelos].sort((a, b) => chave(b) - chave(a));
}

export const LIMITE_FOTOS_REF = 15;

/** Junta fotos novas às que já existem, sem repetir e sem passar do limite. */
export function juntarFotos(atuais: string[], novas: string[], limite = LIMITE_FOTOS_REF): { fotos: string[]; sobraram: number } {
  const fotos = [...atuais];
  let sobraram = 0;
  for (const id of novas) {
    if (fotos.includes(id)) continue;
    if (fotos.length >= limite) sobraram++;
    else fotos.push(id);
  }
  return { fotos, sobraram };
}
