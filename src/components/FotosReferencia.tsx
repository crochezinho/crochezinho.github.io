import { useEffect, useRef, useState } from 'preact/hooks';
import { prepararReferencia, salvarFoto, useFotoUrl } from '../app/foto.ts';
import { useVoltarFecha } from '../app/voltarFecha.ts';
import { adicionarFotosRef, definirFotosRef } from '../db/repo.ts';
import type { Projeto } from '../db/types.ts';
import { LIMITE_FOTOS_REF } from '../domain/modelos.ts';
import { Icone } from './Icone.tsx';
import { toast } from './toast.tsx';

function Miniatura({ id, indice, aoAbrir }: { id: string; indice: number; aoAbrir: () => void }) {
  const url = useFotoUrl(id);
  return (
    <button type="button" class="foto-ref" aria-label={`Abrir foto ${indice + 1}`} style={url ? { backgroundImage: `url("${url}")` } : undefined} onClick={aoAbrir}>
      {!url && <Icone nome="foto" tamanho={20} />}
    </button>
  );
}

export function FotosReferencia({ projeto }: { projeto: Projeto }) {
  const fotos = projeto.fotosRef ?? [];
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(0);
  const [aberta, setAberta] = useState<number | null>(null);
  const cabe = LIMITE_FOTOS_REF - fotos.length;

  const escolher = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const lista = Array.from(input.files ?? []);
    input.value = '';
    if (!lista.length) return;
    const usar = lista.slice(0, Math.max(0, cabe));
    setEnviando(usar.length);
    const ids: string[] = [];
    let falhas = 0;
    let motivo = '';
    for (const f of usar) {
      try {
        ids.push(await salvarFoto(await prepararReferencia(f)));
      } catch (err) {
        falhas++;
        motivo = (err as Error).message;
      }
      setEnviando((n) => Math.max(0, n - 1));
    }
    const sobraram = (await adicionarFotosRef(projeto.id, ids)) + (lista.length - usar.length);
    setEnviando(0);
    if (sobraram > 0) toast(`Cabem ${LIMITE_FOTOS_REF} fotos. ${sobraram === 1 ? '1 ficou de fora' : `${sobraram} ficaram de fora`}.`);
    else if (falhas > 0) toast(falhas === 1 ? motivo || 'Uma foto não abriu.' : `${falhas} fotos não entraram. ${motivo}`);
    else toast(ids.length === 1 ? 'Foto adicionada' : `${ids.length} fotos adicionadas`);
  };

  const tirar = async (indice: number) => {
    const antes = fotos;
    await definirFotosRef(
      projeto.id,
      fotos.filter((_, i) => i !== indice)
    );
    if (fotos.length <= 1) setAberta(null);
    else setAberta(Math.min(indice, fotos.length - 2));
    toast('Foto tirada', { rotulo: 'Desfazer', fazer: () => void definirFotosRef(projeto.id, antes) });
  };

  return (
    <>
      <div class="secao-cabecalho">
        <h2 class="secao-titulo">Fotos de referência</h2>
        {fotos.length > 0 && (
          <span class="contador-fotos">
            {fotos.length} de {LIMITE_FOTOS_REF}
          </span>
        )}
      </div>
      {fotos.length === 0 && !enviando ? (
        <button class="cartao-acao vazio-tracejado" onClick={() => arquivo.current?.click()}>
          <span class="cartao-acao-icone">
            <Icone nome="foto" />
          </span>
          <span class="linha-projeto-texto">
            <strong>Adicionar fotos</strong>
            <small>até {LIMITE_FOTOS_REF}</small>
          </span>
          <Icone nome="mais" tamanho={18} />
        </button>
      ) : (
        <div class="grade-fotos-ref">
          {fotos.map((id, i) => (
            <Miniatura key={id} id={id} indice={i} aoAbrir={() => setAberta(i)} />
          ))}
          {Array.from({ length: enviando }, (_, i) => (
            <span key={`e${i}`} class="foto-ref carregando" aria-label="Preparando foto" />
          ))}
          {cabe > 0 && !enviando && (
            <button type="button" class="foto-ref adicionar" aria-label="Adicionar fotos" onClick={() => arquivo.current?.click()}>
              <Icone nome="mais" tamanho={22} espessura={2} />
            </button>
          )}
        </div>
      )}
      <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={(e) => void escolher(e)} />
      {aberta !== null && fotos[aberta] && (
        <Galeria fotos={fotos} indice={aberta} titulo={projeto.nome} aoTrocar={setAberta} aoTirar={(i) => void tirar(i)} aoFechar={() => setAberta(null)} />
      )}
    </>
  );
}

function Galeria({
  fotos,
  indice,
  titulo,
  aoTrocar,
  aoTirar,
  aoFechar
}: {
  fotos: string[];
  indice: number;
  titulo: string;
  aoTrocar: (i: number) => void;
  aoTirar: (i: number) => void;
  aoFechar: () => void;
}) {
  const url = useFotoUrl(fotos[indice]);
  const toque = useRef<number | null>(null);
  useVoltarFecha(true, aoFechar);
  const ir = (passo: number) => {
    const novo = indice + passo;
    if (novo >= 0 && novo < fotos.length) aoTrocar(novo);
  };

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar();
      if (e.key === 'ArrowLeft') ir(-1);
      if (e.key === 'ArrowRight') ir(1);
    };
    window.addEventListener('keydown', aoTeclar);
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.documentElement.style.overflow = antes;
    };
  });

  return (
    <div
      class="ver-foto galeria"
      role="dialog"
      aria-modal="true"
      aria-label={`${titulo}, foto ${indice + 1} de ${fotos.length}`}
      onTouchStart={(e) => (toque.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const x0 = toque.current;
        const x1 = e.changedTouches[0]?.clientX;
        toque.current = null;
        if (x0 === null || x1 === undefined || Math.abs(x1 - x0) < 50) return;
        ir(x1 < x0 ? 1 : -1);
      }}
    >
      <button type="button" class="ver-foto-fechar" aria-label="Fechar" onClick={aoFechar}>
        <Icone nome="fechar" tamanho={22} />
      </button>
      {url ? <img src={url} alt={`${titulo}, foto ${indice + 1}`} /> : <p class="ver-foto-aviso">Carregando foto…</p>}
      <div class="galeria-barra">
        <button type="button" class="galeria-seta" aria-label="Foto anterior" disabled={indice === 0} onClick={() => ir(-1)}>
          <Icone nome="voltar" tamanho={22} />
        </button>
        <span>
          {indice + 1} de {fotos.length}
        </span>
        <button type="button" class="galeria-seta" aria-label="Próxima foto" disabled={indice === fotos.length - 1} onClick={() => ir(1)}>
          <Icone nome="seta" tamanho={22} />
        </button>
      </div>
      <button type="button" class="galeria-tirar" onClick={() => aoTirar(indice)}>
        <Icone nome="lixeira" tamanho={18} />
        Tirar esta foto
      </button>
    </div>
  );
}
