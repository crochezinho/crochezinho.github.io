import { href, ir } from '../../app/router.ts';
import { Icone, type NomeIcone } from '../../components/Icone.tsx';
import { salvarConfig } from '../../db/repo.ts';
import { irParaAba } from '../calculadora/AbasCalcular.tsx';
import type { AbaCalc } from '../vender/estado.ts';

type Tom = 'rosa' | 'salvia' | 'mel' | 'lavanda' | 'neutro';

interface Item {
  rotulo: string;
  icone: NomeIcone;
  ir: () => void | Promise<void>;
}

const vista = (v: 'todos' | 'encomendas' | 'clientes') => async () => {
  await salvarConfig('projetos.vista', v);
  ir(href.projetos);
};

const calc = (aba: AbaCalc) => async () => {
  await irParaAba(aba);
  ir(href.calcular);
};

const SECOES: { titulo: string; tom: Tom; itens: Item[] }[] = [
  {
    titulo: 'Produção',
    tom: 'rosa',
    itens: [
      { rotulo: 'Cronômetro', icone: 'relogio', ir: () => ir(href.crono()) },
      { rotulo: 'Projetos', icone: 'projetos', ir: vista('todos') },
      { rotulo: 'Encomendas', icone: 'encomenda', ir: vista('encomendas') },
      { rotulo: 'Clientes', icone: 'cliente', ir: vista('clientes') },
      { rotulo: 'Catálogo', icone: 'catalogo', ir: () => ir(href.catalogo) },
      { rotulo: 'Novo projeto', icone: 'mais', ir: () => ir(href.novoProjeto) }
    ]
  },
  {
    titulo: 'Novelos',
    tom: 'salvia',
    itens: [
      { rotulo: 'Meus novelos', icone: 'novelos', ir: () => ir(href.novelos) },
      { rotulo: 'Novo novelo', icone: 'mais', ir: () => ir(href.novoNovelo) },
      { rotulo: 'Combinar fios', icone: 'combinar', ir: () => ir(href.escolherParaCombinar) },
      { rotulo: 'Peso das embalagens', icone: 'balanca', ir: () => ir(href.configSecao('embalagens')) }
    ]
  },
  {
    titulo: 'Preço e venda',
    tom: 'mel',
    itens: [
      { rotulo: 'Calcular preço', icone: 'calcular', ir: calc('preco') },
      { rotulo: 'Valor da hora', icone: 'relogio', ir: () => ir(href.configSecao('calculadora')) },
      { rotulo: 'Orçamento', icone: 'compartilhar', ir: () => ir(href.orcamento(null)) },
      { rotulo: 'Taxas da Shopee', icone: 'loja', ir: calc('shopee') },
      { rotulo: 'Embalagem de envio', icone: 'caixa', ir: calc('embalagem') },
      { rotulo: 'Dicas para vender', icone: 'dica', ir: () => ir(href.dicasShopee) }
    ]
  },
  {
    titulo: 'Criar',
    tom: 'rosa',
    itens: [
      { rotulo: 'Estúdio', icone: 'pincel', ir: () => ir(href.estudio) },
      { rotulo: 'Nova arte', icone: 'mais', ir: () => ir(href.novaArte) }
    ]
  },
  {
    titulo: 'Dinheiro',
    tom: 'lavanda',
    itens: [
      { rotulo: 'Financeiro', icone: 'dinheiro', ir: () => ir(href.financeiro()) },
      { rotulo: 'Gastos', icone: 'gastos', ir: () => ir(href.financeiro(null, 'gastos')) },
      { rotulo: 'Anotar gasto', icone: 'mais', ir: () => ir(href.novoGasto) }
    ]
  },
  {
    titulo: 'App',
    tom: 'neutro',
    itens: [
      { rotulo: 'Configurações', icone: 'engrenagem', ir: () => ir(href.config) },
      { rotulo: 'Sincronização', icone: 'sincronizar', ir: () => ir(href.configSecao('sincronizacao')) },
      { rotulo: 'Backup', icone: 'baixar', ir: () => ir(href.configSecao('backup')) }
    ]
  }
];

export function Menu() {
  return (
    <main class="tela anim-tela menu-tudo">
      <header class="cabecalho menu-tudo-topo">
        <h1 class="titulo-grande">Tudo</h1>
        <button class="botao-voltar botao-config" aria-label="Configurações" onClick={() => ir(href.config)}>
          <Icone nome="engrenagem" />
        </button>
      </header>

      {SECOES.map((s) => (
        <section key={s.titulo} class="menu-secao">
          <h2 class="secao-titulo">{s.titulo}</h2>
          <ul class={`menu-grade tom-${s.tom}`}>
            {s.itens.map((it) => (
              <li key={it.rotulo}>
                <button class="menu-item" onClick={() => void it.ir()}>
                  <span class="menu-icone">
                    <Icone nome={it.icone} />
                  </span>
                  <span>{it.rotulo}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
