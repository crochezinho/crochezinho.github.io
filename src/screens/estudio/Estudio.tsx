import { useEffect, useRef, useState } from 'preact/hooks';
import { haQuanto } from '../../app/datas.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { Icone } from '../../components/Icone.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import {
  arteDoModelo,
  criarArte,
  duplicarArte,
  excluirArte,
  exportarModelos,
  importarModelos,
  listarArtes,
  listarModelosDeArte,
  renomearArte,
  restaurarArte,
  salvarComoModelo
} from '../../db/estudio.ts';
import type { Arte } from '../../db/types.ts';
import { FORMATOS, nomeDoTamanho, paginaNova, type Formato } from '../../estudio/formatos.ts';
import { baixarArquivo, Miniatura } from './Miniatura.tsx';

function DesenhoFormato({ f }: { f: Pick<Formato, 'largura' | 'altura'> }) {
  const lado = 44;
  const escala = lado / Math.max(f.largura, f.altura);
  return <span class="desenho-formato" style={{ width: f.largura * escala, height: f.altura * escala }} />;
}

const nomeDoArquivo = (nome: string) => nome.replace(/[\\/:*?"<>|]+/g, '').trim() || 'modelo';

function Cartao({ a, agora, aoOpcoes }: { a: Arte; agora: number; aoOpcoes: () => void }) {
  return (
    <li class="cartao-arte">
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
      <button class="cartao-arte-mais" aria-label={`Opções de ${a.nome}`} onClick={aoOpcoes}>
        <Icone nome="opcoes" tamanho={20} />
      </button>
    </li>
  );
}

export function Estudio({ nova }: { nova: boolean }) {
  const artes = useLive(listarArtes);
  const modelos = useLive(listarModelosDeArte);
  const [escolhendo, setEscolhendo] = useState(nova);
  const [opcoes, setOpcoes] = useState<Arte | null>(null);
  const [renomeando, setRenomeando] = useState('');
  const [importando, setImportando] = useState(false);
  const [w, setW] = useState(1080);
  const [h, setH] = useState(1080);
  const arquivo = useRef<HTMLInputElement>(null);
  const agora = Date.now();

  useEffect(() => setEscolhendo(nova), [nova]);

  const abrirNova = async (id: string | null) => {
    if (!id) return;
    setEscolhendo(false);
    setOpcoes(null);
    ir(href.arte(id), nova);
  };

  const fecharEscolha = () => {
    setEscolhendo(false);
    if (nova) ir(href.estudio, true);
  };

  const importar = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    setImportando(true);
    try {
      const n = await importarModelos(f);
      toast(n === 1 ? '1 modelo importado' : `${n} modelos importados`);
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setImportando(false);
    }
  };

  const exportar = async (a: Arte) => {
    setOpcoes(null);
    try {
      baixarArquivo(await exportarModelos([a.id]), `${nomeDoArquivo(a.nome)}.crochezinho-modelo.json`);
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const exportarTodos = async () => {
    if (!modelos?.length) return;
    try {
      baixarArquivo(await exportarModelos(modelos.map((m) => m.id)), 'modelos.crochezinho-modelo.json');
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const ehModelo = !!opcoes?.modelo;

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

      <section class="estudio-secao">
        <div class="secao-cabecalho">
          <h2 class="secao-titulo">Modelos</h2>
          <span class="estudio-secao-acoes">
            {!!modelos?.length && (
              <button class="link-pequeno" onClick={() => void exportarTodos()}>
                exportar todos
              </button>
            )}
            <button class="link-pequeno" disabled={importando} onClick={() => arquivo.current?.click()}>
              {importando ? 'importando…' : 'importar'}
            </button>
          </span>
        </div>
        <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={(e) => void importar(e)} />
        {modelos && modelos.length > 0 ? (
          <ul class="grade-artes">
            {modelos.map((m) => (
              <Cartao
                key={m.id}
                a={m}
                agora={agora}
                aoOpcoes={() => {
                  setRenomeando(m.nome);
                  setOpcoes(m);
                }}
              />
            ))}
          </ul>
        ) : (
          <p class="texto-apagado">Nenhum modelo ainda.</p>
        )}
      </section>

      <section class="estudio-secao">
        <h2 class="secao-titulo">Artes</h2>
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
              <Cartao
                key={a.id}
                a={a}
                agora={agora}
                aoOpcoes={() => {
                  setRenomeando(a.nome);
                  setOpcoes(a);
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <Sheet aberta={escolhendo} aoFechar={fecharEscolha} titulo="Nova arte">
        {!!modelos?.length && (
          <>
            <p class="rotulo">Dos seus modelos</p>
            <div class="grade-formatos">
              {modelos.map((m) => (
                <button key={m.id} class="opcao-formato" onClick={async () => abrirNova(await arteDoModelo(m.id))}>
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
            <button key={f.id} class="opcao-formato" onClick={async () => abrirNova(await criarArte(f.nome, paginaNova(f)))}>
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
            onClick={async () => abrirNova(await criarArte('Arte', paginaNova({ id: 'livre', nome: '', detalhe: '', largura: Math.round(w), altura: Math.round(h) })))}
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
              <input class="campo" value={renomeando} maxLength={60} aria-label="Nome" onInput={(e) => setRenomeando(e.currentTarget.value)} />
              <button class="botao" type="submit">
                Renomear
              </button>
            </form>
            {ehModelo ? (
              <>
                <button class="botao primario largo" onClick={async () => abrirNova(await arteDoModelo(opcoes.id))}>
                  Usar este modelo
                </button>
                <button class="botao largo" onClick={() => void exportar(opcoes)}>
                  Exportar arquivo do modelo
                </button>
              </>
            ) : (
              <button
                class="botao largo"
                onClick={async () => {
                  const a = opcoes;
                  setOpcoes(null);
                  await salvarComoModelo(a.nome, a.pagina);
                  toast('Salvo nos modelos');
                }}
              >
                Salvar como modelo
              </button>
            )}
            <button
              class="botao largo"
              onClick={async () => {
                setOpcoes(null);
                if (await duplicarArte(opcoes.id)) toast(ehModelo ? 'Modelo duplicado' : 'Arte duplicada');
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
                toast(a.modelo ? 'Modelo apagado' : 'Arte apagada', { rotulo: 'Desfazer', fazer: () => void restaurarArte(a.id) });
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
