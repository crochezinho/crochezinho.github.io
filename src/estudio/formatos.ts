import { encaixar } from './geometria.ts';
import type { ElementoForma, ElementoImagem, ElementoSvg, ElementoTexto, Forma, Pagina } from './tipos.ts';

export interface Formato {
  id: string;
  nome: string;
  largura: number;
  altura: number;
  detalhe: string;
}

export const FORMATOS: Formato[] = [
  { id: 'post', nome: 'Post quadrado', largura: 1080, altura: 1080, detalhe: 'Instagram e WhatsApp' },
  { id: 'retrato', nome: 'Post retrato', largura: 1080, altura: 1350, detalhe: 'Instagram 4:5' },
  { id: 'stories', nome: 'Stories', largura: 1080, altura: 1920, detalhe: 'Stories e Reels' },
  { id: 'shopee', nome: 'Foto da Shopee', largura: 1000, altura: 1000, detalhe: 'Capa do anúncio' },
  { id: 'paisagem', nome: 'Paisagem', largura: 1920, altura: 1080, detalhe: 'Capa e banner' },
  { id: 'etiqueta', nome: 'Etiqueta 10 × 15 cm', largura: 1181, altura: 1772, detalhe: 'Para imprimir' },
  { id: 'cartao', nome: 'Cartão 9 × 5 cm', largura: 1063, altura: 591, detalhe: 'Cartão de visita' },
  { id: 'tag', nome: 'Tag 5 × 9 cm', largura: 591, altura: 1063, detalhe: 'Tag para a peça' },
  { id: 'a4', nome: 'A4', largura: 1240, altura: 1754, detalhe: 'Folha para imprimir' }
];

export const formatoDe = (id: string) => FORMATOS.find((f) => f.id === id);

export function nomeDoTamanho(p: Pick<Pagina, 'largura' | 'altura'>): string {
  const f = FORMATOS.find((x) => x.largura === p.largura && x.altura === p.altura);
  return f ? f.nome : `${p.largura} × ${p.altura}`;
}

export interface Fonte {
  familia: string;
  pesos: number[];
}

export const FONTES: Fonte[] = [
  { familia: 'Fredoka', pesos: [500, 600, 700] },
  { familia: 'Quicksand', pesos: [500, 700] },
  { familia: 'Nunito', pesos: [400, 600, 700, 800] },
  { familia: 'Georgia', pesos: [400, 700] }
];

export const NOMES_PESO: Record<number, string> = { 400: 'Normal', 500: 'Médio', 600: 'Seminegrito', 700: 'Negrito', 800: 'Extra' };

/** O peso disponível mais perto do pedido. */
export function pesoDisponivel(familia: string, peso: number): number {
  const f = FONTES.find((x) => x.familia === familia);
  if (!f) return peso;
  return f.pesos.reduce((m, p) => (Math.abs(p - peso) < Math.abs(m - peso) ? p : m), f.pesos[0]);
}

export const CORES_BASE = ['#43352f', '#ffffff', '#c98b86', '#a8645c', '#f3dad3', '#9cab8a', '#e6b86a', '#b5a0c0', '#f8efe8', '#000000'];

const novoId = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export type PresetTexto = 'titulo' | 'subtitulo' | 'corpo';

const PRESETS: Record<PresetTexto, { texto: string; fracao: number; fonte: string; peso: number }> = {
  titulo: { texto: 'Seu título', fracao: 0.09, fonte: 'Fredoka', peso: 600 },
  subtitulo: { texto: 'Um subtítulo', fracao: 0.05, fonte: 'Quicksand', peso: 700 },
  corpo: { texto: 'Escreva aqui o seu texto.', fracao: 0.032, fonte: 'Nunito', peso: 400 }
};

export function novoTexto(p: Pick<Pagina, 'largura' | 'altura'>, preset: PresetTexto, cor = '#43352f'): ElementoTexto {
  const c = PRESETS[preset];
  const base = Math.min(p.largura, p.altura);
  const tamanho = Math.round(base * c.fracao);
  const w = Math.round(p.largura * 0.7);
  const h = Math.round(tamanho * 1.2);
  return {
    id: novoId(),
    tipo: 'texto',
    x: Math.round((p.largura - w) / 2),
    y: Math.round((p.altura - h) / 2),
    w,
    h,
    rot: 0,
    opacidade: 1,
    texto: c.texto,
    fonte: c.fonte,
    tamanho,
    peso: c.peso,
    cor,
    alinhamento: 'center',
    entrelinha: 1.2,
    espacamento: 0
  };
}

export function novaForma(p: Pick<Pagina, 'largura' | 'altura'>, forma: Forma, cor = '#c98b86'): ElementoForma {
  const lado = Math.round(Math.min(p.largura, p.altura) * 0.3);
  const linha = forma === 'linha';
  const w = linha ? Math.round(p.largura * 0.5) : lado;
  const h = linha ? Math.max(4, Math.round(lado * 0.04)) : lado;
  return {
    id: novoId(),
    tipo: 'forma',
    forma,
    x: Math.round((p.largura - w) / 2),
    y: Math.round((p.altura - h) / 2),
    w,
    h,
    rot: 0,
    opacidade: 1,
    preenchimento: cor,
    borda: null,
    espessuraBorda: Math.max(2, Math.round(lado * 0.02)),
    raio: 0
  };
}

export function novaImagem(p: Pick<Pagina, 'largura' | 'altura'>, fotoId: string, largura: number, altura: number): ElementoImagem {
  const c = encaixar(largura, altura, p, 0.6);
  return { id: novoId(), tipo: 'imagem', fotoId, ajuste: 'cobrir', raio: 0, rot: 0, opacidade: 1, ...arredondar(c) };
}

export function novoSvg(p: Pick<Pagina, 'largura' | 'altura'>, recursoId: string, fotoId: string, largura: number, altura: number): ElementoSvg {
  const c = encaixar(largura, altura, p, 0.45);
  return { id: novoId(), tipo: 'svg', recursoId, fotoId, cor: null, rot: 0, opacidade: 1, ...arredondar(c) };
}

const arredondar = (c: { x: number; y: number; w: number; h: number }) => ({ x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.w), h: Math.round(c.h) });

export function paginaNova(formato: Formato, fundo = '#ffffff'): Pagina {
  return { largura: formato.largura, altura: formato.altura, fundo, elementos: [] };
}

/** Cópia com ids novos (para duplicar um elemento ou usar um modelo pronto). */
export function comIdsNovos<T extends { id: string }>(e: T): T {
  return { ...structuredClone(e), id: novoId() };
}

export const NOME_TIPO: Record<string, string> = { texto: 'Texto', forma: 'Forma', imagem: 'Imagem', svg: 'Marca' };
export const NOME_FORMA: Record<Forma, string> = { retangulo: 'Retângulo', elipse: 'Círculo', triangulo: 'Triângulo', linha: 'Linha' };
