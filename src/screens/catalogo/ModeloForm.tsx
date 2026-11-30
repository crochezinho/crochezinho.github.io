import { useEffect, useRef, useState } from 'preact/hooks';
import { AGULHAS, TIPOS } from '../../app/constantes.ts';
import { useDadosCrono } from '../../app/dados.ts';
import { href, ir, voltar } from '../../app/router.ts';
import { CampoDinheiro } from '../../components/Campos.tsx';
import { Icone } from '../../components/Icone.tsx';
import { SeletorCapa } from '../../components/SeletorCapa.tsx';
import { toast } from '../../components/toast.tsx';
import { useLive } from '../../db/hooks.ts';
import { criarModelo, editarModelo, ligarAoModelo, listarModelos, type CamposModelo } from '../../db/negocio.ts';
import { CAPA_PADRAO } from '../../db/repo.ts';
import { lerLink } from '../../domain/receita.ts';

const VAZIO: CamposModelo = { nome: '', tipo: TIPOS[0], agulha: '', capaCor: CAPA_PADRAO, fotoId: null, receitaUrl: '', anotacoes: '', precoCentavos: null };

export function ModeloForm({ id, projetoId }: { id: string | null; projetoId?: string }) {
  const dados = useDadosCrono();
  const modelos = useLive(listarModelos);
  const modelo = id ? modelos?.find((m) => m.id === id) : undefined;
  const projeto = projetoId ? dados?.projetos.find((p) => p.id === projetoId) : undefined;
  const [c, setC] = useState<CamposModelo>(VAZIO);
  const [carregado, setCarregado] = useState(!id && !projetoId);
  const nomeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (carregado) return;
    if (modelo) {
      setC({
        nome: modelo.nome,
        tipo: modelo.tipo,
        agulha: modelo.agulha,
        capaCor: modelo.capaCor,
        fotoId: modelo.fotoId,
        receitaUrl: modelo.receitaUrl,
        anotacoes: modelo.anotacoes,
        precoCentavos: modelo.precoCentavos
      });
      setCarregado(true);
    } else if (projeto) {
      const q = Math.max(1, projeto.quantidade ?? 1);
      const vendido = projeto.venda && projeto.venda.valorCentavos > 0 ? Math.round(projeto.venda.valorCentavos / q) : null;
      setC({
        nome: projeto.nome,
        tipo: projeto.tipo,
        agulha: projeto.agulha,
        capaCor: projeto.capaCor,
        fotoId: projeto.fotoId ?? null,
        receitaUrl: projeto.receitaUrl ?? '',
        anotacoes: '',
        precoCentavos: vendido ?? projeto.precoCentavos ?? null
      });
      setCarregado(true);
    } else if (dados && modelos) {
      setCarregado(true);
    }
  }, [modelo, projeto, dados, modelos, carregado]);

  useEffect(() => {
    if (!id) setTimeout(() => nomeRef.current?.focus(), 80);
  }, [id]);

  if (!carregado) return <main class="tela" />;
  if (id && !modelo) return <main class="tela">{modelos && <p class="texto-apagado">Modelo não encontrado.</p>}</main>;

  const mudar = (parte: Partial<CamposModelo>) => setC((a) => ({ ...a, ...parte }));
  const agulhaOutra = c.agulha !== '' && !AGULHAS.includes(c.agulha);
  const linkInvalido = c.receitaUrl.trim() !== '' && !lerLink(c.receitaUrl);

  const salvar = async (e: Event) => {
    e.preventDefault();
    if (!c.nome.trim()) return nomeRef.current?.focus();
    const final = { ...c, receitaUrl: lerLink(c.receitaUrl) };
    if (id) {
      await editarModelo(id, final);
      toast('Modelo atualizado');
      voltar(href.modelo(id));
      return;
    }
    const novo = await criarModelo(final);
    if (projetoId) await ligarAoModelo(projetoId, novo);
    toast(projetoId ? 'Guardado no catálogo' : 'Modelo criado');
    ir(href.modelo(novo), true);
  };

  return (
    <main class="tela tela-sem-abas anim-tela">
      <header class="cabecalho-voltar">
        <button class="botao-voltar" aria-label="Voltar" onClick={() => voltar(id ? href.modelo(id) : projetoId ? href.projeto(projetoId) : href.catalogo)}>
          <Icone nome="voltar" />
        </button>
        <h1>{id ? 'Editar modelo' : projetoId ? 'Guardar no catálogo' : 'Novo modelo'}</h1>
      </header>

      <form onSubmit={salvar}>
        <label class="rotulo" for="mf-nome">
          Nome do modelo
        </label>
        <input id="mf-nome" ref={nomeRef} class="campo" value={c.nome} maxLength={60} placeholder="ex: Coelho de pelúcia" onInput={(e) => mudar({ nome: e.currentTarget.value })} />

        <p class="rotulo">Tipo</p>
        <div class="chips" role="radiogroup" aria-label="Tipo">
          {TIPOS.map((t) => (
            <button type="button" key={t} role="radio" aria-checked={c.tipo === t} class={'chip' + (c.tipo === t ? ' ativo' : '')} onClick={() => mudar({ tipo: t })}>
              {t}
            </button>
          ))}
        </div>

        <label class="rotulo" for="mf-preco">
          Preço de tabela <span class="opcional">por peça</span>
        </label>
        <CampoDinheiro id="mf-preco" centavos={c.precoCentavos ?? 0} aoMudar={(v) => mudar({ precoCentavos: v > 0 ? v : null })} rotulo="Preço de tabela" />

        <p class="rotulo">Agulha</p>
        <div class="chips" role="radiogroup" aria-label="Agulha">
          {AGULHAS.map((a) => (
            <button type="button" key={a} role="radio" aria-checked={c.agulha === a} class={'chip' + (c.agulha === a ? ' ativo' : '')} onClick={() => mudar({ agulha: c.agulha === a ? '' : a })}>
              {a}
            </button>
          ))}
        </div>
        <input
          class="campo"
          style={{ marginTop: 10 }}
          value={agulhaOutra ? c.agulha : ''}
          onInput={(e) => mudar({ agulha: e.currentTarget.value })}
          placeholder="outro tamanho (ex: 6 mm)"
          aria-label="Outro tamanho de agulha"
        />

        <label class="rotulo" for="mf-receita">
          Link da receita <span class="opcional">opcional</span>
        </label>
        <input id="mf-receita" class="campo" type="url" inputMode="url" value={c.receitaUrl} placeholder="https://drive.google.com/…" onInput={(e) => mudar({ receitaUrl: e.currentTarget.value })} />
        {linkInvalido && <p class="erro">Esse link não parece válido.</p>}

        <label class="rotulo" for="mf-notas">
          Anotações <span class="opcional">opcional</span>
        </label>
        <textarea id="mf-notas" class="campo anotacoes" rows={4} value={c.anotacoes} placeholder="Ajustes na receita, cores que mais vendem…" onInput={(e) => mudar({ anotacoes: e.currentTarget.value })} />

        <p class="rotulo">Capa</p>
        <SeletorCapa cor={c.capaCor} aoMudarCor={(cor) => mudar({ capaCor: cor })} fotoId={c.fotoId} aoMudarFoto={(f) => mudar({ fotoId: f })} />

        <button type="submit" class="botao primario largo" style={{ marginTop: 28 }} disabled={linkInvalido}>
          {id ? 'Salvar alterações' : projetoId ? 'Guardar no catálogo' : 'Criar modelo'}
        </button>
      </form>
    </main>
  );
}
