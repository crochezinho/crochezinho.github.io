import { useEffect, useRef, useState } from 'preact/hooks';
import { AGULHAS, TIPOS } from '../../app/constantes.ts';
import { CampoInteiro } from '../../components/Campos.tsx';
import { SeletorCapa } from '../../components/SeletorCapa.tsx';
import { useDadosCrono } from '../../app/dados.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { Icone } from '../../components/Icone.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { listarModelos } from '../../db/negocio.ts';
import { CAPA_PADRAO, criarProjeto, editarProjeto, type CamposProjeto } from '../../db/repo.ts';
import { agruparClientes, grafiaDaCliente } from '../../domain/clientes.ts';

export function ProjetoForm({ id, cliente: clienteInicial, modeloId }: { id: string | null; cliente?: string; modeloId?: string }) {
  const dados = useDadosCrono();
  const modelos = useLive(listarModelos);
  const modelo = modeloId ? modelos?.find((m) => m.id === modeloId) : undefined;
  const projeto = id ? dados?.projetos.find((p) => p.id === id) : undefined;
  const [campos, setCampos] = useState<CamposProjeto>({ nome: '', tipo: TIPOS[0], agulha: '', capaCor: CAPA_PADRAO, quantidade: 1, cliente: clienteInicial ?? '', entregaEm: null, fotoId: null });
  const [carregado, setCarregado] = useState(!id && !modeloId);
  const nomeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (projeto && !carregado) {
      setCampos({
        nome: projeto.nome,
        tipo: projeto.tipo,
        agulha: projeto.agulha,
        capaCor: projeto.capaCor,
        quantidade: projeto.quantidade ?? 1,
        cliente: projeto.cliente ?? '',
        entregaEm: projeto.entregaEm ?? null,
        fotoId: projeto.fotoId ?? null
      });
      setCarregado(true);
    }
    if (!id && modelo && !carregado) {
      setCampos((c) => ({ ...c, nome: modelo.nome, tipo: modelo.tipo || c.tipo, agulha: modelo.agulha, capaCor: modelo.capaCor, fotoId: modelo.fotoId }));
      setCarregado(true);
    }
  }, [projeto, modelo, carregado]);

  useEffect(() => {
    if (!id) setTimeout(() => nomeRef.current?.focus(), 80);
  }, [id]);

  if (!carregado) {
    if (modeloId && modelos && !modelo) setCarregado(true);
    return <main class="tela">{dados && id && !projeto && <p class="texto-apagado">Projeto não encontrado.</p>}</main>;
  }

  const mudar = (parte: Partial<CamposProjeto>) => setCampos((c) => ({ ...c, ...parte }));
  const agulhaOutra = campos.agulha !== '' && !AGULHAS.includes(campos.agulha);

  const outros = (dados?.projetos ?? []).filter((p) => p.id !== id);
  const nomesDeClientes = agruparClientes(outros, () => 0).map((c) => c.nome);

  const salvar = async (e: Event) => {
    e.preventDefault();
    const final = { ...campos, cliente: grafiaDaCliente(outros, campos.cliente) };
    if (id) {
      await editarProjeto(id, final);
      toast('Projeto atualizado');
      voltar(href.projeto(id));
    } else {
      const novoId = await criarProjeto(final.nome, modelo ? { ...final, modeloId: modelo.id, receitaUrl: modelo.receitaUrl } : final);
      toast('Projeto criado');
      ir(href.projeto(novoId), true);
    }
  };

  return (
    <main class="tela tela-sem-abas anim-tela">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(id ? href.projeto(id) : modeloId ? href.modelo(modeloId) : href.projetos)}>
          <Icone nome="voltar" />
        </button>
        <h1>{id ? 'Editar projeto' : clienteInicial ? `Encomenda para ${clienteInicial}` : modelo ? 'Nova encomenda' : 'Novo projeto'}</h1>
      </header>

      <form onSubmit={salvar}>
        <label class="rotulo" for="pf-nome">
          Como vai se chamar?
        </label>
        <input
          id="pf-nome"
          ref={nomeRef}
          class="campo"
          value={campos.nome}
          onInput={(e) => mudar({ nome: e.currentTarget.value })}
          placeholder="ex: Coelha Lavanda"
          autocomplete="off"
        />

        <p class="rotulo">Tipo</p>
        <div class="chips" role="radiogroup" aria-label="Tipo">
          {TIPOS.map((t) => (
            <button type="button" key={t} role="radio" aria-checked={campos.tipo === t} class={'chip' + (campos.tipo === t ? ' ativo' : '')} onClick={() => mudar({ tipo: t })}>
              {t}
            </button>
          ))}
        </div>

        <label class="rotulo" for="pf-qtd">
          Peças iguais
        </label>
        <CampoInteiro id="pf-qtd" valor={campos.quantidade} aoMudar={(q) => mudar({ quantidade: q })} rotulo="Peças iguais" sufixo="un" max={9999} minimo={1} />

        <div class="grade-2">
          <div>
            <label class="rotulo" for="pf-cliente">
              Para quem <span class="opcional">opcional</span>
            </label>
            <input
              id="pf-cliente"
              class="campo"
              value={campos.cliente}
              onInput={(e) => mudar({ cliente: e.currentTarget.value })}
              placeholder="ex: Júlia"
              autocomplete="off"
              list="pf-clientes"
            />
            <datalist id="pf-clientes">
              {nomesDeClientes.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          <div>
            <label class="rotulo" for="pf-entrega">
              Entrega <span class="opcional">opcional</span>
            </label>
            <input
              id="pf-entrega"
              class="campo campo-data"
              type="date"
              value={campos.entregaEm ?? ''}
              onInput={(e) => mudar({ entregaEm: e.currentTarget.value || null })}
            />
          </div>
        </div>
        {campos.entregaEm && (
          <button type="button" class="link-pequeno" style={{ marginTop: 6 }} onClick={() => mudar({ entregaEm: null })}>
            tirar a data de entrega
          </button>
        )}

        <p class="rotulo">Agulha</p>
        <div class="chips" role="radiogroup" aria-label="Agulha">
          {AGULHAS.map((a) => (
            <button
              type="button"
              key={a}
              role="radio"
              aria-checked={campos.agulha === a}
              class={'chip' + (campos.agulha === a ? ' ativo' : '')}
              onClick={() => mudar({ agulha: campos.agulha === a ? '' : a })}
            >
              {a}
            </button>
          ))}
        </div>
        <input
          class="campo"
          style={{ marginTop: 10 }}
          value={agulhaOutra ? campos.agulha : ''}
          onInput={(e) => mudar({ agulha: e.currentTarget.value })}
          placeholder="outro tamanho (ex: 6 mm)"
          aria-label="Outro tamanho de agulha"
        />

        <p class="rotulo">Capa</p>
        <SeletorCapa cor={campos.capaCor} aoMudarCor={(c) => mudar({ capaCor: c })} fotoId={campos.fotoId} aoMudarFoto={(f) => mudar({ fotoId: f })} />

        <button type="submit" class="botao primario largo" style={{ marginTop: 28 }}>
          {id ? 'Salvar alterações' : 'Criar projeto'}
        </button>
      </form>
    </main>
  );
}
