import { useEffect, useRef } from 'preact/hooks';
import { desenharPagina, prepararPagina } from '../../estudio/render.ts';
import type { Pagina } from '../../estudio/tipos.ts';

/** Prévia da arte desenhada pelo mesmo código que exporta. */
export function Miniatura({ pagina, largura }: { pagina: Pagina; largura: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const altura = Math.round((largura * pagina.altura) / pagina.largura);
  useEffect(() => {
    let vivo = true;
    void prepararPagina(pagina).then((imagens) => {
      const c = ref.current;
      const ctx = c?.getContext('2d');
      if (!vivo || !c || !ctx) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(largura * d);
      c.height = Math.round(altura * d);
      desenharPagina(ctx, pagina, imagens, { escala: (largura / pagina.largura) * d });
    });
    return () => {
      vivo = false;
    };
  }, [pagina, largura, altura]);
  return <canvas ref={ref} class="miniatura-arte" style={{ aspectRatio: `${pagina.largura} / ${pagina.altura}` }} aria-hidden="true" />;
}

/** Salva um arquivo no aparelho (download). */
export function baixarArquivo(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
