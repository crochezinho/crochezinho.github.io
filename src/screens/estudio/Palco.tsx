import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ALCAS, anguloPara, caixaGirada, ehCanto, elementoEm, grudar, redimensionar, type Alca, type Guia, type Ponto } from '../../estudio/geometria.ts';
import { comAlturaCerta, desenharPagina } from '../../estudio/render.ts';
import type { Caixa, Elemento, ElementoTexto, Pagina } from '../../estudio/tipos.ts';
import { useEditor } from './api.ts';

type Gesto =
  | { modo: 'mover'; id: string; inicio: Ponto; e0: Elemento; base: Pagina; outros: Caixa[]; moveu: boolean }
  | { modo: 'redim'; id: string; alca: Alca; e0: Elemento; base: Pagina; moveu: boolean }
  | { modo: 'girar'; id: string; e0: Elemento; base: Pagina; moveu: boolean };

const TOLERANCIA_PX = 3;

export function Palco({ zoom, aoMudarArea, aoZoom }: { zoom: number; aoMudarArea: (a: { w: number; h: number }) => void; aoZoom: (z: number) => void }) {
  const api = useEditor();
  const { pagina, selecionado, imagens, editandoTexto } = api;
  const area = useRef<HTMLDivElement>(null);
  const folha = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const [guias, setGuias] = useState<Guia[]>([]);
  const [girando, setGirando] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(() => aoMudarArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    aoMudarArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // Ctrl + roda do mouse = zoom.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const aoRolar = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      aoZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    };
    el.addEventListener('wheel', aoRolar, { passive: false });
    return () => el.removeEventListener('wheel', aoRolar);
  }, [zoom]);

  const densidade = Math.min(2, window.devicePixelRatio || 1);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const pw = Math.max(1, Math.round(pagina.largura * zoom * densidade));
    const ph = Math.max(1, Math.round(pagina.altura * zoom * densidade));
    if (c.width !== pw) c.width = pw;
    if (c.height !== ph) c.height = ph;
    desenharPagina(ctx, pagina, imagens, { escala: zoom * densidade, semElemento: editandoTexto });
  }, [pagina, imagens, zoom, editandoTexto, densidade]);

  const pontoDe = (ev: PointerEvent | MouseEvent): Ponto => {
    const r = folha.current!.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / zoom, y: (ev.clientY - r.top) / zoom };
  };

  const aoApertar = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    const alvo = ev.target as HTMLElement;
    if (alvo.closest('.texto-na-arte')) return;
    // Tirar o foco dos campos do painel: assim Ctrl+Z, Delete e as setas voltam a valer para a arte.
    const ativo = document.activeElement as HTMLElement | null;
    if (ativo && ativo !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName)) ativo.blur();
    const p = pontoDe(ev);
    const alcaAttr = alvo.dataset.alca;
    const base = pagina;
    if (selecionado && !selecionado.bloqueado && alcaAttr) {
      ev.preventDefault();
      folha.current!.setPointerCapture(ev.pointerId);
      if (alcaAttr === 'girar') gesto.current = { modo: 'girar', id: selecionado.id, e0: selecionado, base, moveu: false };
      else {
        const [dx, dy] = alcaAttr.split(',').map(Number) as [Alca['dx'], Alca['dy']];
        gesto.current = { modo: 'redim', id: selecionado.id, alca: { dx, dy }, e0: selecionado, base, moveu: false };
      }
      return;
    }
    const folga = 4 / zoom;
    const achado = selecionado && !selecionado.oculto && elementoEm([selecionado], p, folga) ? selecionado : elementoEm(pagina.elementos, p, folga);
    if (!achado) {
      api.selecionar(null);
      return;
    }
    if (achado.id !== selecionado?.id) api.selecionar(achado.id);
    if (achado.bloqueado) return;
    ev.preventDefault();
    folha.current!.setPointerCapture(ev.pointerId);
    const outros = pagina.elementos.filter((e) => e.id !== achado.id && !e.oculto).map(caixaGirada);
    gesto.current = { modo: 'mover', id: achado.id, inicio: p, e0: achado, base, outros, moveu: false };
  };

  const aoMover = (ev: PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const p = pontoDe(ev);
    let novo: Elemento | null = null;
    if (g.modo === 'mover') {
      const dx = p.x - g.inicio.x;
      const dy = p.y - g.inicio.y;
      if (!g.moveu && Math.hypot(dx, dy) * zoom < TOLERANCIA_PX) return;
      g.moveu = true;
      let x = g.e0.x + dx;
      let y = g.e0.y + dy;
      if (!ev.altKey) {
        const caixa = caixaGirada({ ...g.e0, x, y });
        const r = grudar(caixa, g.outros, pagina, 6 / zoom);
        x += r.dx;
        y += r.dy;
        setGuias(r.guias);
      } else setGuias([]);
      novo = { ...g.e0, x: Math.round(x), y: Math.round(y) };
    } else if (g.modo === 'redim') {
      g.moveu = true;
      const e0 = g.e0;
      const texto = e0.tipo === 'texto';
      const proporcional = texto ? ehCanto(g.alca) : (e0.tipo === 'imagem' || e0.tipo === 'svg') !== ev.shiftKey;
      const r = redimensionar(e0, g.alca, p, proporcional, 8);
      if (texto) {
        const t = e0 as ElementoTexto;
        const escalaTexto = ehCanto(g.alca) ? r.escala : 1;
        const m = comAlturaCerta({ ...t, w: Math.round(r.w), tamanho: Math.max(4, Math.round(t.tamanho * escalaTexto * 10) / 10) });
        // a altura do texto é a do conteúdo: mantém o topo onde a alça mandou
        novo = { ...m, x: Math.round(r.x), y: Math.round(g.alca.dy === -1 ? r.y + r.h - m.h : r.y) };
      } else novo = { ...e0, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
    } else {
      g.moveu = true;
      const rot = anguloPara(g.e0, p, ev.shiftKey);
      setGirando(rot);
      novo = { ...g.e0, rot };
    }
    if (novo) api.definir({ ...pagina, elementos: pagina.elementos.map((e) => (e.id === g.id ? novo! : e)) }, false);
  };

  const aoSoltar = (ev: PointerEvent) => {
    const g = gesto.current;
    gesto.current = null;
    setGuias([]);
    setGirando(null);
    if (folha.current?.hasPointerCapture(ev.pointerId)) folha.current.releasePointerCapture(ev.pointerId);
    if (g?.moveu) api.guardarAntes(g.base);
  };

  const aoDuploClique = (ev: MouseEvent) => {
    const e = elementoEm(pagina.elementos, pontoDe(ev), 4 / zoom);
    if (e && e.tipo === 'texto' && !e.bloqueado) api.editarTexto(e.id);
  };

  const s = selecionado && !selecionado.oculto ? selecionado : null;
  const textoEditando = pagina.elementos.find((e): e is ElementoTexto => e.id === editandoTexto && e.tipo === 'texto');

  return (
    <div
      class="editor-palco"
      ref={area}
      onPointerDown={(e) => {
        if (e.target === area.current) api.selecionar(null);
      }}
    >
      <div
        class="editor-folha"
        ref={folha}
        style={{ width: pagina.largura * zoom, height: pagina.altura * zoom }}
        onPointerDown={aoApertar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onDblClick={aoDuploClique}
      >
        <canvas ref={canvas} style={{ width: pagina.largura * zoom, height: pagina.altura * zoom }} aria-label="Arte" role="img" />

        {guias.map((g, i) => (
          <span key={i} class={'editor-guia ' + g.eixo} style={g.eixo === 'x' ? { left: g.valor * zoom } : { top: g.valor * zoom }} />
        ))}

        {s && !textoEditando && (
          <div
            class={'editor-selecao' + (s.bloqueado ? ' bloqueado' : '')}
            style={{ left: s.x * zoom, top: s.y * zoom, width: s.w * zoom, height: s.h * zoom, transform: `rotate(${s.rot}deg)` }}
          >
            {!s.bloqueado && (
              <>
                {ALCAS.filter((a) => !(s.tipo === 'texto' && a.dx === 0)).map((a) => (
                  <span key={`${a.dx},${a.dy}`} class={`editor-alca a${a.dx}${a.dy}`} data-alca={`${a.dx},${a.dy}`} style={{ cursor: cursorDaAlca(a, s.rot) }} />
                ))}
                <span class="editor-alca-girar" data-alca="girar" title="Girar (Shift: de 15 em 15°)" />
              </>
            )}
            {girando !== null && <span class="editor-angulo">{Math.round(girando)}°</span>}
          </div>
        )}

        {textoEditando && <TextoNaArte t={textoEditando} zoom={zoom} />}
      </div>
    </div>
  );
}

const CURSORES = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'];

function cursorDaAlca(a: Alca, rot: number): string {
  const base = (Math.atan2(a.dy, a.dx) * 180) / Math.PI + rot;
  const i = Math.round((((base + 90) % 180) + 180) % 180 / 45) % 4;
  return CURSORES[i];
}

function TextoNaArte({ t, zoom }: { t: ElementoTexto; zoom: number }) {
  const api = useEditor();
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select();
  }, [t.id]);
  return (
    <textarea
      ref={ref}
      class="texto-na-arte"
      value={t.texto}
      spellcheck={false}
      style={{
        left: t.x * zoom,
        top: t.y * zoom,
        width: t.w * zoom,
        height: Math.max(t.h, t.tamanho * t.entrelinha) * zoom,
        transform: `rotate(${t.rot}deg)`,
        font: `${t.peso} ${t.tamanho * zoom}px "${t.fonte}"`,
        lineHeight: String(t.entrelinha),
        letterSpacing: `${t.espacamento * zoom}px`,
        color: t.cor,
        textAlign: t.alinhamento,
        textTransform: t.maiusculas ? 'uppercase' : 'none',
        opacity: t.opacidade
      }}
      onInput={(e) => api.atualizar(t.id, { texto: e.currentTarget.value }, 'texto')}
      onBlur={() => api.editarTexto(null)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.currentTarget.blur();
        }
        e.stopPropagation();
      }}
    />
  );
}
