import { useState } from 'preact/hooks';
import { feitosDosProjetos, precoDoModelo, resumosDosModelos } from '../../app/catalogo.ts';
import { useDadosCrono } from '../../app/dados.ts';
import { useBaseFinanceira } from '../../app/financeiro.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { Capa } from '../../components/Capa.tsx';
import { Icone } from '../../components/Icone.tsx';
import { useLive } from '../../db/hooks.ts';
import { listarModelos } from '../../db/negocio.ts';
import { chaveDoNome } from '../../domain/clientes.ts';
import { buscarModelos, ordenarModelos } from '../../domain/modelos.ts';
import { brl } from '../../domain/preco.ts';
import { formatarTotal } from '../../domain/tempo.ts';

export function Catalogo() {
  const dados = useDadosCrono();
  const base = useBaseFinanceira();
  const modelos = useLive(listarModelos);
  const [busca, setBusca] = useState('');
  if (!dados || !base || !modelos) return <main class="tela" />;

  const agora = Date.now();
  const resumos = resumosDosModelos(modelos, feitosDosProjetos(dados.projetos, dados.sessoes, base, agora));
  const visiveis = buscarModelos(ordenarModelos(modelos, resumos), busca);
  const nomes = new Set(modelos.map((m) => chaveDoNome(m.nome)));
  const vistos = new Set<string>();
  const fora = dados.projetos.filter((p) => {
    const chave = chaveDoNome(p.nome);
    if (p.status !== 'concluido' || p.modeloId || nomes.has(chave) || vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });

  return (
    <main class="tela tela-sem-abas anim-tela catalogo">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(href.inicio)}>
          <Icone nome="voltar" />
        </button>
        <h1>Catálogo</h1>
        {modelos.length > 0 && <span class="contador">{modelos.length}</span>}
      </header>

      {modelos.length === 0 ? (
        <section class="cartao-vazio">
          <h2>Nenhum modelo ainda</h2>
          <button class="botao primario" onClick={() => ir(href.novoModelo)}>
            Novo modelo
          </button>
        </section>
      ) : (
        <>
          {modelos.length > 4 && (
            <div class="busca">
              <input class="campo" type="search" placeholder="Buscar modelo ou tipo…" value={busca} onInput={(e) => setBusca(e.currentTarget.value)} aria-label="Buscar modelos" />
            </div>
          )}
          {visiveis.length === 0 ? (
            <div class="vazio">
              <h2>Nada encontrado</h2>
            </div>
          ) : (
            <ul class="grade-modelos">
              {visiveis.map((m) => {
                const r = resumos.get(m.id);
                const preco = precoDoModelo(m, r);
                return (
                  <li key={m.id}>
                    <button class="cartao-modelo" onClick={() => ir(href.modelo(m.id))}>
                      <Capa class="cartao-modelo-capa" tag="span" cor={m.capaCor} fotoId={m.fotoId} />
                      <span class="cartao-modelo-texto">
                        <strong>{m.nome}</strong>
                        <small>{r && r.vezes > 0 ? (r.vezes === 1 ? 'feito 1 vez' : `feito ${r.vezes} vezes`) : m.tipo}</small>
                        {r?.minutosPorPeca ? <small>{formatarTotal(r.minutosPorPeca * 60_000)} por peça</small> : null}
                        {preco !== null && <span class="cartao-modelo-preco">{brl(preco)}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {fora.length > 0 && !busca.trim() && (
        <section>
          <h2 class="secao-titulo">Já feitos, fora do catálogo</h2>
          <ul class="lista">
            {fora.slice(0, 12).map((p) => (
              <li key={p.id} class="linha-projeto" onClick={() => ir(href.modeloDoProjeto(p.id))}>
                <Capa class="capa" cor={p.capaCor} fotoId={p.fotoId} />
                <span class="linha-projeto-texto">
                  <strong>{p.nome}</strong>
                  <small>{p.tipo}</small>
                </span>
                <span class="botao-redondo" aria-hidden="true">
                  <Icone nome="mais" tamanho={18} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button class="fab" aria-label="Novo modelo" onClick={() => ir(href.novoModelo)}>
        <Icone nome="mais" tamanho={26} espessura={2.2} />
      </button>
    </main>
  );
}
