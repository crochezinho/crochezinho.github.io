import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { href, voltar } from '../../app/router.ts';
import { Icone, type NomeIcone } from '../../components/Icone.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { lerArte, lerCoresDaMarca, listarRecursos, renomearArte, salvarComoModelo, salvarPagina } from '../../db/estudio.ts';
import type { Arte } from '../../db/types.ts';
import { comIdsNovos } from '../../estudio/formatos.ts';
import { caixaGirada, zoomParaCaber } from '../../estudio/geometria.ts';
import { desfazer as voltarUm, historicoVazio, refazer as avancarUm, registrar, type Historico } from '../../estudio/historico.ts';
import { carregarImagem, comAlturaCerta, exportarPagina, garantirFontes, idsDeArquivos, type Imagens } from '../../estudio/render.ts';
import type { Elemento, Pagina } from '../../estudio/tipos.ts';
import { ContextoEditor, type Alinhar, type ApiEditor, type Ordem } from './api.ts';
import { PainelCamadas, PainelElementos, PainelImagens, PainelMarca, PainelModelos } from './Paineis.tsx';
import { Palco } from './Palco.tsx';
import { Propriedades } from './Propriedades.tsx';

type Aba = 'elementos' | 'marca' | 'imagens' | 'modelos' | 'camadas';

const ABAS: { id: Aba; rotulo: string; icone: NomeIcone }[] = [
  { id: 'elementos', rotulo: 'Elementos', icone: 'formas' },
  { id: 'marca', rotulo: 'Marca', icone: 'estrela' },
  { id: 'imagens', rotulo: 'Imagens', icone: 'foto' },
  { id: 'modelos', rotulo: 'Modelos', icone: 'catalogo' },
  { id: 'camadas', rotulo: 'Camadas', icone: 'camadas' }
];

const MEXE_NA_ALTURA = ['texto', 'fonte', 'tamanho', 'peso', 'w', 'entrelinha', 'espacamento', 'maiusculas'];

export function Editor({ id }: { id: string }) {
  const [arte, setArte] = useState<Arte | null | undefined>(undefined);
  useEffect(() => {
    void lerArte(id).then((a) => setArte(a ?? null));
  }, [id]);

  if (arte === undefined) return <div class="estudio-editor" />;
  if (arte === null) {
    return (
      <main class="tela tela-sem-abas">
        <header class="cabecalho-voltar">
          <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(href.estudio)}>
            <Icone nome="voltar" />
          </button>
          <h1>Estúdio</h1>
        </header>
        <p class="texto-apagado">Esta arte não existe mais.</p>
      </main>
    );
  }
  return <EditorAberto key={arte.id} arte={arte} />;
}

function EditorAberto({ arte }: { arte: Arte }) {
  const [pagina, setPagina] = useState<Pagina>(arte.pagina);
  const [nome, setNome] = useState(arte.nome);
  const [sel, setSel] = useState<string | null>(null);
  const [hist, setHist] = useState<Historico<Pagina>>(historicoVazio());
  const [editandoTexto, setEditandoTexto] = useState<string | null>(null);
  const [imagens, setImagens] = useState<Imagens>(new Map());
  const [aba, setAba] = useState<Aba>('elementos');
  const [gaveta, setGaveta] = useState<Aba | 'editar' | null>(null);
  const [area, setArea] = useState({ w: 800, h: 600 });
  const [zoomManual, setZoomManual] = useState<number | null>(null);
  const [exportando, setExportando] = useState(false);
  const [menuExportar, setMenuExportar] = useState(false);
  const recursos = useLive(listarRecursos) ?? [];
  const coresMarca = useLive(lerCoresDaMarca) ?? [];
  const paginaRef = useRef(pagina);
  paginaRef.current = pagina;
  const histRef = useRef(hist);
  histRef.current = hist;
  const ultimaChave = useRef<{ chave: string; em: number } | null>(null);
  const copiado = useRef<Elemento | null>(null);

  const zoomAjustado = zoomParaCaber(pagina, area, area.w < 600 ? 16 : 48);
  const zoom = zoomManual ?? zoomAjustado;

  // Fontes prontas: refaz a altura dos textos (medidos antes de a fonte chegar).
  useEffect(() => {
    void garantirFontes().then(() => setPagina((p) => ({ ...p, elementos: p.elementos.map(comAlturaCerta) })));
  }, []);

  // Imagens e SVGs que a página usa.
  const ids = idsDeArquivos(pagina).join(',');
  useEffect(() => {
    let vivo = true;
    const faltam = idsDeArquivos(paginaRef.current).filter((x) => !imagens.has(x));
    if (!faltam.length) return;
    void Promise.all(faltam.map(async (x) => [x, await carregarImagem(x)] as const)).then((lista) => {
      if (!vivo) return;
      setImagens((antes) => {
        const novo = new Map(antes);
        for (const [x, img] of lista) if (img) novo.set(x, img);
        return novo;
      });
    });
    return () => {
      vivo = false;
    };
  }, [ids]);

  // Salva sozinho, um pouco depois da última mudança.
  const salvo = useRef(arte.pagina);
  useEffect(() => {
    if (pagina === salvo.current) return;
    const t = setTimeout(() => {
      salvo.current = pagina;
      void salvarPagina(arte.id, pagina);
    }, 500);
    return () => clearTimeout(t);
  }, [pagina]);
  useEffect(
    () => () => {
      if (paginaRef.current !== salvo.current) void salvarPagina(arte.id, paginaRef.current);
    },
    []
  );

  const api: ApiEditor = useMemo(() => {
    const guardarAntes = (antes: Pagina) => {
      ultimaChave.current = null;
      setHist((h) => registrar(h, antes));
    };
    const definir = (p: Pagina, historico = true) => {
      if (historico) guardarAntes(paginaRef.current);
      setPagina(p);
    };
    const mudarElementos = (fn: (els: Elemento[]) => Elemento[], historico = true) => definir({ ...paginaRef.current, elementos: fn(paginaRef.current.elementos) }, historico);
    const achar = (x: string) => paginaRef.current.elementos.find((e) => e.id === x);
    return {
      pagina,
      nomeDaArte: nome,
      sel,
      selecionado: pagina.elementos.find((e) => e.id === sel) ?? null,
      imagens,
      recursos,
      coresMarca,
      editandoTexto,
      selecionar: (x) => {
        setSel(x);
        if (x !== editandoTexto) setEditandoTexto(null);
      },
      definir,
      guardarAntes,
      atualizar: (x, parte, chave) => {
        const agora = Date.now();
        const u = ultimaChave.current;
        const junta = !!chave && !!u && u.chave === `${x}:${chave}` && agora - u.em < 1500;
        if (!junta) setHist((h) => registrar(h, paginaRef.current));
        ultimaChave.current = chave ? { chave: `${x}:${chave}`, em: agora } : null;
        const novo = paginaRef.current.elementos.map((e) => {
          if (e.id !== x) return e;
          const m = { ...e, ...parte } as Elemento;
          return Object.keys(parte).some((k) => MEXE_NA_ALTURA.includes(k)) ? comAlturaCerta(m) : m;
        });
        setPagina({ ...paginaRef.current, elementos: novo });
      },
      adicionar: (e) => {
        mudarElementos((els) => [...els, comAlturaCerta(e)]);
        setSel(e.id);
        setGaveta((g) => (g && g !== 'editar' ? null : g));
      },
      remover: (x) => {
        mudarElementos((els) => els.filter((e) => e.id !== x));
        setSel((s) => (s === x ? null : s));
        setEditandoTexto(null);
      },
      duplicar: (x) => {
        const e = achar(x);
        if (!e) return;
        const copia = { ...comIdsNovos(e), x: e.x + 24, y: e.y + 24, bloqueado: false };
        mudarElementos((els) => {
          const i = els.findIndex((y) => y.id === x);
          return [...els.slice(0, i + 1), copia, ...els.slice(i + 1)];
        });
        setSel(copia.id);
      },
      ordenar: (x, como: Ordem) =>
        mudarElementos((els) => {
          const i = els.findIndex((e) => e.id === x);
          if (i < 0) return els;
          const lista = [...els];
          const [e] = lista.splice(i, 1);
          const destino = como === 'topo' ? lista.length : como === 'fundo' ? 0 : como === 'frente' ? Math.min(lista.length, i + 1) : Math.max(0, i - 1);
          lista.splice(destino, 0, e);
          return lista;
        }),
      alinhar: (x, como: Alinhar) => {
        const e = achar(x);
        if (!e) return;
        const p = paginaRef.current;
        const c = caixaGirada(e);
        const dx = como === 'esquerda' ? -c.x : como === 'centro' ? (p.largura - c.w) / 2 - c.x : como === 'direita' ? p.largura - c.w - c.x : 0;
        const dy = como === 'topo' ? -c.y : como === 'meio' ? (p.altura - c.h) / 2 - c.y : como === 'base' ? p.altura - c.h - c.y : 0;
        mudarElementos((els) => els.map((y) => (y.id === x ? { ...y, x: Math.round(y.x + dx), y: Math.round(y.y + dy) } : y)));
      },
      editarTexto: (x) => {
        if (x) {
          guardarAntes(paginaRef.current);
          setSel(x);
        } else if (editandoTexto) {
          const e = achar(editandoTexto);
          if (e && e.tipo === 'texto' && !e.texto.trim()) mudarElementos((els) => els.filter((y) => y.id !== e.id), false);
        }
        ultimaChave.current = x ? { chave: `${x}:texto`, em: Date.now() + 10 ** 9 } : null;
        setEditandoTexto(x);
      },
      desfazer: () => {
        const r = voltarUm(histRef.current, paginaRef.current);
        if (!r) return;
        ultimaChave.current = null;
        setHist(r.h);
        setPagina(r.estado);
        setEditandoTexto(null);
      },
      refazer: () => {
        const r = avancarUm(histRef.current, paginaRef.current);
        if (!r) return;
        ultimaChave.current = null;
        setHist(r.h);
        setPagina(r.estado);
      },
      podeDesfazer: hist.passado.length > 0,
      podeRefazer: hist.futuro.length > 0
    };
  }, [pagina, nome, sel, imagens, recursos, coresMarca, editandoTexto, hist]);

  const apiRef = useRef(api);
  apiRef.current = api;

  // Atalhos de teclado (fora dos campos de texto).
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      const a = apiRef.current;
      const alvo = ev.target as HTMLElement | null;
      const digitando = !!alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable);
      const mod = ev.ctrlKey || ev.metaKey;
      const tecla = ev.key.toLowerCase();
      if (mod && tecla === 'z' && !digitando) {
        ev.preventDefault();
        if (ev.shiftKey) a.refazer();
        else a.desfazer();
        return;
      }
      if (mod && tecla === 'y' && !digitando) {
        ev.preventDefault();
        a.refazer();
        return;
      }
      if (digitando) return;
      const e = a.selecionado;
      if (tecla === 'escape') a.selecionar(null);
      if (!e) {
        if (mod && tecla === 'v' && copiado.current) {
          ev.preventDefault();
          a.adicionar({ ...comIdsNovos(copiado.current), x: copiado.current.x + 24, y: copiado.current.y + 24 });
        }
        return;
      }
      if (tecla === 'delete' || tecla === 'backspace') {
        ev.preventDefault();
        if (!e.bloqueado) a.remover(e.id);
      } else if (mod && tecla === 'd') {
        ev.preventDefault();
        a.duplicar(e.id);
      } else if (mod && tecla === 'c') {
        copiado.current = structuredClone(e);
      } else if (mod && tecla === 'v' && copiado.current) {
        ev.preventDefault();
        a.adicionar({ ...comIdsNovos(copiado.current), x: copiado.current.x + 24, y: copiado.current.y + 24 });
      } else if (tecla === 'enter' && e.tipo === 'texto' && !e.bloqueado) {
        ev.preventDefault();
        a.editarTexto(e.id);
      } else if (tecla === ']') a.ordenar(e.id, mod ? 'topo' : 'frente');
      else if (tecla === '[') a.ordenar(e.id, mod ? 'fundo' : 'tras');
      else if (tecla.startsWith('arrow') && !e.bloqueado) {
        ev.preventDefault();
        const passo = ev.shiftKey ? 10 : 1;
        const dx = tecla === 'arrowleft' ? -passo : tecla === 'arrowright' ? passo : 0;
        const dy = tecla === 'arrowup' ? -passo : tecla === 'arrowdown' ? passo : 0;
        a.atualizar(e.id, { x: e.x + dx, y: e.y + dy }, 'setas');
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  const salvarNome = () => {
    const limpo = nome.trim() || 'Arte sem nome';
    setNome(limpo);
    if (limpo !== arte.nome) void renomearArte(arte.id, limpo);
  };

  const exportar = async (tipo: 'image/png' | 'image/jpeg', compartilhar = false) => {
    setMenuExportar(false);
    setExportando(true);
    try {
      const blob = await exportarPagina(paginaRef.current, tipo);
      const arquivo = `${(nome.trim() || 'arte').replace(/[\\/:*?"<>|]+/g, '')}.${tipo === 'image/png' ? 'png' : 'jpg'}`;
      const file = new File([blob], arquivo, { type: tipo });
      if (compartilhar && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: nome }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = arquivo;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        toast('Imagem salva');
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setExportando(false);
    }
  };

  const podeCompartilhar = typeof navigator !== 'undefined' && !!navigator.canShare;
  const painel = (qual: Aba) =>
    qual === 'elementos' ? <PainelElementos /> : qual === 'marca' ? <PainelMarca /> : qual === 'imagens' ? <PainelImagens /> : qual === 'modelos' ? <PainelModelos /> : <PainelCamadas />;

  return (
    <ContextoEditor.Provider value={api}>
      <div class="estudio-editor">
        <header class="editor-topo">
          <button class="editor-botao" aria-label="Voltar para o Estúdio" onClick={() => voltar(href.estudio)}>
            <Icone nome="voltar" />
          </button>
          <input
            class="editor-nome"
            value={nome}
            aria-label="Nome da arte"
            maxLength={60}
            onInput={(e) => setNome(e.currentTarget.value)}
            onBlur={salvarNome}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          {arte.modelo && <span class="chip-modelo">modelo</span>}
          <div class="editor-topo-acoes">
            <button class="editor-botao" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!api.podeDesfazer} onClick={api.desfazer}>
              <Icone nome="desfazer" />
            </button>
            <button class="editor-botao" aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)" disabled={!api.podeRefazer} onClick={api.refazer}>
              <Icone nome="refazer" />
            </button>
            <div class="editor-zoom">
              <button class="editor-botao pequeno" aria-label="Diminuir zoom" onClick={() => setZoomManual(Math.max(0.05, zoom / 1.25))}>
                <Icone nome="menos" tamanho={18} />
              </button>
              <button class="editor-zoom-valor" title="Ajustar à tela" onClick={() => setZoomManual(null)}>
                {Math.round(zoom * 100)}%
              </button>
              <button class="editor-botao pequeno" aria-label="Aumentar zoom" onClick={() => setZoomManual(Math.min(4, zoom * 1.25))}>
                <Icone nome="mais" tamanho={18} />
              </button>
            </div>
            <div class="editor-exportar">
              <button class="botao primario" disabled={exportando} onClick={() => setMenuExportar((m) => !m)}>
                <Icone nome="baixar" tamanho={18} />
                <span class="so-largo">{exportando ? 'Gerando…' : 'Exportar'}</span>
              </button>
              {menuExportar && (
                <div class="editor-menu" role="menu">
                  <button role="menuitem" onClick={() => void exportar('image/png')}>
                    PNG <small>melhor qualidade, fundo como está</small>
                  </button>
                  <button role="menuitem" onClick={() => void exportar('image/jpeg')}>
                    JPG <small>arquivo menor</small>
                  </button>
                  <button
                    role="menuitem"
                    onClick={async () => {
                      setMenuExportar(false);
                      await salvarComoModelo(nome, paginaRef.current);
                      toast('Salvo nos modelos');
                    }}
                  >
                    Salvar como modelo
                  </button>
                  {podeCompartilhar && (
                    <button role="menuitem" onClick={() => void exportar('image/png', true)}>
                      Compartilhar
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <div class="editor-corpo">
          <nav class="editor-trilho" aria-label="Ferramentas">
            {ABAS.map((a) => (
              <button
                key={a.id}
                class={'editor-trilho-item' + (aba === a.id ? ' ativo' : '') + (gaveta === a.id ? ' aberto' : '')}
                aria-pressed={aba === a.id}
                onClick={() => {
                  setAba(a.id);
                  setGaveta((g) => (g === a.id ? null : a.id));
                }}
              >
                <Icone nome={a.icone} />
                <span>{a.rotulo}</span>
              </button>
            ))}
            {api.selecionado && (
              <button class={'editor-trilho-item so-estreito' + (gaveta === 'editar' ? ' aberto' : '')} onClick={() => setGaveta((g) => (g === 'editar' ? null : 'editar'))}>
                <Icone nome="pincel" />
                <span>Editar</span>
              </button>
            )}
          </nav>

          <aside class={'editor-painel' + (gaveta && gaveta !== 'editar' ? ' gaveta-aberta' : '')}>
            <div class="editor-painel-alca so-estreito" onClick={() => setGaveta(null)} />
            {painel(gaveta && gaveta !== 'editar' ? gaveta : aba)}
          </aside>

          <Palco zoom={zoom} aoMudarArea={setArea} aoZoom={(z) => setZoomManual(Math.max(0.05, Math.min(4, z)))} />

          <aside class={'editor-propriedades' + (gaveta === 'editar' ? ' gaveta-aberta' : '')}>
            <div class="editor-painel-alca so-estreito" onClick={() => setGaveta(null)} />
            <Propriedades />
          </aside>
        </div>
      </div>
    </ContextoEditor.Provider>
  );
}
