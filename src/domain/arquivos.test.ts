import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarSvg, tipoPelosBytes } from './arquivos.ts';

const bytes = (...xs: (number | string)[]) => new Uint8Array(xs.flatMap((x) => (typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : [x])));

test('descobre o tipo da imagem pelos primeiros bytes', () => {
  assert.equal(tipoPelosBytes(bytes('GIF89a', 0, 0)), 'image/gif');
  assert.equal(tipoPelosBytes(bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a)), 'image/png');
  assert.equal(tipoPelosBytes(bytes(0xff, 0xd8, 0xff, 0xe0)), 'image/jpeg');
  assert.equal(tipoPelosBytes(bytes('RIFF', 0, 0, 0, 0, 'WEBP')), 'image/webp');
  assert.equal(tipoPelosBytes(new TextEncoder().encode('  <svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'image/svg+xml');
  assert.equal(tipoPelosBytes(new TextEncoder().encode('<?xml version="1.0"?>\n<svg></svg>')), 'image/svg+xml');
  assert.equal(tipoPelosBytes(bytes(1, 2, 3)), 'image/jpeg', 'desconhecido continua JPEG, como sempre foi');
});

test('SVG só com viewBox ganha largura e altura', () => {
  const r = normalizarSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect/></svg>');
  assert.equal(r.largura, 200);
  assert.equal(r.altura, 100);
  assert.match(r.svg, /^<svg width="200" height="100"/);
  assert.match(r.svg, /viewBox="0 0 200 100"/);
});

test('SVG com largura em % usa o viewBox; com uma medida só, completa pela proporção', () => {
  assert.equal(normalizarSvg('<svg width="100%" viewBox="0 0 40 20"></svg>').altura, 20);
  const r = normalizarSvg('<svg width="300" viewBox="0 0 40 20"></svg>');
  assert.equal(r.largura, 300);
  assert.equal(r.altura, 150);
});

test('SVG sem medidas nem viewBox fica 512 × 512, e arquivo que não é SVG é recusado', () => {
  const r = normalizarSvg('<svg><circle r="3"/></svg>');
  assert.deepEqual([r.largura, r.altura], [512, 512]);
  assert.match(r.svg, /viewBox="0 0 512 512"/);
  assert.throws(() => normalizarSvg('<html></html>'), /não é um SVG/);
});
