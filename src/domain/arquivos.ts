/**
 * As imagens ficam no GitHub em fotos/<id>.jpg (o nome vem de quando só existia JPEG).
 * O tipo de verdade é descoberto pelos primeiros bytes ao baixar.
 */
export function tipoPelosBytes(b: Uint8Array): string {
  const ascii = (ini: number, fim: number) => String.fromCharCode(...b.subarray(ini, fim));
  if (b.length >= 6 && ascii(0, 4) === 'GIF8') return 'image/gif';
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  const inicio = new TextDecoder()
    .decode(b.subarray(0, 512))
    .replace(/^﻿/, '')
    .trimStart()
    .toLowerCase();
  if (inicio.startsWith('<svg') || ((inicio.startsWith('<?xml') || inicio.startsWith('<!--') || inicio.startsWith('<!doctype')) && inicio.includes('<svg'))) return 'image/svg+xml';
  return 'image/jpeg';
}

export const LIMITE_GIF_BYTES = 8 * 1024 * 1024;

/**
 * Garante largura e altura no <svg> (sem elas o navegador pode desenhar com tamanho zero)
 * e devolve a proporção do desenho. Só mexe no elemento raiz.
 */
export function normalizarSvg(texto: string): { svg: string; largura: number; altura: number } {
  const abre = texto.match(/<svg\b[^>]*>/i);
  if (!abre) throw new Error('Esse arquivo não é um SVG.');
  const tag = abre[0];
  const attr = (nome: string) => tag.match(new RegExp(`\\s${nome}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
  const num = (v: string | undefined) => {
    if (!v || /%$/.test(v.trim())) return NaN;
    return parseFloat(v);
  };
  const vb = attr('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const temVb = !!vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0;
  let largura = num(attr('width'));
  let altura = num(attr('height'));
  if (!(largura > 0) || !(altura > 0)) {
    if (temVb) {
      const proporcao = vb![2] / vb![3];
      if (largura > 0) altura = largura / proporcao;
      else if (altura > 0) largura = altura * proporcao;
      else {
        largura = vb![2];
        altura = vb![3];
      }
    } else {
      largura = 512;
      altura = 512;
    }
  }
  let nova = tag.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '');
  const extras = ` width="${round(largura)}" height="${round(altura)}"${temVb ? '' : ` viewBox="0 0 ${round(largura)} ${round(altura)}"`}`;
  nova = nova.replace(/^<svg\b/i, `<svg${extras}`);
  return { svg: texto.replace(tag, nova), largura, altura };
}

const round = (n: number) => Math.round(n * 100) / 100;
