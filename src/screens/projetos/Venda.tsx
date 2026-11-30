import { useState } from 'preact/hooks';
import { CampoDinheiro } from '../../components/Campos.tsx';
import { Interruptor } from '../../components/Interruptor.tsx';
import { Sheet } from '../../components/Sheet.tsx';
import { toast } from '../../components/toast.tsx';
import { salvarVenda, salvarVendaEEntregar, type BaseFinanceira } from '../../db/repo.ts';
import type { Projeto } from '../../db/types.ts';
import { faltaReceber, horaComValor, taxasDaShopee, vendaDe, type Divisao, type Venda } from '../../domain/financeiro.ts';
import { brl } from '../../domain/preco.ts';
import { formatarTotal } from '../../domain/tempo.ts';

function Linha({ rotulo, detalhe, valor, classe }: { rotulo: string; detalhe?: string; valor: string; classe?: string }) {
  return (
    <div class={'linha-campo' + (classe ? ` ${classe}` : '')}>
      <span class="linha-campo-texto">
        <strong>{rotulo}</strong>
        {detalhe && <small>{detalhe}</small>}
      </span>
      <span class="linha-valor">{valor}</span>
    </div>
  );
}

/** Valor combinado de uma encomenda ainda não entregue. */
export function CartaoVenda({ venda, quantidade, regras }: { venda: Venda; quantidade: number; regras: BaseFinanceira['regras'] }) {
  if (venda.canal === 'shopee') {
    const taxas = taxasDaShopee(venda.valorCentavos, quantidade, regras);
    return (
      <div class="cartao-lista">
        <Linha rotulo="Na Shopee" detalhe={quantidade > 1 ? `${quantidade} peças` : undefined} valor={brl(venda.valorCentavos)} />
        <Linha rotulo="Taxas" valor={`− ${brl(taxas)}`} />
        <Linha rotulo="Você recebe" valor={brl(venda.valorCentavos - taxas)} classe="linha-total" />
      </div>
    );
  }
  const falta = faltaReceber(venda);
  return (
    <div class="cartao-lista">
      <Linha rotulo="Combinado" detalhe={quantidade > 1 ? `${quantidade} peças` : undefined} valor={brl(venda.valorCentavos)} />
      {venda.freteCentavos > 0 && <Linha rotulo="Frete" valor={brl(venda.freteCentavos)} />}
      {venda.sinalCentavos > 0 && <Linha rotulo="Sinal recebido" valor={`− ${brl(venda.sinalCentavos)}`} />}
      <Linha rotulo={falta > 0 ? 'Falta receber' : 'Já está tudo pago'} valor={falta > 0 ? brl(falta) : ''} classe="linha-total" />
    </div>
  );
}

/** Para onde foi o dinheiro de uma encomenda entregue. */
export function CartaoDivisao({ d }: { d: Divisao }) {
  const tempo = d.minutos > 0 ? `${formatarTotal(d.minutos * 60_000)} × ${brl(d.valorHora)}/h` : undefined;
  return (
    <div class="cartao-lista">
      <Linha rotulo="Recebido" detalhe={d.taxas ? `${brl(d.taxas)} de taxas da Shopee` : undefined} valor={brl(d.recebido)} />
      <Linha rotulo="Material" valor={brl(d.material)} classe="linha-guardar" />
      <Linha rotulo="Ganhos" detalhe={d.faltou > 0 && d.meta > 0 ? `de ${brl(d.meta)} (${tempo})` : tempo} valor={brl(d.ganhos)} classe="linha-guardar" />
      {d.horaReal !== null && <Linha rotulo="Sua hora" valor={brl(Math.max(0, d.horaReal))} classe={d.faltou > 0 ? 'abaixo' : 'acima'} />}
      {d.faltou > 0 ? (
        <Linha rotulo="Faltou para a sua hora" valor={brl(d.faltou)} classe="linha-total negativo" />
      ) : (
        <Linha rotulo="Lucro" valor={brl(d.lucro)} classe="linha-total" />
      )}
    </div>
  );
}

type PropsVenda = {
  aberta: boolean;
  aoFechar: () => void;
  projeto: Projeto;
  regras: BaseFinanceira['regras'];
  /** Tempo do projeto (ou o estimado no cálculo), para mostrar quanto a hora rende. */
  minutos: number;
  materialCentavos: number;
  valorHoraCentavos: number;
  /** Abre para anotar o valor e já entregar. */
  entregar?: boolean;
};

export function VendaSheet(props: PropsVenda) {
  return props.aberta ? <VendaAberta {...props} /> : null;
}

function VendaAberta({ aberta, aoFechar, projeto, regras, minutos, materialCentavos, valorHoraCentavos, entregar = false }: PropsVenda) {
  const [v, setV] = useState<Venda>(vendaDe(projeto));
  const mudar = (parte: Partial<Venda>) => setV((a) => ({ ...a, ...parte }));
  const q = Math.max(1, projeto.quantidade ?? 1);
  const calculado = (projeto.precoCentavos ?? 0) * q;
  const shopee = v.canal === 'shopee';
  const taxas = shopee ? taxasDaShopee(v.valorCentavos, q, regras) : 0;

  const hora = horaComValor(v, q, materialCentavos, minutos, regras);

  const salvar = async () => {
    if (entregar) {
      const d = await salvarVendaEEntregar(projeto.id, v);
      aoFechar();
      toast(d && d.cobrado > 0 ? `Entregue! Seus ganhos: ${brl(d.ganhos)}` : 'Entregue');
      return;
    }
    await salvarVenda(projeto.id, v);
    aoFechar();
    toast('Valor anotado');
  };

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={entregar ? 'Quanto foi a encomenda?' : 'Valor da encomenda'}>
      <label class="rotulo" for="vd-valor">
        {q > 1 ? `Valor das ${q} peças` : 'Valor combinado'}
      </label>
      <CampoDinheiro id="vd-valor" centavos={v.valorCentavos} aoMudar={(c) => mudar({ valorCentavos: c })} rotulo="Valor combinado" />
      {calculado > 0 && calculado !== v.valorCentavos ? (
        <button type="button" class="link-pequeno" onClick={() => mudar({ valorCentavos: calculado })}>
          usar o sugerido ({brl(calculado)})
        </button>
      ) : null}

      <div class="interruptor-shopee">
        <Interruptor
          ligado={shopee}
          aoMudar={(s) => mudar({ canal: s ? 'shopee' : 'direto' })}
          rotulo="Venda pela Shopee"
        />
      </div>

      {!shopee && (
        <div class="grade-2">
          <div>
            <label class="rotulo" for="vd-frete">
              Frete <span class="opcional">opcional</span>
            </label>
            <CampoDinheiro id="vd-frete" centavos={v.freteCentavos} aoMudar={(c) => mudar({ freteCentavos: c })} rotulo="Frete" />
          </div>
          <div>
            <label class="rotulo" for="vd-sinal">
              Sinal recebido <span class="opcional">opcional</span>
            </label>
            <CampoDinheiro id="vd-sinal" centavos={v.sinalCentavos} aoMudar={(c) => mudar({ sinalCentavos: c })} rotulo="Sinal recebido" />
          </div>
        </div>
      )}

      <div class="resumo-hora">
        <span>{shopee ? `Você recebe (taxas: ${brl(taxas)})` : 'Falta receber'}</span>
        <strong>{shopee ? brl(v.valorCentavos - taxas) : brl(faltaReceber(v))}</strong>
      </div>
      {hora !== null && (
        <div class={'hora-ao-vivo' + (hora < valorHoraCentavos ? ' abaixo' : '')}>
          <span>Sua hora fica em</span>
          <strong>{brl(Math.max(0, hora))}</strong>
          <small>{hora < valorHoraCentavos ? `abaixo dos ${brl(valorHoraCentavos)}` : `meta ${brl(valorHoraCentavos)}`}</small>
        </div>
      )}

      <button class="botao primario largo" style={{ marginTop: 16 }} disabled={entregar && v.valorCentavos <= 0} onClick={() => void salvar()}>
        {entregar ? 'Salvar e entregar' : 'Salvar'}
      </button>
    </Sheet>
  );
}
