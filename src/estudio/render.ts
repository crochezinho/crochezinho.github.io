import '@fontsource/quicksand/latin-500.css';
import '@fontsource/quicksand/latin-700.css';
import { lerFoto } from '../app/foto.ts';
import { FONTES } from './formatos.ts';
import { alturaDaLinha, alturaDoTexto, fonteCss, quebrarLinhas, textoVisivel } from './texto.ts';
import type { Elemento, ElementoForma, ElementoImagem, ElementoSvg, ElementoTexto, Pagina } from './tipos.ts';

export type Imagens = Map<string, HTMLImageElement>;

const cache = new Map<string, Promise<HTMLImageElement | null>>();

/** Abre (uma vez só) o arquivo guardado com esse id como imagem. */
export function carregarImagem(fotoId: string): Promise<HTMLImageElement | null> {
  let p = cache.get(fotoId);
  if (!p) {
    p = lerFoto(fotoId)
      .then(async (blob) => {
        if (!blob) return null;
        const img = new Image();
        img.decoding = 'async';
        img.src = URL.createObjectURL(blob);
        await img.decode();
        return img;
      })
      .catch(() => null)
      .then((img) => {
        if (!img) setTimeout(() => cache.delete(fotoId), 20_000);
        return img;
      });
    cache.set(fotoId, p);
  }
  return p;
}

export function idsDeArquivos(p: Pagina): string[] {
  return [...new Set(p.elementos.flatMap((e) => (e.tipo === 'imagem' || e.tipo === 'svg' ? [e.fotoId] : [])))];
}

/** Carrega as imagens e as fontes que a página usa. */
export async function prepararPagina(p: Pagina): Promise<Imagens> {
  await garantirFontes(p);
  const mapa: Imagens = new Map();
  await Promise.all(
    idsDeArquivos(p).map(async (id) => {
      const img = await carregarImagem(id);
      if (img) mapa.set(id, img);
    })
  );
  return mapa;
}

export async function garantirFontes(p?: Pagina): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const pedidos = p
    ? p.elementos.filter((e): e is ElementoTexto => e.tipo === 'texto').map((t) => fonteCss({ ...t, tamanho: 20 }))
    : FONTES.flatMap((f) => f.pesos.map((peso) => `${peso} 20px "${f.familia}"`));
  await Promise.all(pedidos.map((f) => document.fonts.load(f).catch(() => [])));
}

let medidor: CanvasRenderingContext2D | null = null;
function ctxMedidor(): CanvasRenderingContext2D {
  medidor ??= document.createElement('canvas').getContext('2d')!;
  return medidor;
}

function aplicarFonte(ctx: CanvasRenderingContext2D, t: ElementoTexto) {
  ctx.font = fonteCss(t);
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${t.espacamento}px`;
}

export function linhasDoTexto(t: ElementoTexto, ctx: CanvasRenderingContext2D = ctxMedidor()): string[] {
  aplicarFonte(ctx, t);
  return quebrarLinhas(textoVisivel(t), Math.max(1, t.w), (s) => ctx.measureText(s).width);
}

/** Altura que o texto ocupa com a largura atual. */
export function alturaMedida(t: ElementoTexto): number {
  return Math.ceil(alturaDoTexto(linhasDoTexto(t).length, t));
}

/** Texto: a altura sempre acompanha o conteúdo. */
export function comAlturaCerta<T extends Elemento>(e: T): T {
  return e.tipo === 'texto' ? { ...e, h: alturaMedida(e as ElementoTexto) } : e;
}

/** Largura da linha mais comprida (para o texto novo já nascer do tamanho certo). */
export function larguraMedida(t: ElementoTexto): number {
  const ctx = ctxMedidor();
  aplicarFonte(ctx, t);
  return Math.ceil(Math.max(...textoVisivel(t).split('\n').map((l) => ctx.measureText(l).width), 10));
}

function caminhoArredondado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const raio = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (raio > 0 && typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, raio);
  else ctx.rect(x, y, w, h);
}

function desenharTexto(ctx: CanvasRenderingContext2D, t: ElementoTexto) {
  const linhas = linhasDoTexto(t, ctx);
  const lh = alturaDaLinha(t);
  ctx.fillStyle = t.cor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = t.alinhamento;
  const x = t.alinhamento === 'left' ? -t.w / 2 : t.alinhamento === 'right' ? t.w / 2 : 0;
  const topo = -t.h / 2;
  linhas.forEach((l, i) => ctx.fillText(l, x, topo + i * lh + lh / 2));
}

function desenharForma(ctx: CanvasRenderingContext2D, f: ElementoForma) {
  const { w, h } = f;
  ctx.beginPath();
  if (f.forma === 'elipse') ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (f.forma === 'triangulo') {
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.closePath();
  } else caminhoArredondado(ctx, -w / 2, -h / 2, w, h, f.forma === 'linha' ? h / 2 : f.raio);
  if (f.preenchimento) {
    ctx.fillStyle = f.preenchimento;
    ctx.fill();
  }
  if (f.borda && f.espessuraBorda > 0) {
    ctx.strokeStyle = f.borda;
    ctx.lineWidth = f.espessuraBorda;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function desenharImagem(ctx: CanvasRenderingContext2D, e: ElementoImagem, img: HTMLImageElement | undefined) {
  const { w, h } = e;
  if (e.raio > 0) {
    caminhoArredondado(ctx, -w / 2, -h / 2, w, h, e.raio);
    ctx.clip();
  }
  if (!img) {
    ctx.fillStyle = '#efe4da';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    return;
  }
  if (e.espelhar) ctx.scale(-1, 1);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (e.ajuste === 'conter') {
    const s = Math.min(w / iw, h / ih);
    ctx.drawImage(img, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
  } else {
    const s = Math.max(w / iw, h / ih);
    const sw = w / s;
    const sh = h / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
  }
}

let tinta: HTMLCanvasElement | null = null;

function desenharSvg(ctx: CanvasRenderingContext2D, e: ElementoSvg, img: HTMLImageElement | undefined, escala: number) {
  const { w, h } = e;
  if (!img) {
    ctx.strokeStyle = '#d8c6b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    return;
  }
  if (e.espelhar) ctx.scale(-1, 1);
  if (!e.cor) {
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    return;
  }
  // Uma cor só: desenha num canvas à parte e pinta por cima só onde há desenho.
  const pw = Math.max(1, Math.round(w * escala));
  const ph = Math.max(1, Math.round(h * escala));
  tinta ??= document.createElement('canvas');
  tinta.width = pw;
  tinta.height = ph;
  const t = tinta.getContext('2d')!;
  t.clearRect(0, 0, pw, ph);
  t.globalCompositeOperation = 'source-over';
  t.drawImage(img, 0, 0, pw, ph);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = e.cor;
  t.fillRect(0, 0, pw, ph);
  ctx.drawImage(tinta, -w / 2, -h / 2, w, h);
}

export interface OpcoesDesenho {
  /** Pixels por unidade da página. */
  escala: number;
  /** Não desenha este elemento (o texto que está sendo editado na tela). */
  semElemento?: string | null;
}

export function desenharElemento(ctx: CanvasRenderingContext2D, e: Elemento, imagens: Imagens, escala: number) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, e.opacidade));
  ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
  if (e.rot) ctx.rotate((e.rot * Math.PI) / 180);
  if (e.tipo === 'texto') desenharTexto(ctx, e);
  else if (e.tipo === 'forma') desenharForma(ctx, e);
  else if (e.tipo === 'imagem') desenharImagem(ctx, e, imagens.get(e.fotoId));
  else desenharSvg(ctx, e, imagens.get(e.fotoId), escala);
  ctx.restore();
}

export function desenharPagina(ctx: CanvasRenderingContext2D, p: Pagina, imagens: Imagens, o: OpcoesDesenho) {
  ctx.save();
  ctx.setTransform(o.escala, 0, 0, o.escala, 0, 0);
  ctx.clearRect(0, 0, p.largura, p.altura);
  ctx.fillStyle = p.fundo || '#ffffff';
  ctx.fillRect(0, 0, p.largura, p.altura);
  for (const e of p.elementos) if (!e.oculto && e.id !== o.semElemento) desenharElemento(ctx, e, imagens, o.escala);
  ctx.restore();
}

/** A arte em tamanho real, pronta para salvar ou compartilhar. */
export async function exportarPagina(p: Pagina, tipo: 'image/png' | 'image/jpeg' = 'image/png', escala = 1): Promise<Blob> {
  const imagens = await prepararPagina(p);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(p.largura * escala);
  canvas.height = Math.round(p.altura * escala);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível gerar a imagem.');
  desenharPagina(ctx, p, imagens, { escala });
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, 0.92));
  if (!blob) throw new Error('Não foi possível gerar a imagem.');
  return blob;
}
