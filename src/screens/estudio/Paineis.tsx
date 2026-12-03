import { useRef, useState } from 'preact/hooks';
import { useFotoUrl } from '../../app/foto.ts';
import { Icone } from '../../components/Icone.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { adicionarSvg, copiarPagina, excluirRecurso, guardarImagemArte, listarModelosDeArte, restaurarRecurso, salvarCoresDaMarca, salvarComoModelo } from '../../db/estudio.ts';
import { listarModelos } from '../../db/negocio.ts';
import { listarProjetos } from '../../db/repo.ts';
import type { Recurso } from '../../db/types.ts';
import { NOME_FORMA, NOME_TIPO, novaForma, novaImagem, novoSvg, novoTexto, type PresetTexto } from '../../estudio/formatos.ts';
import { carregarImagem, larguraMedida } from '../../estudio/render.ts';
import { Miniatura } from './Miniatura.tsx';
import type { Elemento, Forma } from '../../estudio/tipos.ts';
import { useEditor } from './api.ts';

function Titulo({ children }: { children: string }) {
  return <h3 class="painel-titulo">{children}</h3>;
}

/** Cor principal da marca, ou o marrom do app. */
const corPrincipal = (cores: string[], padrao: string) => cores[0] ?? padrao;

export function PainelElementos() {
  const api = useEditor();
  const p = api.pagina;
  const addTexto = (preset: PresetTexto) => {
    const t = novoTexto(p, preset, '#43352f');
    const w = Math.min(Math.round(p.largura * 0.86), larguraMedida(t) + Math.round(t.tamanho * 0.6));
    api.adicionar({ ...t, w, x: Math.round((p.largura - w) / 2) });
  };
  const addForma = (f: Forma) => api.adicionar(novaForma(p, f, corPrincipal(api.coresMarca, '#c98b86')));
  return (
    <div class="painel">
      <Titulo>Texto</Titulo>
      <button class="painel-texto titulo" onClick={() => addTexto('titulo')}>
        Adicionar título
      </button>
      <button class="painel-texto subtitulo" onClick={() => addTexto('subtitulo')}>
        Adicionar subtítulo
      </button>
      <button class="painel-texto corpo" onClick={() => addTexto('corpo')}>
        Adicionar texto
      </button>

      <Titulo>Formas</Titulo>
      <div class="painel-formas">
        {(['retangulo', 'elipse', 'triangulo', 'linha'] as Forma[]).map((f) => (
          <button key={f} class="painel-forma" aria-label={`Adicionar ${NOME_FORMA[f].toLowerCase()}`} title={NOME_FORMA[f]} onClick={() => addForma(f)}>
            <span class={`desenho-forma ${f}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

function MiniRecurso({ r, aoUsar, aoTirar }: { r: Recurso; aoUsar: () => void; aoTirar: () => void }) {
  const url = useFotoUrl(r.fotoId);
  return (
    <div class="painel-recurso">
      <button class="painel-recurso-img" title={r.nome} aria-label={`Adicionar ${r.nome}`} onClick={aoUsar}>
        {url && <img src={url} alt="" />}
      </button>
      <button class="painel-recurso-tirar" aria-label={`Tirar ${r.nome} da biblioteca`} onClick={aoTirar}>
        <Icone nome="fechar" tamanho={14} espessura={2.4} />
      </button>
    </div>
  );
}

export function PainelMarca() {
  const api = useEditor();
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [novaCor, setNovaCor] = useState('#c98b86');

  const enviar = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const lista = Array.from(input.files ?? []);
    input.value = '';
    if (!lista.length) return;
    setEnviando(true);
    let primeiro: Recurso | null = null;
    for (const f of lista) {
      try {
        const r = await adicionarSvg(f);
        primeiro ??= r;
      } catch (err) {
        toast(`${f.name}: ${(err as Error).message}`);
      }
    }
    setEnviando(false);
    if (primeiro && lista.length === 1) usar(primeiro);
  };

  const usar = (r: Recurso) => {
    void carregarImagem(r.fotoId);
    api.adicionar(novoSvg(api.pagina, r.id, r.fotoId, r.largura, r.altura));
  };

  const tirar = async (r: Recurso) => {
    await excluirRecurso(r.id);
    toast(`${r.nome} saiu da biblioteca`, { rotulo: 'Desfazer', fazer: () => void restaurarRecurso(r.id) });
  };

  const aplicarCor = (cor: string) => {
    const e = api.selecionado;
    if (!e) return;
    if (e.tipo === 'texto') api.atualizar(e.id, { cor });
    else if (e.tipo === 'forma') api.atualizar(e.id, { preenchimento: cor });
    else if (e.tipo === 'svg') api.atualizar(e.id, { cor });
  };

  return (
    <div class="painel">
      <Titulo>Logos e desenhos</Titulo>
      <button class="botao largo" disabled={enviando} onClick={() => arquivo.current?.click()}>
        <Icone nome="mais" tamanho={18} />
        {enviando ? 'Enviando…' : 'Enviar SVG'}
      </button>
      <input ref={arquivo} type="file" accept=".svg,image/svg+xml" multiple hidden onChange={(e) => void enviar(e)} />
      {api.recursos.length > 0 ? (
        <div class="painel-grade">
          {api.recursos.map((r) => (
            <MiniRecurso key={r.id} r={r} aoUsar={() => usar(r)} aoTirar={() => void tirar(r)} />
          ))}
        </div>
      ) : (
        <p class="painel-vazio">Nenhum SVG ainda.</p>
      )}

      <Titulo>Cores da marca</Titulo>
      <div class="painel-cores">
        {api.coresMarca.map((c) => (
          <div key={c} class="painel-cor">
            <button class="amostra" style={{ background: c }} title={api.selecionado ? `Usar ${c}` : c} aria-label={`Cor ${c}`} onClick={() => aplicarCor(c)} />
            <button class="painel-cor-tirar" aria-label={`Tirar ${c}`} onClick={() => void salvarCoresDaMarca(api.coresMarca.filter((x) => x !== c))}>
              <Icone nome="fechar" tamanho={12} espessura={2.6} />
            </button>
          </div>
        ))}
        <label class="painel-cor-nova" title="Escolher cor">
          <input type="color" value={novaCor} onInput={(e) => setNovaCor(e.currentTarget.value)} aria-label="Nova cor da marca" />
        </label>
        <button class="botao pequeno" onClick={() => void salvarCoresDaMarca([...api.coresMarca, novaCor])}>
          Guardar cor
        </button>
      </div>
    </div>
  );
}

function MiniFoto({ fotoId, aoUsar }: { fotoId: string; aoUsar: () => void }) {
  const url = useFotoUrl(fotoId);
  return <button class="painel-foto" style={url ? { backgroundImage: `url("${url}")` } : undefined} aria-label="Adicionar esta foto" onClick={aoUsar} />;
}

export function PainelImagens() {
  const api = useEditor();
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const projetos = useLive(listarProjetos) ?? [];
  const modelos = useLive(listarModelos) ?? [];
  const fotosDoApp = [...new Set([...modelos.map((m) => m.fotoId), ...projetos.flatMap((p) => [p.fotoId, ...(p.fotosRef ?? [])])].filter((x): x is string => !!x))].slice(0, 60);

  const adicionarFoto = async (fotoId: string) => {
    const img = await carregarImagem(fotoId);
    if (!img) return toast('A foto ainda não chegou neste aparelho.');
    api.adicionar(novaImagem(api.pagina, fotoId, img.naturalWidth, img.naturalHeight));
  };

  const enviar = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const lista = Array.from(input.files ?? []);
    input.value = '';
    setEnviando(true);
    for (const f of lista) {
      try {
        if (f.type === 'image/svg+xml' || f.name.toLowerCase().endsWith('.svg')) {
          const r = await adicionarSvg(f);
          api.adicionar(novoSvg(api.pagina, r.id, r.fotoId, r.largura, r.altura));
        } else {
          const { fotoId, largura, altura } = await guardarImagemArte(f);
          api.adicionar(novaImagem(api.pagina, fotoId, largura, altura));
        }
      } catch (err) {
        toast(`${f.name}: ${(err as Error).message}`);
      }
    }
    setEnviando(false);
  };

  return (
    <div class="painel">
      <Titulo>Suas imagens</Titulo>
      <button class="botao largo" disabled={enviando} onClick={() => arquivo.current?.click()}>
        <Icone nome="mais" tamanho={18} />
        {enviando ? 'Enviando…' : 'Enviar imagem'}
      </button>
      <p class="painel-nota">PNG, JPG, WebP, GIF ou SVG</p>
      <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp,image/gif,.svg,image/svg+xml" multiple hidden onChange={(e) => void enviar(e)} />

      <Titulo>Fotos do app</Titulo>
      {fotosDoApp.length ? (
        <div class="painel-grade fotos">
          {fotosDoApp.map((id) => (
            <MiniFoto key={id} fotoId={id} aoUsar={() => void adicionarFoto(id)} />
          ))}
        </div>
      ) : (
        <p class="painel-vazio">Nenhuma foto nos projetos ainda.</p>
      )}
    </div>
  );
}

export function PainelModelos() {
  const api = useEditor();
  const modelos = useLive(listarModelosDeArte) ?? [];
  return (
    <div class="painel">
      <Titulo>Seus modelos</Titulo>
      <button
        class="botao largo"
        disabled={!api.pagina.elementos.length}
        onClick={async () => {
          await salvarComoModelo(api.nomeDaArte, api.pagina);
          toast('Salvo nos modelos');
        }}
      >
        <Icone nome="catalogo" tamanho={18} />
        Salvar como modelo
      </button>
      {modelos.length === 0 ? (
        <p class="painel-vazio">Nenhum modelo ainda.</p>
      ) : (
        <div class="painel-modelos">
          {modelos.map((m) => (
            <button
              key={m.id}
              class="painel-modelo"
              title={m.nome}
              onClick={() => {
                api.definir(copiarPagina(m.pagina));
                api.selecionar(null);
                toast(`${m.nome} aplicado`, { rotulo: 'Desfazer', fazer: api.desfazer });
              }}
            >
              <span class="painel-modelo-previa">
                <Miniatura pagina={m.pagina} largura={110} />
              </span>
              <strong>{m.nome}</strong>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function nomeDaCamada(e: Elemento, recursos: Recurso[]): string {
  if (e.nome) return e.nome;
  if (e.tipo === 'texto') return e.texto.split('\n')[0].slice(0, 40) || 'Texto';
  if (e.tipo === 'forma') return NOME_FORMA[e.forma];
  if (e.tipo === 'svg') return recursos.find((r) => r.id === e.recursoId)?.nome ?? NOME_TIPO.svg;
  return NOME_TIPO[e.tipo];
}

const ICONE_CAMADA = { texto: 'texto', forma: 'formas', imagem: 'foto', svg: 'estrela' } as const;

export function PainelCamadas() {
  const api = useEditor();
  const lista = [...api.pagina.elementos].reverse();
  if (!lista.length) {
    return (
      <div class="painel">
        <Titulo>Camadas</Titulo>
        <p class="painel-vazio">A arte ainda está vazia.</p>
      </div>
    );
  }
  return (
    <div class="painel">
      <Titulo>Camadas</Titulo>
      <ul class="camadas">
        {lista.map((e, i) => (
          <li key={e.id} class={'camada' + (api.sel === e.id ? ' ativa' : '') + (e.oculto ? ' oculta' : '')}>
            <button class="camada-nome" onClick={() => api.selecionar(e.id)}>
              <Icone nome={ICONE_CAMADA[e.tipo]} tamanho={16} />
              <span>{nomeDaCamada(e, api.recursos)}</span>
            </button>
            <button class="camada-acao" aria-label="Para cima" disabled={i === 0} onClick={() => api.ordenar(e.id, 'frente')}>
              <Icone nome="voltar" tamanho={14} espessura={2.2} />
            </button>
            <button class="camada-acao baixo" aria-label="Para baixo" disabled={i === lista.length - 1} onClick={() => api.ordenar(e.id, 'tras')}>
              <Icone nome="voltar" tamanho={14} espessura={2.2} />
            </button>
            <button class={'camada-acao' + (e.oculto ? ' ligado' : '')} aria-label={e.oculto ? 'Mostrar' : 'Esconder'} onClick={() => api.atualizar(e.id, { oculto: !e.oculto })}>
              <Icone nome={e.oculto ? 'olhoFechado' : 'olho'} tamanho={16} />
            </button>
            <button class={'camada-acao' + (e.bloqueado ? ' ligado' : '')} aria-label={e.bloqueado ? 'Destravar' : 'Travar'} onClick={() => api.atualizar(e.id, { bloqueado: !e.bloqueado })}>
              <Icone nome="cadeado" tamanho={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
