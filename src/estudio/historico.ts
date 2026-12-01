/** Desfazer e refazer: guarda cópias inteiras da página (são pequenas). */
export interface Historico<T> {
  passado: T[];
  futuro: T[];
}

export const LIMITE_HISTORICO = 100;

export const historicoVazio = <T>(): Historico<T> => ({ passado: [], futuro: [] });

/** Guarda o estado de antes de uma mudança. */
export function registrar<T>(h: Historico<T>, antes: T, limite = LIMITE_HISTORICO): Historico<T> {
  const passado = [...h.passado, antes];
  return { passado: passado.length > limite ? passado.slice(passado.length - limite) : passado, futuro: [] };
}

export function desfazer<T>(h: Historico<T>, atual: T): { h: Historico<T>; estado: T } | null {
  if (!h.passado.length) return null;
  const estado = h.passado[h.passado.length - 1];
  return { h: { passado: h.passado.slice(0, -1), futuro: [atual, ...h.futuro] }, estado };
}

export function refazer<T>(h: Historico<T>, atual: T): { h: Historico<T>; estado: T } | null {
  if (!h.futuro.length) return null;
  const [estado, ...resto] = h.futuro;
  return { h: { passado: [...h.passado, atual], futuro: resto }, estado };
}
