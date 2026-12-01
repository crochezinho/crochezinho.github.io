import { useEffect, useRef, useState } from 'preact/hooks';
import { haQuanto } from '../../app/datas.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { Icone } from '../../components/Icone.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { criarArte, duplicarArte, excluirArte, listarArtes, renomearArte, restaurarArte } from '../../db/estudio.ts';
import type { Arte } from '../../db/types.ts';
import { FORMATOS, nomeDoTamanho, paginaNova, type Formato } from '../../estudio/formatos.ts';
import { MODELOS_PRONTOS, paginaDoModelo } from '../../estudio/modelosProntos.ts';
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

function DesenhoFormato({ f }: { f: Pick<Formato, 'largura' | 'altura'> }) {
  const lado = 44;
  const escala = lado / Math.max(f.largura, f.altura);
  return <span class="desenho-formato" style={{ width: f.largura * escala, height: f.altura * escala }} />;
}

export function Estudio({ nova }: { nova: boolean }) {
  const artes = useLive(listarArtes);
  const [escolhendo, setEscolhendo] = useState(nova);
  const [opcoes, setOpcoes] = useState<Arte | null>(null);
  const [renomeando, setRenomeando] = useState('');
  const [w, setW] = useState(1080);
  const [h, setH] = useState(1080);
  const agora = Date.now();

  useEffect(() => setEscolhendo(nova), [nova]);

  const criar = async (nome: string, pagina: Pagina) => {
    const id = await criarArte(nome, pagina);
    setEscolhendo(false);
    ir(href.arte(id), nova);
  };

  const fecharEscolha = () => {
    setEscolhendo(false);
    if (nova) ir(href.estudio, true);
  };

  return (
    <main class="tela tela-sem-abas anim-tela estudio-lista">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(href.menu)}>
          <Icone nome="voltar" />
        </button>
        <h1>Estúdio</h1>
        <button class="botao primario estudio-nova" onClick={() => setEscolhendo(true)}>
          <Icone nome="mais" tamanho={18} />
          Nova arte
        </button>
      </header>

      {!artes ? null : artes.length === 0 ? (
        <section class="cartao-vazio">
          <h2>Nenhuma arte ainda</h2>
          <button class="botao primario" onClick={() => setEscolhendo(true)}>
            Criar a primeira
          </button>
        </section>
      ) : (
        <ul class="grade-artes">
          {artes.map((a) => (
            <li key={a.id} class="cartao-arte">
              <button class="cartao-arte-abrir" onClick={() => ir(href.arte(a.id))}>
                <span class="cartao-arte-previa">
                  <Miniatura pagina={a.pagina} largura={220} />
                </span>
                <span class="cartao-arte-texto">
                  <strong>{a.nome}</strong>
                  <small>
                    {nomeDoTamanho(a.pagina)} · {haQuanto(a.atualizadoEm, agora)}
                  </small>
                </span>
              </button>
              <button
                class="cartao-arte-mais"
                aria-label={`Opções de ${a.nome}`}
                onClick={() => {
                  setRenomeando(a.nome);
                  setOpcoes(a);
                }}
              >
                <Icone nome="opcoes" tamanho={20} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet aberta={escolhendo} aoFechar={fecharEscolha} titulo="Nova arte">
        {MODELOS_PRONTOS.length > 0 && (
          <>
            <p class="rotulo">Modelos prontos</p>
            <div class="grade-formatos">
              {MODELOS_PRONTOS.map((m) => (
                <button key={m.id} class="opcao-formato" onClick={() => void criar(m.nome, paginaDoModelo(m))}>
                  <Miniatura pagina={m.pagina} largura={64} />
                  <strong>{m.nome}</strong>
                </button>
              ))}
            </div>
          </>
        )}
        <p class="rotulo">Em branco</p>
        <div class="grade-formatos">
          {FORMATOS.map((f) => (
            <button key={f.id} class="opcao-formato" onClick={() => void criar(f.nome, paginaNova(f))}>
              <DesenhoFormato f={f} />
              <strong>{f.nome}</strong>
              <small>{f.detalhe}</small>
            </button>
          ))}
        </div>
        <p class="rotulo">Personalizado</p>
        <div class="formato-livre">
          <label>
            <span>Largura</span>
            <input class="campo" type="number" min={50} max={8000} value={w} onInput={(e) => setW(Number(e.currentTarget.value) || 0)} />
          </label>
          <span class="formato-x">×</span>
          <label>
            <span>Altura</span>
            <input class="campo" type="number" min={50} max={8000} value={h} onInput={(e) => setH(Number(e.currentTarget.value) || 0)} />
          </label>
          <button
            class="botao"
            disabled={w < 50 || h < 50 || w > 8000 || h > 8000}
            onClick={() => void criar('Arte', paginaNova({ id: 'livre', nome: '', detalhe: '', largura: Math.round(w), altura: Math.round(h) }))}
          >
            Criar
          </button>
        </div>
      </Sheet>

      <Sheet aberta={!!opcoes} aoFechar={() => setOpcoes(null)} titulo={opcoes?.nome ?? ''}>
        {opcoes && (
          <div class="menu-acoes">
            <form
              class="renomear"
              onSubmit={(e) => {
                e.preventDefault();
                void renomearArte(opcoes.id, renomeando);
                setOpcoes(null);
              }}
            >
              <input class="campo" value={renomeando} maxLength={60} aria-label="Nome da arte" onInput={(e) => setRenomeando(e.currentTarget.value)} />
              <button class="botao" type="submit">
                Renomear
              </button>
            </form>
            <button
              class="botao largo"
              onClick={async () => {
                setOpcoes(null);
                const id = await duplicarArte(opcoes.id);
                if (id) toast('Arte duplicada');
              }}
            >
              Duplicar
            </button>
            <button
              class="botao perigo largo"
              onClick={async () => {
                const a = opcoes;
                setOpcoes(null);
                await excluirArte(a.id);
                toast(`${a.nome} apagada`, { rotulo: 'Desfazer', fazer: () => void restaurarArte(a.id) });
              }}
            >
              Apagar
            </button>
          </div>
        )}
      </Sheet>
    </main>
  );
}
