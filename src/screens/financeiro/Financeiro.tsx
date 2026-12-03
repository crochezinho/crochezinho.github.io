import { useState } from 'preact/hooks';
import { useDadosCrono } from '../../app/dados.ts';
import { diaCurto } from '../../app/datas.ts';
import { divisaoDe, entreguesNoMes, useBaseFinanceira } from '../../app/financeiro.ts';
import { href, ir, voltar, type AbaFinanceiro } from '../../app/router.ts';
import { Icone } from '../../components/Icone.tsx';
import { useLive } from '../../db/hooks.ts';
import { listarGastos } from '../../db/negocio.ts';
import type { Gasto, Projeto } from '../../db/types.ts';
import { aReceber, horaDoMes, mesDe, mesVizinho, nomeDoMes, somar, vendaDe, type Divisao } from '../../domain/financeiro.ts';
import { gastosDoMes, nomeDaCategoria, porCategoria, primeiroMes, somaGastos } from '../../domain/gastos.ts';
import { brl } from '../../domain/preco.ts';
import { GastoSheet, IconeCategoria } from './GastoSheet.tsx';

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (parte: number, total: number) => (total > 0 ? `${Math.max(0, Math.min(100, (parte / total) * 100))}%` : '0%');
const diaDoGasto = (dia: string) => {
  const [a, m, d] = dia.split('-').map(Number);
  return diaCurto(new Date(a, m - 1, d).getTime());
};

export function Financeiro({ mes: mesRota, aba, novoGasto }: { mes: string | null; aba: AbaFinanceiro; novoGasto: boolean }) {
  const dados = useDadosCrono();
  const base = useBaseFinanceira();
  const gastos = useLive(listarGastos);
  const [editando, setEditando] = useState<Gasto | null>(null);
  if (!dados || !base || !gastos) return <main class="tela" />;

  const agora = Date.now();
  const atual = mesDe(agora);
  const mes = mesRota && /^\d{4}-\d{2}$/.test(mesRota) && mesRota <= atual ? mesRota : atual;
  const primeiro = primeiroMes([...dados.projetos.filter((p) => p.entregueEm).map((p) => mesDe(p.entregueEm!)), ...gastos.map((g) => g.dia.slice(0, 7))], atual);
  const doMes = entreguesNoMes(dados.projetos, mes).map((p) => ({ p, d: divisaoDe(p, dados.sessoes, base, agora) }));
  const comValor = doMes.filter((x) => x.d.cobrado > 0);
  const semValor = doMes.filter((x) => x.d.cobrado <= 0);
  const r = somar(comValor.map((x) => x.d));
  const hora = horaDoMes(r);
  const gastosMes = gastosDoMes(gastos, mes);
  const totalGastos = somaGastos(gastosMes);
  const sobraMaterial = r.material - totalGastos;
  const abertas = dados.projetos.filter((p) => !p.entregueEm && p.venda && p.venda.valorCentavos > 0);
  const falta = aReceber(abertas.map(vendaDe));
  const trocarMes = (passo: number) => ir(href.financeiro(mesVizinho(mes, passo), aba), true);
  const trocarAba = (a: AbaFinanceiro) => ir(href.financeiro(mesRota, a), true);
  const fecharNovo = () => ir(href.financeiro(mesRota, 'gastos'), true);

  return (
    <main class="tela tela-sem-abas anim-tela financeiro">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(href.inicio)}>
          <Icone nome="voltar" />
        </button>
        <h1>Financeiro</h1>
      </header>

      <div class="financeiro-mes">
        <button class="botao-voltar" aria-label="Mês anterior" disabled={mes <= primeiro} onClick={() => trocarMes(-1)}>
          <Icone nome="voltar" />
        </button>
        <strong>{maiuscula(nomeDoMes(mes, true))}</strong>
        <button class="botao-voltar seta-direita" aria-label="Próximo mês" disabled={mes >= atual} onClick={() => trocarMes(1)}>
          <Icone nome="voltar" />
        </button>
      </div>

      <section class="cartao-recebido">
        <div class="recebido-topo">
          <span>Recebido</span>
          <strong>{brl(r.recebido)}</strong>
        </div>
        {r.recebido > 0 && (
          <div class="barra-divisao" aria-hidden="true">
            <span class="parte-ganhos" style={{ width: pct(r.ganhos, r.recebido) }} />
            <span class="parte-material" style={{ width: pct(r.material, r.recebido) }} />
            {r.lucro > 0 && <span class="parte-lucro" style={{ width: pct(r.lucro, r.recebido) }} />}
          </div>
        )}
        <div class="recebido-partes">
          <div>
            <span class="legenda">
              <i class="parte-ganhos" />
              Ganhos
            </span>
            <strong>{brl(r.ganhos)}</strong>
            {hora !== null && <small>{brl(Math.max(0, hora))} por hora</small>}
          </div>
          <div>
            <span class="legenda">
              <i class="parte-material" />
              Material
            </span>
            <strong>{brl(r.material)}</strong>
            {r.taxas > 0 && <small>taxas {brl(r.taxas)}</small>}
          </div>
          {r.lucro > 0 && (
            <div>
              <span class="legenda">
                <i class="parte-lucro" />
                Lucro
              </span>
              <strong>{brl(r.lucro)}</strong>
            </div>
          )}
        </div>
        {r.faltou > 0 && (
          <p class="faixa-faltou">
            <span>Faltou para a sua hora</span>
            <strong>{brl(r.faltou)}</strong>
          </p>
        )}
      </section>

      <div class="cartao-lista">
        <div class="linha-campo">
          <span class="linha-campo-texto">
            <strong>Material separado</strong>
          </span>
          <span class="linha-valor">{brl(r.material)}</span>
        </div>
        <button class="linha-campo linha-botao" onClick={() => trocarAba('gastos')}>
          <span class="linha-campo-texto">
            <strong>Gastos do mês</strong>
          </span>
          <span class="linha-valor">{totalGastos > 0 ? `− ${brl(totalGastos)}` : brl(0)}</span>
        </button>
        <div class={'linha-campo linha-total' + (sobraMaterial < 0 ? ' negativo' : sobraMaterial > 0 ? ' positivo' : '')}>
          <span class="linha-campo-texto">
            <strong>{sobraMaterial < 0 ? 'Gastou além do material' : 'Sobrou de material'}</strong>
          </span>
          <span class="linha-valor">{brl(Math.abs(sobraMaterial))}</span>
        </div>
      </div>

      {falta > 0 && mes === atual && (
        <button class="cartao-receber" onClick={() => ir(href.projetos)}>
          <span class="linha-projeto-texto">
            <strong>A receber</strong>
            <small>{abertas.length === 1 ? abertas[0].nome : `${abertas.length} encomendas`}</small>
          </span>
          <span class="linha-valor">{brl(falta)}</span>
        </button>
      )}

      <div class="segmentado financeiro-abas" role="tablist" aria-label="Mostrar">
        <button role="tab" aria-selected={aba === 'encomendas'} class={aba === 'encomendas' ? 'ativo' : ''} onClick={() => trocarAba('encomendas')}>
          Encomendas
        </button>
        <button role="tab" aria-selected={aba === 'gastos'} class={aba === 'gastos' ? 'ativo' : ''} onClick={() => trocarAba('gastos')}>
          Gastos
        </button>
      </div>

      {aba === 'encomendas' ? (
        <Encomendas mes={mes} lista={[...comValor, ...semValor]} />
      ) : (
        <Gastos mes={mes} gastos={gastosMes} total={totalGastos} aoEditar={setEditando} />
      )}

      {aba === 'gastos' && (
        <button class="fab" aria-label="Anotar gasto" onClick={() => ir(href.novoGasto)}>
          <Icone nome="mais" tamanho={26} espessura={2.2} />
        </button>
      )}

      <GastoSheet aberta={novoGasto} aoFechar={fecharNovo} gasto={null} />
      <GastoSheet aberta={!!editando} aoFechar={() => setEditando(null)} gasto={editando} />
    </main>
  );
}

function Encomendas({ mes, lista }: { mes: string; lista: { p: Projeto; d: Divisao }[] }) {
  if (!lista.length) {
    return (
      <section class="cartao-vazio">
        <h2>Nenhuma entrega em {nomeDoMes(mes)}</h2>
      </section>
    );
  }
  return (
    <section>
      <h2 class="secao-titulo">Entregues em {nomeDoMes(mes)}</h2>
      <ul class="lista">
        {lista.map(({ p, d }) => (
          <li key={p.id} class="linha-venda" onClick={() => ir(href.projeto(p.id))}>
            <div class="linha-venda-topo">
              <span class="linha-projeto-texto">
                <strong>{p.nome}</strong>
                <small>{[p.cliente && `para ${p.cliente}`, vendaDe(p).canal === 'shopee' && 'Shopee', `entregue ${diaCurto(p.entregueEm!)}`].filter(Boolean).join(' · ')}</small>
              </span>
              <span class="linha-valor">{d.cobrado > 0 ? brl(d.recebido) : '—'}</span>
            </div>
            {d.cobrado > 0 ? (
              <>
                <dl class="linha-venda-partes">
                  <div>
                    <dt>Material</dt>
                    <dd>{brl(d.material)}</dd>
                  </div>
                  <div>
                    <dt>Ganhos</dt>
                    <dd>{brl(d.ganhos)}</dd>
                  </div>
                  <div class={d.faltou > 0 ? 'abaixo' : ''}>
                    <dt>Sua hora</dt>
                    <dd>{d.horaReal !== null ? brl(Math.max(0, d.horaReal)) : '—'}</dd>
                  </div>
                </dl>
                {d.faltou > 0 && (
                  <p class="faixa-faltou pequena">
                    <span>Faltou para a sua hora</span>
                    <strong>{brl(d.faltou)}</strong>
                  </p>
                )}
                {d.lucro > 0 && (
                  <p class="faixa-lucro">
                    <span>Lucro</span>
                    <strong>{brl(d.lucro)}</strong>
                  </p>
                )}
              </>
            ) : (
              <p class="texto-apagado">Sem valor anotado</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Gastos({ mes, gastos, total, aoEditar }: { mes: string; gastos: Gasto[]; total: number; aoEditar: (g: Gasto) => void }) {
  if (!gastos.length) {
    return (
      <section class="cartao-vazio">
        <h2>Nenhum gasto em {nomeDoMes(mes)}</h2>
        <button class="botao primario" onClick={() => ir(href.novoGasto)}>
          Anotar gasto
        </button>
      </section>
    );
  }
  const categorias = porCategoria(gastos);
  return (
    <>
      <section class="cartao-gastos">
        <div class="recebido-topo">
          <span>Gastos</span>
          <strong>{brl(total)}</strong>
        </div>
        <ul class="gastos-categorias">
          {categorias.map((c) => (
            <li key={c.categoria}>
              <span class="gastos-cat-linha">
                <span>{c.nome}</span>
                <strong>{brl(c.total)}</strong>
              </span>
              <span class="gastos-cat-barra" aria-hidden="true">
                <span class={`cat-${c.categoria}`} style={{ width: pct(c.total, total) }} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 class="secao-titulo">{maiuscula(nomeDoMes(mes))}</h2>
        <ul class="lista-gastos">
          {gastos.map((g) => (
            <li key={g.id}>
              <button class="linha-gasto" onClick={() => aoEditar(g)}>
                <IconeCategoria categoria={g.categoria} />
                <span class="linha-projeto-texto">
                  <strong>{g.descricao || nomeDaCategoria(g.categoria)}</strong>
                  <small>{[g.descricao && nomeDaCategoria(g.categoria), diaDoGasto(g.dia)].filter(Boolean).join(' · ')}</small>
                </span>
                <span class="linha-valor">{brl(g.valorCentavos)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
