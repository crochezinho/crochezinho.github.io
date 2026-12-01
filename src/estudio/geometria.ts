import type { Caixa, Elemento } from './tipos.ts';

export interface Ponto {
  x: number;
  y: number;
}

const rad = (g: number) => (g * Math.PI) / 180;

export function girar(p: Ponto, graus: number): Ponto {
  const a = rad(graus);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export const centro = (e: Caixa): Ponto => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 });

/** O ponto, nas coordenadas do elemento (origem no centro, sem rotação). */
export function paraLocal(e: Caixa & { rot: number }, p: Ponto): Ponto {
  const c = centro(e);
  return girar({ x: p.x - c.x, y: p.y - c.y }, -e.rot);
}

export function contem(e: Caixa & { rot: number }, p: Ponto, folga = 0): boolean {
  const l = paraLocal(e, p);
  return Math.abs(l.x) <= e.w / 2 + folga && Math.abs(l.y) <= e.h / 2 + folga;
}

/** O de cima primeiro: o último da lista é o que aparece na frente. */
export function elementoEm(elementos: Elemento[], p: Ponto, folga = 0): Elemento | null {
  for (let i = elementos.length - 1; i >= 0; i--) {
    const e = elementos[i];
    if (!e.oculto && contem(e, p, folga)) return e;
  }
  return null;
}

/** Caixa alinhada aos eixos que cobre o elemento girado. */
export function caixaGirada(e: Caixa & { rot: number }): Caixa {
  if (!(e.rot % 360)) return { x: e.x, y: e.y, w: e.w, h: e.h };
  const c = centro(e);
  const cantos = [
    { x: -e.w / 2, y: -e.h / 2 },
    { x: e.w / 2, y: -e.h / 2 },
    { x: e.w / 2, y: e.h / 2 },
    { x: -e.w / 2, y: e.h / 2 }
  ].map((p) => girar(p, e.rot));
  const xs = cantos.map((p) => p.x + c.x);
  const ys = cantos.map((p) => p.y + c.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export interface Alca {
  /** -1, 0 ou 1 em cada eixo: (-1,-1) é o canto de cima à esquerda. */
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
}

export const ALCAS: Alca[] = [
  { dx: -1, dy: -1 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 1, dy: 1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 1 },
  { dx: -1, dy: 0 }
];

export const ehCanto = (a: Alca) => a.dx !== 0 && a.dy !== 0;

/**
 * Novo tamanho e posição ao puxar uma alça. O lado oposto fica parado, mesmo com o elemento girado.
 * Com `proporcional`, os cantos mantêm a proporção.
 */
export function redimensionar(e0: Caixa & { rot: number }, alca: Alca, p: Ponto, proporcional: boolean, minimo = 8): Caixa & { escala: number } {
  const l = paraLocal(e0, p);
  const ax = (-alca.dx * e0.w) / 2;
  const ay = (-alca.dy * e0.h) / 2;
  let w = alca.dx ? Math.max(minimo, (l.x - ax) * alca.dx) : e0.w;
  let h = alca.dy ? Math.max(minimo, (l.y - ay) * alca.dy) : e0.h;
  let escala = 1;
  if (proporcional && ehCanto(alca)) {
    escala = Math.max(w / e0.w, h / e0.h);
    const menor = Math.max(minimo / e0.w, minimo / e0.h);
    escala = Math.max(escala, menor);
    w = e0.w * escala;
    h = e0.h * escala;
  } else if (alca.dx && !alca.dy) escala = w / e0.w;
  else if (alca.dy && !alca.dx) escala = h / e0.h;
  const cl = { x: alca.dx ? ax + (alca.dx * w) / 2 : 0, y: alca.dy ? ay + (alca.dy * h) / 2 : 0 };
  const c0 = centro(e0);
  const g = girar(cl, e0.rot);
  const cx = c0.x + g.x;
  const cy = c0.y + g.y;
  return { x: cx - w / 2, y: cy - h / 2, w, h, escala };
}

/** Ângulo para a alça de girar (em cima do elemento). Gruda de 15 em 15 com `passo`, e perto de 0/90/180/270 sempre. */
export function anguloPara(e: Caixa, p: Ponto, passo: boolean): number {
  const c = centro(e);
  let a = (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI + 90;
  a = ((a % 360) + 360) % 360;
  if (passo) return (Math.round(a / 15) * 15) % 360;
  for (const reto of [0, 90, 180, 270, 360]) if (Math.abs(a - reto) < 3) return reto % 360;
  return Math.round(a * 10) / 10;
}

export interface Guia {
  eixo: 'x' | 'y';
  valor: number;
}

/**
 * Ao mover, gruda as bordas e o centro da caixa nas bordas e no centro da página e dos outros elementos.
 * Devolve o deslocamento ajustado e as linhas-guia para mostrar.
 */
export function grudar(caixa: Caixa, outros: Caixa[], pagina: { largura: number; altura: number }, limite: number): { dx: number; dy: number; guias: Guia[] } {
  const alvosX = [0, pagina.largura / 2, pagina.largura];
  const alvosY = [0, pagina.altura / 2, pagina.altura];
  for (const o of outros) {
    alvosX.push(o.x, o.x + o.w / 2, o.x + o.w);
    alvosY.push(o.y, o.y + o.h / 2, o.y + o.h);
  }
  const melhor = (pontos: number[], alvos: number[]) => {
    let r: { d: number; alvo: number } | null = null;
    for (const p of pontos)
      for (const a of alvos) {
        const d = a - p;
        if (Math.abs(d) <= limite && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, alvo: a };
      }
    return r;
  };
  const bx = melhor([caixa.x, caixa.x + caixa.w / 2, caixa.x + caixa.w], alvosX);
  const by = melhor([caixa.y, caixa.y + caixa.h / 2, caixa.y + caixa.h], alvosY);
  const guias: Guia[] = [];
  if (bx) guias.push({ eixo: 'x', valor: bx.alvo });
  if (by) guias.push({ eixo: 'y', valor: by.alvo });
  return { dx: bx?.d ?? 0, dy: by?.d ?? 0, guias };
}

/** Tamanho e posição para caber na página (com margem), centralizado, mantendo a proporção. */
export function encaixar(largura: number, altura: number, pagina: { largura: number; altura: number }, fracao = 0.6): Caixa {
  const escala = Math.min((pagina.largura * fracao) / largura, (pagina.altura * fracao) / altura);
  const w = largura * escala;
  const h = altura * escala;
  return { x: (pagina.largura - w) / 2, y: (pagina.altura - h) / 2, w, h };
}

/** Zoom para a página caber na área visível. */
export function zoomParaCaber(pagina: { largura: number; altura: number }, area: { w: number; h: number }, margem = 48): number {
  const z = Math.min((area.w - margem * 2) / pagina.largura, (area.h - margem * 2) / pagina.altura);
  return Math.max(0.05, Math.min(4, z));
}
