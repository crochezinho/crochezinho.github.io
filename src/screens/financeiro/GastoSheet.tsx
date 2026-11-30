import { useEffect, useState } from 'preact/hooks';
import { CampoDinheiro } from '../../components/Campos.tsx';
import { Icone, type NomeIcone } from '../../components/Icone.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { toast } from '../../components/toast.tsx';
import { criarGasto, editarGasto, excluirGasto, restaurarGasto, type CamposGasto } from '../../db/negocio.ts';
import type { Gasto } from '../../db/types.ts';
import { CATEGORIAS, diaDe, diaValido, type CategoriaGasto } from '../../domain/gastos.ts';
import { brl } from '../../domain/preco.ts';

const ICONES: Record<CategoriaGasto, NomeIcone> = {
  fios: 'novelos',
  embalagem: 'caixa',
  envio: 'encomenda',
  ferramentas: 'combinar',
  outros: 'gastos'
};

export function IconeCategoria({ categoria }: { categoria: CategoriaGasto }) {
  return (
    <span class={`icone-categoria cat-${categoria}`}>
      <Icone nome={ICONES[categoria] ?? 'gastos'} />
    </span>
  );
}

type Quando = 'hoje' | 'ontem' | 'outro';

function quandoDe(dia: string, agora: number): Quando {
  if (dia === diaDe(agora)) return 'hoje';
  if (dia === diaDe(agora - 86_400_000)) return 'ontem';
  return 'outro';
}

export function GastoSheet({ aberta, aoFechar, gasto }: { aberta: boolean; aoFechar: () => void; gasto: Gasto | null }) {
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={gasto ? 'Gasto' : 'Anotar gasto'}>
      {aberta && <Formulario key={gasto?.id ?? 'novo'} gasto={gasto} aoFechar={aoFechar} />}
    </Sheet>
  );
}

function Formulario({ gasto, aoFechar }: { gasto: Gasto | null; aoFechar: () => void }) {
  const agora = Date.now();
  const [c, setC] = useState<CamposGasto>(
    gasto ? { valorCentavos: gasto.valorCentavos, categoria: gasto.categoria, descricao: gasto.descricao, dia: gasto.dia } : { valorCentavos: 0, categoria: 'fios', descricao: '', dia: diaDe(agora) }
  );
  const [quando, setQuando] = useState<Quando>(quandoDe(c.dia, agora));
  const [erro, setErro] = useState('');
  const mudar = (parte: Partial<CamposGasto>) => setC((a) => ({ ...a, ...parte }));

  useEffect(() => {
    setTimeout(() => (document.getElementById('gs-valor') as HTMLInputElement | null)?.focus(), 120);
  }, []);

  const escolherQuando = (q: Quando) => {
    setQuando(q);
    if (q === 'hoje') mudar({ dia: diaDe(agora) });
    if (q === 'ontem') mudar({ dia: diaDe(agora - 86_400_000) });
  };

  const salvar = async (e: Event) => {
    e.preventDefault();
    if (c.valorCentavos <= 0) return setErro('Digite o valor.');
    if (!diaValido(c.dia)) return setErro('Escolha o dia.');
    if (gasto) {
      await editarGasto(gasto.id, c);
      toast('Gasto atualizado');
    } else {
      await criarGasto(c);
      toast(`Gasto de ${brl(c.valorCentavos)} anotado`);
    }
    aoFechar();
  };

  const apagar = async () => {
    if (!gasto) return;
    await excluirGasto(gasto.id);
    aoFechar();
    toast('Gasto apagado', { rotulo: 'Desfazer', fazer: () => void restaurarGasto(gasto.id) });
  };

  return (
    <form class="form-gasto" onSubmit={salvar}>
      <label class="rotulo" for="gs-valor">
        Valor
      </label>
      <div class="campo-grande">
        <CampoDinheiro
          id="gs-valor"
          centavos={c.valorCentavos}
          aoMudar={(v) => {
            setErro('');
            mudar({ valorCentavos: v });
          }}
          rotulo="Valor do gasto"
        />
      </div>

      <p class="rotulo" id="gs-cat">
        Com o quê
      </p>
      <div class="chips" role="radiogroup" aria-labelledby="gs-cat">
        {CATEGORIAS.map((cat) => (
          <button
            type="button"
            key={cat.id}
            role="radio"
            aria-checked={c.categoria === cat.id}
            class={'chip' + (c.categoria === cat.id ? ' ativo' : '')}
            onClick={() => mudar({ categoria: cat.id })}
          >
            {cat.nome}
          </button>
        ))}
      </div>

      <label class="rotulo" for="gs-desc">
        O que foi <span class="opcional">opcional</span>
      </label>
      <input id="gs-desc" class="campo" value={c.descricao} maxLength={80} placeholder="3 novelos Balloon Amigo" onInput={(e) => mudar({ descricao: e.currentTarget.value })} />

      <p class="rotulo" id="gs-dia">
        Quando
      </p>
      <div class="chips" role="radiogroup" aria-labelledby="gs-dia">
        {(
          [
            ['hoje', 'Hoje'],
            ['ontem', 'Ontem'],
            ['outro', 'Outro dia']
          ] as [Quando, string][]
        ).map(([q, nome]) => (
          <button type="button" key={q} role="radio" aria-checked={quando === q} class={'chip' + (quando === q ? ' ativo' : '')} onClick={() => escolherQuando(q)}>
            {nome}
          </button>
        ))}
      </div>
      {quando === 'outro' && (
        <input
          class="campo campo-data"
          type="date"
          aria-label="Dia do gasto"
          value={c.dia}
          max={diaDe(agora)}
          onInput={(e) => {
            setErro('');
            mudar({ dia: e.currentTarget.value });
          }}
        />
      )}

      {erro && <p class="erro">{erro}</p>}

      <button type="submit" class="botao primario largo" style={{ marginTop: 20 }}>
        Salvar
      </button>
      {gasto && (
        <button type="button" class="botao perigo largo" style={{ marginTop: 10 }} onClick={() => void apagar()}>
          Apagar gasto
        </button>
      )}
    </form>
  );
}
