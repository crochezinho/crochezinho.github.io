import { brl } from '../domain/preco.ts';

export interface DadosOrcamento {
  nome: string;
  valorCentavos: number;
  modalidade: string;
  cep: string;
  chegaEm: string | null;
  freteCentavos: number;
}

export const totalDoOrcamento = (d: Pick<DadosOrcamento, 'valorCentavos' | 'freteCentavos'>) => Math.max(0, d.valorCentavos) + Math.max(0, d.freteCentavos);
export const temFrete = (d: DadosOrcamento) => d.freteCentavos > 0 || !!d.modalidade.trim() || !!d.cep.trim() || !!d.chegaEm;

const COR = {
  fundo: '#c8473a',
  creme: '#fceedc',
  amarelo: '#f5cf79',
  azul: '#5b8db8',
  verde: '#7db56a',
  texto: '#4a2a1e',
  texto2: '#8a6050',
  pontilhado: '#e9c9b4'
};
const FONTE = 'Quicksand, Nunito, sans-serif';
const L = 1080;

/** Espaço do logo no topo da imagem. O logo vem da biblioteca da marca (dados), nunca do código. */
const LOGO = { largura: 471.5, altura: 188.6, deslocamento: 25.9 };

async function abrirLogo(arquivo: Blob | null): Promise<HTMLImageElement | null> {
  if (!arquivo) return null;
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return null;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function carregarFontes(): Promise<void> {
  if (!document.fonts) return;
  await Promise.all(['700 40px Quicksand', '500 24px Quicksand'].map((f) => document.fonts.load(f, 'Orçamento R$ 0,00').catch(() => [])));
}

/** "Chega sexta, 18/12" */
export function chegada(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(dia).replace('-feira', '');
  return `Chega ${semana}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function formatarCep(cep: string): string {
  const n = cep.replace(/\D/g, '').slice(0, 8);
  return n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
}

function arredondado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Escreve com espaço entre as letras, centralizado em x. */
function espacado(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, espaco: number) {
  const letras = [...texto];
  const larguras = letras.map((l) => ctx.measureText(l).width);
  const total = larguras.reduce((s, w) => s + w, 0) + espaco * (letras.length - 1);
  let xi = x - total / 2;
  ctx.textAlign = 'left';
  letras.forEach((l, i) => {
    ctx.fillText(l, xi, y);
    xi += larguras[i] + espaco;
  });
  return total;
}

/** Diminui a fonte até caber; se ainda não couber, corta com reticências. */
function caber(ctx: CanvasRenderingContext2D, texto: string, peso: number, tamanho: number, minimo: number, largura: number): string {
  let t = tamanho;
  ctx.font = `${peso} ${t}px ${FONTE}`;
  while (ctx.measureText(texto).width > largura && t > minimo) {
    t -= 1;
    ctx.font = `${peso} ${t}px ${FONTE}`;
  }
  if (ctx.measureText(texto).width <= largura) return texto;
  let s = texto;
  while (s && ctx.measureText(`${s}…`).width > largura) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

interface Linha {
  cor: string;
  titulo: string;
  detalhe: string;
  valor: string;
}

interface LinhaArrumada extends Linha {
  partes: string[];
  tamanho: number;
  largura: number;
  altura: number;
}

const X_CARTAO = 72;
const X_INICIO = 128;
const X_FIM = 952;
const X_TEXTO = X_INICIO + 71;
const ALTURA_LINHA = 154;
const ENTRELINHA = 42;

/** Título numa linha; se não couber, em duas (o resto vai com reticências). */
function arrumar(ctx: CanvasRenderingContext2D, l: Linha): LinhaArrumada {
  ctx.font = `700 42px ${FONTE}`;
  const largura = X_FIM - ctx.measureText(l.valor).width - 36 - X_TEXTO;
  ctx.font = `700 36px ${FONTE}`;
  if (ctx.measureText(l.titulo).width <= largura) return { ...l, partes: [l.titulo], tamanho: 36, largura, altura: ALTURA_LINHA };
  ctx.font = `700 34px ${FONTE}`;
  const palavras = l.titulo.split(/\s+/);
  let primeira = '';
  while (palavras.length && ctx.measureText(primeira ? `${primeira} ${palavras[0]}` : palavras[0]).width <= largura) {
    primeira = primeira ? `${primeira} ${palavras.shift()}` : palavras.shift()!;
  }
  if (!primeira) return { ...l, partes: [caber(ctx, l.titulo, 700, 34, 34, largura)], tamanho: 34, largura, altura: ALTURA_LINHA };
  const segunda = caber(ctx, palavras.join(' '), 700, 34, 34, largura);
  return { ...l, partes: [primeira, segunda], tamanho: 34, largura, altura: ALTURA_LINHA + ENTRELINHA };
}

function linhaDoCartao(ctx: CanvasRenderingContext2D, n: number, l: LinhaArrumada, y: number) {
  const cy = y + l.altura / 2;
  ctx.fillStyle = l.cor;
  ctx.beginPath();
  ctx.arc(X_INICIO + 24, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COR.creme;
  ctx.font = `700 22px ${FONTE}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(n), X_INICIO + 24, cy + 8);

  ctx.fillStyle = COR.texto;
  ctx.font = `700 42px ${FONTE}`;
  ctx.textAlign = 'right';
  ctx.fillText(l.valor, X_FIM, cy + 15);

  ctx.textAlign = 'left';
  ctx.font = `700 ${l.tamanho}px ${FONTE}`;
  const extra = (l.partes.length - 1) * ENTRELINHA;
  let yt = (l.detalhe ? cy - 4 : cy + 12) - extra / 2;
  for (const parte of l.partes) {
    ctx.fillText(parte, X_TEXTO, yt);
    yt += ENTRELINHA;
  }
  if (l.detalhe) {
    ctx.fillStyle = COR.texto2;
    ctx.fillText(caber(ctx, l.detalhe, 500, 24, 20, l.largura), X_TEXTO, cy + 31 + extra / 2);
  }

  ctx.strokeStyle = COR.pontilhado;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(X_INICIO, y + l.altura - 1);
  ctx.lineTo(X_FIM, y + l.altura - 1);
  ctx.stroke();
  ctx.setLineDash([]);
}

export async function desenharOrcamento(d: DadosOrcamento, arquivoDoLogo: Blob | null = null): Promise<Blob> {
  await carregarFontes();
  const tela = document.createElement('canvas');
  tela.width = L;
  tela.height = L;
  const ctx = tela.getContext('2d')!;
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, L, L);

  const brutas: Linha[] = [{ cor: COR.azul, titulo: d.nome.trim() || 'Amigurumi', detalhe: 'Amigurumi feito à mão', valor: brl(Math.max(0, d.valorCentavos)) }];
  if (temFrete(d)) {
    const detalhe = [d.chegaEm ? chegada(d.chegaEm) : '', d.cep.trim() ? `CEP ${formatarCep(d.cep)}` : ''].filter(Boolean).join(' · ');
    brutas.push({
      cor: COR.verde,
      titulo: d.modalidade.trim() ? `Frete · ${d.modalidade.trim()}` : 'Frete',
      detalhe,
      valor: brl(Math.max(0, d.freteCentavos))
    });
  }

  const linhas = brutas.map((l) => arrumar(ctx, l));

  // Marca: o logo escolhido na biblioteca da marca, centralizado no espaço do topo.
  const logo = await abrirLogo(arquivoDoLogo);

  // Do topo do logo (ou do título, sem logo) ao fim do cartão, centralizado na imagem.
  const cabeca = logo ? 248 : 72;
  const alturaCartao = 24 + linhas.reduce((s, l) => s + l.altura, 0) + 40 + 112 + 48;
  const altura = cabeca + alturaCartao;
  const topo = Math.round((L - altura) / 2) + 8;

  if (logo) {
    const iw = logo.naturalWidth || logo.width;
    const ih = logo.naturalHeight || logo.height;
    const s = Math.min(LOGO.largura / iw, LOGO.altura / ih);
    const w = iw * s;
    const h = ih * s;
    ctx.drawImage(logo, L / 2 - w / 2, topo - LOGO.deslocamento + (LOGO.altura - h) / 2, w, h);
  }

  ctx.fillStyle = COR.creme;
  ctx.font = `700 22px ${FONTE}`;
  const yTitulo = topo + cabeca - 62;
  const larguraTitulo = espacado(ctx, 'ORÇAMENTO', L / 2, yTitulo, 9);
  const xBarra = L / 2 - larguraTitulo / 2 - 24;
  ctx.fillStyle = COR.verde;
  arredondado(ctx, xBarra - 55, yTitulo - 11, 55, 4, 2);
  ctx.fill();
  ctx.fillStyle = COR.azul;
  arredondado(ctx, L - xBarra, yTitulo - 11, 55, 4, 2);
  ctx.fill();

  // Cartão
  const yCartao = topo + cabeca;
  ctx.fillStyle = COR.creme;
  arredondado(ctx, X_CARTAO, yCartao, L - 2 * X_CARTAO, alturaCartao, 40);
  ctx.fill();
  let y = yCartao + 24;
  linhas.forEach((l, i) => {
    linhaDoCartao(ctx, i + 1, l, y);
    y += l.altura;
  });

  y += 40;
  ctx.fillStyle = COR.amarelo;
  arredondado(ctx, X_INICIO, y, X_FIM - X_INICIO, 112, 56);
  ctx.fill();
  ctx.fillStyle = COR.texto;
  ctx.font = `700 35px ${FONTE}`;
  ctx.textAlign = 'left';
  ctx.fillText('Total', X_INICIO + 45, y + 70);
  ctx.font = `700 60px ${FONTE}`;
  ctx.textAlign = 'right';
  ctx.fillText(brl(totalDoOrcamento(d)), X_FIM - 45, y + 80);

  return new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('Não foi possível gerar a imagem.'))), 'image/png'));
}

export type ResultadoEnvio = 'compartilhou' | 'baixou' | 'cancelou';

/** Abre a folha de compartilhar do celular; onde não existe (computador), baixa o arquivo. */
export async function compartilharImagem(blob: Blob, nomeArquivo: string): Promise<ResultadoEnvio> {
  const arquivo = new File([blob], nomeArquivo, { type: 'image/png' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo] });
      return 'compartilhou';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelou';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'baixou';
}

export function nomeDoArquivo(titulo: string): string {
  const base = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base || 'orcamento'}.png`;
}
