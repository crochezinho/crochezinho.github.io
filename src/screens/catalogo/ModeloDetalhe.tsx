import { useState } from 'preact/hooks';
import { corClara, corValida } from '../../app/capa.ts';
import { feitosDosProjetos } from '../../app/catalogo.ts';
import { useDadosCrono } from '../../app/dados.ts';
import { diaCurto } from '../../app/datas.ts';
import { useBaseFinanceira } from '../../app/financeiro.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { Capa } from '../../components/Capa.tsx';
import { Icone } from '../../components/Icone.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { VerFoto } from '../../components/VerFoto.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { excluirModelo, listarModelos, restaurarModelo } from '../../db/negocio.ts';
import { vendaDe } from '../../domain/financeiro.ts';
import { resumoDoModelo } from '../../domain/modelos.ts';
import { brl } from '../../domain/preco.ts';
import { origemDoLink } from '../../domain/receita.ts';
import { formatarTotal } from '../../domain/tempo.ts';

export function ModeloDetalhe({ id }: { id: string }) {
  const dados = useDadosCrono();
  const base = useBaseFinanceira();
  const modelos = useLive(listarModelos);
  const [menu, setMenu] = useState(false);
  const [vendoFoto, setVendoFoto] = useState(false);
  if (!dados || !base || !modelos) return <main class="tela" />;

  const modelo = modelos.find((m) => m.id === id);
  if (!modelo) {
    return (
      <main class="tela tela-sem-abas">
        <header class="cabecalho-voltar">
          <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(href.catalogo)}>
            <Icone nome="voltar" />
          </button>
          <h1>Modelo</h1>
        </header>
        <p class="texto-apagado">Este modelo não está mais no catálogo.</p>
      </main>
    );
  }

  const agora = Date.now();
  const r = resumoDoModelo(modelo.id, feitosDosProjetos(dados.projetos, dados.sessoes, base, agora));
  const feitos = dados.projetos.filter((p) => p.modeloId === modelo.id).sort((a, b) => (b.entregueEm ?? b.concluidoEm ?? b.criadoEm) - (a.entregueEm ?? a.concluidoEm ?? a.criadoEm));
  const detalhes = [modelo.tipo, modelo.agulha].filter(Boolean).join(' · ');

  const excluir = async () => {
    setMenu(false);
    await excluirModelo(modelo.id);
    voltar(href.catalogo);
    toast(`${modelo.nome} saiu do catálogo`, { rotulo: 'Desfazer', fazer: () => void restaurarModelo(modelo.id) });
  };

  return (
    <main class="detalhe anim-tela">
      <Capa
        class={'detalhe-faixa' + (corClara(modelo.capaCor) ? ' faixa-clara' : '')}
        tag="div"
        cor={modelo.capaCor}
        fotoId={modelo.fotoId}
        semFoto={{ background: `linear-gradient(160deg, ${corValida(modelo.capaCor)}, ${corValida(modelo.capaCor)}cc)` }}
      >
        {modelo.fotoId && <button class="faixa-ver-foto" aria-label="Ver foto" onClick={() => setVendoFoto(true)} />}
        <button class="botao-voltar claro" aria-label="Voltar" onClick={() => voltar(href.catalogo)}>
          <Icone nome="voltar" />
        </button>
        <button class="botao-voltar claro" aria-label="Mais opções" onClick={() => setMenu(true)}>
          <Icone nome="opcoes" />
        </button>
      </Capa>

      <div class="detalhe-corpo">
        <section class="detalhe-cartao">
          <div class="detalhe-titulo">
            <div>
              <h1>{modelo.nome}</h1>
              {detalhes && <p>{detalhes}</p>}
            </div>
            <span class="chip-status catalogo">catálogo</span>
          </div>
          <div class="detalhe-stats tres">
            <div>
              <strong class="preco">{modelo.precoCentavos !== null ? brl(modelo.precoCentavos) : '—'}</strong>
              <span>preço de tabela</span>
            </div>
            <div>
              <strong>{r.minutosPorPeca ? formatarTotal(r.minutosPorPeca * 60_000) : '—'}</strong>
              <span>por peça</span>
            </div>
            <div>
              <strong>{r.vezes}</strong>
              <span>{r.vezes === 1 ? 'vez feito' : 'vezes feito'}</span>
            </div>
          </div>
          {(r.ultimoValorPorPeca !== null || r.horaMedia !== null) && (
            <div class="detalhe-stats">
              <div>
                <strong>{r.ultimoValorPorPeca !== null ? brl(r.ultimoValorPorPeca) : '—'}</strong>
                <span>última venda por peça</span>
              </div>
              <div>
                <strong>{r.horaMedia !== null ? brl(Math.max(0, r.horaMedia)) : '—'}</strong>
                <span>sua hora, em média</span>
              </div>
            </div>
          )}
        </section>

        <button class="botao primario largo detalhe-crono" onClick={() => ir(href.projetoDoModelo(modelo.id))}>
          <Icone nome="mais" tamanho={20} />
          Nova encomenda deste modelo
        </button>

        {modelo.receitaUrl && (
          <>
            <h2 class="secao-titulo">Receita</h2>
            <a class="cartao-acao" href={modelo.receitaUrl} target="_blank" rel="noopener noreferrer">
              <span class="cartao-acao-icone">
                <Icone nome="receita" />
              </span>
              <span class="linha-projeto-texto">
                <strong>Abrir receita</strong>
                <small>{origemDoLink(modelo.receitaUrl)}</small>
              </span>
              <Icone nome="abrir" tamanho={18} />
            </a>
          </>
        )}

        {modelo.anotacoes && (
          <>
            <h2 class="secao-titulo">Anotações</h2>
            <p class="texto-modelo">{modelo.anotacoes}</p>
          </>
        )}

        <h2 class="secao-titulo">Feitos</h2>
        {feitos.length === 0 ? (
          <p class="texto-apagado">Nenhum projeto deste modelo ainda.</p>
        ) : (
          <ul class="lista">
            {feitos.map((p) => {
              const v = p.venda ? vendaDe(p) : null;
              return (
                <li key={p.id} class="linha-projeto" onClick={() => ir(href.projeto(p.id))}>
                  <Capa class="capa" cor={p.capaCor} fotoId={p.fotoId} />
                  <span class="linha-projeto-texto">
                    <strong>{p.cliente ? `Para ${p.cliente}` : p.nome}</strong>
                    <small>
                      {[
                        (p.quantidade ?? 1) > 1 ? `${p.quantidade} peças` : '',
                        p.entregueEm ? `entregue ${diaCurto(p.entregueEm)}` : p.status === 'concluido' ? 'pronto' : 'em aberto'
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  {v && v.valorCentavos > 0 && <span class="linha-preco">{brl(v.valorCentavos)}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Sheet aberta={menu} aoFechar={() => setMenu(false)} titulo={modelo.nome}>
        <div class="menu-acoes">
          <button
            class="botao largo"
            onClick={() => {
              setMenu(false);
              ir(href.editarModelo(modelo.id));
            }}
          >
            Editar modelo
          </button>
          <button class="botao perigo largo" onClick={() => void excluir()}>
            Tirar do catálogo
          </button>
        </div>
      </Sheet>
      {vendoFoto && modelo.fotoId && <VerFoto fotoId={modelo.fotoId} titulo={modelo.nome} aoFechar={() => setVendoFoto(false)} />}
    </main>
  );
}
