/** Estúdio: editor de artes (posts, stories, etiquetas) com a marca da usuária. */

export type TipoElemento = 'texto' | 'forma' | 'imagem' | 'svg';
export type Alinhamento = 'left' | 'center' | 'right';
export type Forma = 'retangulo' | 'elipse' | 'triangulo' | 'linha';
export type Ajuste = 'cobrir' | 'conter';

interface Base {
  id: string;
  tipo: TipoElemento;
  /** Nome na lista de camadas (opcional). */
  nome?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Graus, sentido horário. */
  rot: number;
  /** 0 a 1. */
  opacidade: number;
  bloqueado?: boolean;
  oculto?: boolean;
}

export interface ElementoTexto extends Base {
  tipo: 'texto';
  texto: string;
  fonte: string;
  tamanho: number;
  peso: number;
  cor: string;
  alinhamento: Alinhamento;
  /** Multiplicador do tamanho. */
  entrelinha: number;
  /** Em px. */
  espacamento: number;
  maiusculas?: boolean;
}

export interface ElementoForma extends Base {
  tipo: 'forma';
  forma: Forma;
  preenchimento: string | null;
  borda: string | null;
  espessuraBorda: number;
  /** Cantos arredondados (retângulo). */
  raio: number;
}

export interface ElementoImagem extends Base {
  tipo: 'imagem';
  /** Arquivo guardado como as fotos do app (sincroniza junto). */
  fotoId: string;
  ajuste: Ajuste;
  raio: number;
  espelhar?: boolean;
}

export interface ElementoSvg extends Base {
  tipo: 'svg';
  /** Item da biblioteca da marca. */
  recursoId: string;
  /** O arquivo do SVG (guardado como as fotos), para desenhar mesmo se o item sair da biblioteca. */
  fotoId: string;
  /** Pinta o desenho inteiro com uma cor só (null = cores originais). */
  cor: string | null;
  espelhar?: boolean;
}

export type Elemento = ElementoTexto | ElementoForma | ElementoImagem | ElementoSvg;

export interface Pagina {
  largura: number;
  altura: number;
  fundo: string;
  elementos: Elemento[];
}

/** Um modelo pronto: uma página com nome. Ao usar, vira uma arte nova, toda editável. */
export interface ModeloPronto {
  id: string;
  nome: string;
  formato: string;
  pagina: Pagina;
}

export interface Caixa {
  x: number;
  y: number;
  w: number;
  h: number;
}
