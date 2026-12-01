import type { ElementoTexto } from './tipos.ts';

export type Medir = (texto: string) => number;

/**
 * Quebra o texto em linhas que cabem na largura. Respeita as quebras de linha digitadas;
 * uma palavra maior que a largura é partida.
 */
export function quebrarLinhas(texto: string, largura: number, medir: Medir): string[] {
  const linhas: string[] = [];
  /** Parte uma palavra comprida; as partes cheias vão para `linhas` e a sobra é devolvida. */
  const partir = (palavra: string): string => {
    let pedaco = '';
    for (const letra of palavra) {
      if (pedaco && medir(pedaco + letra) > largura) {
        linhas.push(pedaco);
        pedaco = letra;
      } else pedaco += letra;
    }
    return pedaco;
  };
  for (const paragrafo of texto.split('\n')) {
    let atual = '';
    for (const palavra of paragrafo.split(/ +/)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (medir(tentativa) <= largura) {
        atual = tentativa;
        continue;
      }
      if (atual) linhas.push(atual);
      atual = medir(palavra) > largura && palavra.length > 1 ? partir(palavra) : palavra;
    }
    linhas.push(atual);
  }
  return linhas;
}

export const textoVisivel = (t: Pick<ElementoTexto, 'texto' | 'maiusculas'>) => (t.maiusculas ? t.texto.toLocaleUpperCase('pt-BR') : t.texto);

export const alturaDaLinha = (t: Pick<ElementoTexto, 'tamanho' | 'entrelinha'>) => t.tamanho * t.entrelinha;

export const alturaDoTexto = (linhas: number, t: Pick<ElementoTexto, 'tamanho' | 'entrelinha'>) => Math.max(1, linhas) * alturaDaLinha(t);

export const fonteCss = (t: Pick<ElementoTexto, 'fonte' | 'peso' | 'tamanho'>) => `${t.peso} ${t.tamanho}px "${t.fonte}"`;
