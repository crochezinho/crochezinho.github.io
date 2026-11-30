import '@fontsource/quicksand/latin-500.css';
import '@fontsource/quicksand/latin-700.css';
import { useEffect, useState } from 'preact/hooks';
import { useDadosCrono } from '../../app/dados.ts';
import { compartilharImagem, desenharOrcamento, formatarCep, nomeDoArquivo, totalDoOrcamento, type DadosOrcamento } from '../../app/orcamento.ts';
import { href, voltar } from '../../app/router.ts';
import { CampoDinheiro } from '../../components/Campos.tsx';
import { Icone } from '../../components/Icone.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { lerConfig, salvarConfig, salvarVenda } from '../../db/repo.ts';
import type { Projeto } from '../../db/types.ts';
import { vendaDe } from '../../domain/financeiro.ts';
import { brl } from '../../domain/preco.ts';

export const CHAVE_ESTILO = 'orcamento.estilo';
const MODALIDADES = ['Correios SEDEX', 'Correios PAC'];

export function Orcamento({ projetoId, valor }: { projetoId: string | null; valor: number | null }) {
  const dados = useDadosCrono();
  const modalidade = useLive(async () => (await lerConfig<{ modalidade?: string } | null>(CHAVE_ESTILO, null))?.modalidade ?? 'Correios SEDEX');
  if (!dados || modalidade === undefined) return <main class="tela" />;
  const projeto = projetoId ? dados.projetos.find((p) => p.id === projetoId) : undefined;
  return <Editor projeto={projeto} valor={valor} modalidade={modalidade} />;
}

function inicial(projeto: Projeto | undefined, valor: number | null, modalidade: string): DadosOrcamento {
  const q = projeto?.quantidade ?? 1;
  const venda = projeto ? vendaDe(projeto) : null;
  return {
    nome: projeto ? (q > 1 ? `${projeto.nome} (${q} peças)` : projeto.nome) : '',
    valorCentavos: valor ?? venda?.valorCentavos ?? 0,
    modalidade,
    cep: '',
    chegaEm: null,
    freteCentavos: venda?.freteCentavos ?? 0
  };
}

function Editor({ projeto, valor, modalidade }: { projeto: Projeto | undefined; valor: number | null; modalidade: string }) {
  const [d, setD] = useState(() => inicial(projeto, valor, modalidade));
  const [imagem, setImagem] = useState<{ blob: Blob; url: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const mudar = (parte: Partial<DadosOrcamento>) => setD((a) => ({ ...a, ...parte }));

  useEffect(() => {
    let vivo = true;
    let url: string | null = null;
    const espera = setTimeout(() => {
      void desenharOrcamento(d)
        .then((blob) => {
          if (!vivo) return;
          url = URL.createObjectURL(blob);
          setImagem({ blob, url });
        })
        .catch(() => vivo && toast('Não foi possível gerar a imagem'));
    }, 200);
    return () => {
      vivo = false;
      clearTimeout(espera);
      if (url) setTimeout(() => URL.revokeObjectURL(url!), 2000);
    };
  }, [d]);

  const enviar = async () => {
    if (!imagem) return;
    setEnviando(true);
    try {
      if (d.modalidade.trim()) void salvarConfig(CHAVE_ESTILO, { modalidade: d.modalidade.trim() });
      const r = await compartilharImagem(imagem.blob, nomeDoArquivo(`orçamento ${d.nome}`));
      if (r === 'cancelou') return;
      if (r === 'baixou') toast('Imagem salva nos downloads');
      if (projeto && (projeto.cliente || projeto.entregaEm)) {
        const v = vendaDe(projeto);
        if (v.canal === 'direto' && (!projeto.venda || v.valorCentavos !== d.valorCentavos || v.freteCentavos !== d.freteCentavos)) {
          await salvarVenda(projeto.id, { ...v, valorCentavos: d.valorCentavos, freteCentavos: d.freteCentavos });
        }
      }
    } finally {
      setEnviando(false);
    }
  };

  const total = totalDoOrcamento(d);

  return (
    <main class="tela tela-sem-abas anim-tela orcamento">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(projeto ? href.projeto(projeto.id) : href.calcular)}>
          <Icone nome="voltar" />
        </button>
        <h1>Orçamento</h1>
      </header>

      <div class="previa-orcamento">{imagem ? <img src={imagem.url} alt="Prévia do orçamento" /> : null}</div>

      <label class="rotulo" for="orc-nome">
        Peça
      </label>
      <input
        id="orc-nome"
        class="campo"
        value={d.nome}
        onInput={(e) => mudar({ nome: e.currentTarget.value })}
        placeholder="ex: Pelúcia de cachorrinho"
        autocomplete="off"
      />

      <label class="rotulo" for="orc-valor">
        Valor
      </label>
      <CampoDinheiro id="orc-valor" centavos={d.valorCentavos} aoMudar={(v) => mudar({ valorCentavos: v })} rotulo="Valor da peça" />

      <label class="rotulo" for="orc-modalidade">
        Frete
      </label>
      <input
        id="orc-modalidade"
        class="campo"
        list="orc-modalidades"
        value={d.modalidade}
        onInput={(e) => mudar({ modalidade: e.currentTarget.value })}
        placeholder="ex: Correios SEDEX"
        autocomplete="off"
      />
      <datalist id="orc-modalidades">
        {MODALIDADES.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <div class="grade-2">
        <div>
          <label class="rotulo" for="orc-cep">
            CEP
          </label>
          <input
            id="orc-cep"
            class="campo"
            inputMode="numeric"
            value={d.cep}
            onInput={(e) => mudar({ cep: formatarCep(e.currentTarget.value) })}
            placeholder="00000-000"
            autocomplete="off"
          />
        </div>
        <div>
          <label class="rotulo" for="orc-chega">
            Chega em
          </label>
          <input
            id="orc-chega"
            class="campo campo-data"
            type="date"
            value={d.chegaEm ?? ''}
            onInput={(e) => mudar({ chegaEm: e.currentTarget.value || null })}
          />
        </div>
      </div>

      <label class="rotulo" for="orc-frete">
        Valor do frete
      </label>
      <CampoDinheiro id="orc-frete" centavos={d.freteCentavos} aoMudar={(v) => mudar({ freteCentavos: v })} rotulo="Valor do frete" />

      <button class="botao primario largo orcamento-enviar" disabled={!imagem || enviando || total <= 0} onClick={() => void enviar()}>
        <Icone nome="compartilhar" tamanho={20} />
        Compartilhar · {brl(total)}
      </button>
    </main>
  );
}
