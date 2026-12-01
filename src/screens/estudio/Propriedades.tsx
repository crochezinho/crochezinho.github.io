import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Icone } from '../../components/Icone.tsx';
import { CORES_BASE, FONTES, FORMATOS, NOME_FORMA, NOMES_PESO, nomeDoTamanho, pesoDisponivel } from '../../estudio/formatos.ts';
import type { Alinhamento, Elemento, ElementoForma, ElementoImagem, ElementoSvg, ElementoTexto, Forma } from '../../estudio/tipos.ts';
import { useEditor, type Alinhar } from './api.ts';

const hexValido = (s: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
const paraSeis = (s: string) => (s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : s).toLowerCase();

function CampoNumero({
  rotulo,
  valor,
  aoMudar,
  min,
  max,
  passo = 1,
  sufixo
}: {
  rotulo: string;
  valor: number;
  aoMudar: (v: number) => void;
  min?: number;
  max?: number;
  passo?: number;
  sufixo?: string;
}) {
  const [texto, setTexto] = useState(String(Math.round(valor * 100) / 100));
  const [focado, setFocado] = useState(false);
  useEffect(() => {
    if (!focado) setTexto(String(Math.round(valor * 100) / 100));
  }, [valor, focado]);
  return (
    <label class="prop-numero">
      <span>{rotulo}</span>
      <span class="prop-numero-campo">
        <input
          type="number"
          inputMode="decimal"
          value={texto}
          min={min}
          max={max}
          step={passo}
          onFocus={() => setFocado(true)}
          onBlur={() => setFocado(false)}
          onInput={(e) => {
            const t = e.currentTarget.value;
            setTexto(t);
            const n = parseFloat(t.replace(',', '.'));
            if (Number.isFinite(n)) aoMudar(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
          }}
        />
        {sufixo && <small>{sufixo}</small>}
      </span>
    </label>
  );
}

export function CampoCor({ rotulo, cor, aoMudar, nenhuma }: { rotulo: string; cor: string | null; aoMudar: (c: string | null) => void; nenhuma?: string }) {
  const api = useEditor();
  const [hex, setHex] = useState(cor ?? '');
  useEffect(() => setHex(cor ?? ''), [cor]);
  const amostras = [...new Set([...api.coresMarca, ...CORES_BASE])].slice(0, 16);
  return (
    <div class="prop-cor">
      <span class="prop-rotulo">{rotulo}</span>
      <div class="prop-cor-linha">
        <label class="prop-cor-atual" style={{ background: cor ?? 'transparent' }} title="Escolher cor">
          <input type="color" value={cor && hexValido(cor) ? paraSeis(cor) : '#ffffff'} onInput={(e) => aoMudar(e.currentTarget.value)} aria-label={rotulo} />
          {!cor && <Icone nome="fechar" tamanho={16} />}
        </label>
        <input
          class="prop-hex"
          value={hex}
          placeholder={nenhuma ?? '#000000'}
          aria-label={`${rotulo} em hexadecimal`}
          onInput={(e) => {
            const v = e.currentTarget.value.trim();
            setHex(v);
            const comCerquilha = v.startsWith('#') ? v : `#${v}`;
            if (hexValido(comCerquilha)) aoMudar(paraSeis(comCerquilha));
          }}
        />
        {nenhuma && cor && (
          <button class="botao pequeno" onClick={() => aoMudar(null)}>
            {nenhuma}
          </button>
        )}
      </div>
      <div class="prop-amostras">
        {amostras.map((c) => (
          <button key={c} class={'amostra' + (cor?.toLowerCase() === c.toLowerCase() ? ' ativa' : '')} style={{ background: c }} aria-label={`Cor ${c}`} title={c} onClick={() => aoMudar(c)} />
        ))}
      </div>
    </div>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ComponentChildren }) {
  return (
    <section class="prop-grupo">
      <h3 class="painel-titulo">{titulo}</h3>
      {children}
    </section>
  );
}

const ALINHAR: { como: Alinhar; rotulo: string; icone: string }[] = [
  { como: 'esquerda', rotulo: 'À esquerda', icone: 'M5 4v16M9 8h10M9 16h6' },
  { como: 'centro', rotulo: 'No centro', icone: 'M12 4v16M6 8h12M8 16h8' },
  { como: 'direita', rotulo: 'À direita', icone: 'M19 4v16M5 8h10M9 16h6' },
  { como: 'topo', rotulo: 'Em cima', icone: 'M4 5h16M8 9v10M16 9v6' },
  { como: 'meio', rotulo: 'No meio', icone: 'M4 12h16M8 6v12M16 8v8' },
  { como: 'base', rotulo: 'Embaixo', icone: 'M4 19h16M8 5v10M16 9v6' }
];

export function Propriedades() {
  const api = useEditor();
  const e = api.selecionado;
  if (!e) return <PropriedadesDaPagina />;
  const mudar = (parte: Partial<Elemento>, chave?: string) => api.atualizar(e.id, parte, chave);
  const travado = !!e.bloqueado;

  return (
    <div class="painel propriedades">
      {e.tipo === 'texto' && <PropsTexto t={e} />}
      {e.tipo === 'forma' && <PropsForma f={e} />}
      {e.tipo === 'imagem' && <PropsImagem i={e} />}
      {e.tipo === 'svg' && <PropsSvg s={e} />}

      <Grupo titulo="Posição e tamanho">
        <div class="prop-grade">
          <CampoNumero rotulo="X" valor={e.x} aoMudar={(x) => mudar({ x }, 'x')} />
          <CampoNumero rotulo="Y" valor={e.y} aoMudar={(y) => mudar({ y }, 'y')} />
          <CampoNumero rotulo="Largura" valor={e.w} min={4} aoMudar={(w) => mudar(e.tipo === 'imagem' || e.tipo === 'svg' ? { w, h: Math.round((e.h * w) / e.w) } : { w }, 'w')} />
          {e.tipo !== 'texto' && <CampoNumero rotulo="Altura" valor={e.h} min={2} aoMudar={(h) => mudar(e.tipo === 'imagem' || e.tipo === 'svg' ? { h, w: Math.round((e.w * h) / e.h) } : { h }, 'h')} />}
          <CampoNumero rotulo="Girar" valor={e.rot} min={-360} max={360} sufixo="°" aoMudar={(rot) => mudar({ rot: ((rot % 360) + 360) % 360 }, 'rot')} />
        </div>
        <label class="prop-faixa">
          <span>Transparência</span>
          <input type="range" min={0} max={100} value={Math.round((1 - e.opacidade) * 100)} onInput={(ev) => mudar({ opacidade: 1 - Number(ev.currentTarget.value) / 100 }, 'opacidade')} />
          <small>{Math.round((1 - e.opacidade) * 100)}%</small>
        </label>
      </Grupo>

      <Grupo titulo="Alinhar na página">
        <div class="prop-botoes seis">
          {ALINHAR.map((a) => (
            <button key={a.como} class="prop-icone" title={a.rotulo} aria-label={a.rotulo} disabled={travado} onClick={() => api.alinhar(e.id, a.como)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <path d={a.icone} />
              </svg>
            </button>
          ))}
        </div>
      </Grupo>

      <Grupo titulo="Camada">
        <div class="prop-botoes">
          <button class="botao pequeno" onClick={() => api.ordenar(e.id, 'frente')} title="Trazer para frente (])">
            <Icone nome="frente" tamanho={16} /> Frente
          </button>
          <button class="botao pequeno" onClick={() => api.ordenar(e.id, 'tras')} title="Levar para trás ([)">
            <Icone nome="tras" tamanho={16} /> Trás
          </button>
          <button class="botao pequeno" onClick={() => api.duplicar(e.id)} title="Duplicar (Ctrl+D)">
            <Icone nome="copiar" tamanho={16} /> Duplicar
          </button>
          <button class={'botao pequeno' + (travado ? ' ativo' : '')} onClick={() => mudar({ bloqueado: !travado })}>
            <Icone nome="cadeado" tamanho={16} /> {travado ? 'Destravar' : 'Travar'}
          </button>
        </div>
        <button class="botao perigo largo pequeno" disabled={travado} onClick={() => api.remover(e.id)}>
          <Icone nome="lixeira" tamanho={16} /> Apagar
        </button>
      </Grupo>
    </div>
  );
}

function PropsTexto({ t }: { t: ElementoTexto }) {
  const api = useEditor();
  const mudar = (parte: Partial<ElementoTexto>, chave?: string) => api.atualizar(t.id, parte, chave);
  const fonte = FONTES.find((f) => f.familia === t.fonte) ?? FONTES[0];
  return (
    <Grupo titulo="Texto">
      <textarea class="campo prop-texto" rows={3} value={t.texto} onInput={(e) => mudar({ texto: e.currentTarget.value }, 'texto')} aria-label="Texto" />
      <div class="prop-grade">
        <label class="prop-select">
          <span>Fonte</span>
          <select value={t.fonte} onChange={(e) => mudar({ fonte: e.currentTarget.value, peso: pesoDisponivel(e.currentTarget.value, t.peso) })}>
            {FONTES.map((f) => (
              <option key={f.familia} value={f.familia} style={{ fontFamily: f.familia }}>
                {f.familia}
              </option>
            ))}
          </select>
        </label>
        <label class="prop-select">
          <span>Peso</span>
          <select value={t.peso} onChange={(e) => mudar({ peso: Number(e.currentTarget.value) })}>
            {fonte.pesos.map((p) => (
              <option key={p} value={p}>
                {NOMES_PESO[p] ?? p}
              </option>
            ))}
          </select>
        </label>
        <CampoNumero rotulo="Tamanho" valor={t.tamanho} min={4} max={2000} aoMudar={(tamanho) => mudar({ tamanho }, 'tamanho')} />
        <div class="prop-alinhamento" role="radiogroup" aria-label="Alinhamento">
          {(['left', 'center', 'right'] as Alinhamento[]).map((a) => (
            <button key={a} role="radio" aria-checked={t.alinhamento === a} class={'prop-icone' + (t.alinhamento === a ? ' ativo' : '')} aria-label={a === 'left' ? 'Esquerda' : a === 'center' ? 'Centro' : 'Direita'} onClick={() => mudar({ alinhamento: a })}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d={a === 'left' ? 'M4 6h16M4 12h10M4 18h13' : a === 'center' ? 'M4 6h16M7 12h10M5.5 18h13' : 'M4 6h16M10 12h10M7 18h13'} />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <CampoCor rotulo="Cor" cor={t.cor} aoMudar={(cor) => cor && mudar({ cor }, 'cor')} />
      <label class="prop-faixa">
        <span>Entrelinha</span>
        <input type="range" min={0.7} max={2.5} step={0.05} value={t.entrelinha} onInput={(e) => mudar({ entrelinha: Number(e.currentTarget.value) }, 'entrelinha')} />
        <small>{t.entrelinha.toFixed(2)}</small>
      </label>
      <label class="prop-faixa">
        <span>Espaço entre letras</span>
        <input type="range" min={-10} max={60} step={0.5} value={t.espacamento} onInput={(e) => mudar({ espacamento: Number(e.currentTarget.value) }, 'espacamento')} />
        <small>{t.espacamento}</small>
      </label>
      <label class="prop-check">
        <input type="checkbox" checked={!!t.maiusculas} onChange={(e) => mudar({ maiusculas: e.currentTarget.checked })} />
        Tudo em maiúsculas
      </label>
    </Grupo>
  );
}

function PropsForma({ f }: { f: ElementoForma }) {
  const api = useEditor();
  const mudar = (parte: Partial<ElementoForma>, chave?: string) => api.atualizar(f.id, parte, chave);
  return (
    <Grupo titulo="Forma">
      <div class="prop-botoes">
        {(['retangulo', 'elipse', 'triangulo', 'linha'] as Forma[]).map((x) => (
          <button key={x} class={'botao pequeno' + (f.forma === x ? ' ativo' : '')} onClick={() => mudar({ forma: x })}>
            {NOME_FORMA[x]}
          </button>
        ))}
      </div>
      <CampoCor rotulo="Preenchimento" cor={f.preenchimento} nenhuma="Sem cor" aoMudar={(preenchimento) => mudar({ preenchimento }, 'preenchimento')} />
      <CampoCor rotulo="Borda" cor={f.borda} nenhuma="Sem borda" aoMudar={(borda) => mudar({ borda }, 'borda')} />
      <div class="prop-grade">
        {f.borda && <CampoNumero rotulo="Espessura" valor={f.espessuraBorda} min={0} max={400} aoMudar={(espessuraBorda) => mudar({ espessuraBorda }, 'espessura')} />}
        {f.forma === 'retangulo' && <CampoNumero rotulo="Cantos" valor={f.raio} min={0} max={2000} aoMudar={(raio) => mudar({ raio }, 'raio')} />}
      </div>
    </Grupo>
  );
}

function PropsImagem({ i }: { i: ElementoImagem }) {
  const api = useEditor();
  const mudar = (parte: Partial<ElementoImagem>, chave?: string) => api.atualizar(i.id, parte, chave);
  return (
    <Grupo titulo="Imagem">
      <div class="prop-botoes">
        <button class={'botao pequeno' + (i.ajuste === 'cobrir' ? ' ativo' : '')} onClick={() => mudar({ ajuste: 'cobrir' })}>
          Preencher
        </button>
        <button class={'botao pequeno' + (i.ajuste === 'conter' ? ' ativo' : '')} onClick={() => mudar({ ajuste: 'conter' })}>
          Inteira
        </button>
        <button class={'botao pequeno' + (i.espelhar ? ' ativo' : '')} onClick={() => mudar({ espelhar: !i.espelhar })}>
          Espelhar
        </button>
      </div>
      <div class="prop-grade">
        <CampoNumero rotulo="Cantos" valor={i.raio} min={0} max={2000} aoMudar={(raio) => mudar({ raio }, 'raio')} />
      </div>
    </Grupo>
  );
}

function PropsSvg({ s }: { s: ElementoSvg }) {
  const api = useEditor();
  const mudar = (parte: Partial<ElementoSvg>, chave?: string) => api.atualizar(s.id, parte, chave);
  return (
    <Grupo titulo="Marca">
      <CampoCor rotulo="Cor" cor={s.cor} nenhuma="Cores originais" aoMudar={(cor) => mudar({ cor }, 'cor')} />
      <div class="prop-botoes">
        <button class={'botao pequeno' + (s.espelhar ? ' ativo' : '')} onClick={() => mudar({ espelhar: !s.espelhar })}>
          Espelhar
        </button>
      </div>
    </Grupo>
  );
}

function PropriedadesDaPagina() {
  const api = useEditor();
  const p = api.pagina;
  const [w, setW] = useState(p.largura);
  const [h, setH] = useState(p.altura);
  useEffect(() => {
    setW(p.largura);
    setH(p.altura);
  }, [p.largura, p.altura]);
  const formatoAtual = FORMATOS.find((f) => f.largura === p.largura && f.altura === p.altura)?.id ?? 'outro';
  return (
    <div class="painel propriedades">
      <Grupo titulo="Página">
        <p class="painel-nota">{nomeDoTamanho(p)}</p>
        <label class="prop-select largo">
          <span>Tamanho</span>
          <select
            value={formatoAtual}
            onChange={(e) => {
              const f = FORMATOS.find((x) => x.id === e.currentTarget.value);
              if (f) api.definir({ ...p, largura: f.largura, altura: f.altura });
            }}
          >
            {FORMATOS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome} ({f.largura} × {f.altura})
              </option>
            ))}
            {formatoAtual === 'outro' && <option value="outro">Personalizado</option>}
          </select>
        </label>
        <div class="prop-grade">
          <CampoNumero rotulo="Largura" valor={w} min={50} max={8000} sufixo="px" aoMudar={setW} />
          <CampoNumero rotulo="Altura" valor={h} min={50} max={8000} sufixo="px" aoMudar={setH} />
        </div>
        {(w !== p.largura || h !== p.altura) && (
          <button class="botao pequeno largo" onClick={() => api.definir({ ...p, largura: Math.round(w), altura: Math.round(h) })}>
            Usar {Math.round(w)} × {Math.round(h)}
          </button>
        )}
        <CampoCor rotulo="Fundo" cor={p.fundo} aoMudar={(fundo) => fundo && api.definir({ ...p, fundo })} />
      </Grupo>
      <Grupo titulo="Atalhos">
        <ul class="atalhos">
          <li>
            <kbd>Ctrl</kbd> <kbd>Z</kbd> desfazer · <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Z</kbd> refazer
          </li>
          <li>
            <kbd>Ctrl</kbd> <kbd>D</kbd> duplicar · <kbd>Ctrl</kbd> <kbd>C</kbd>/<kbd>V</kbd> copiar e colar
          </li>
          <li>
            <kbd>Setas</kbd> mover (<kbd>Shift</kbd> = 10 px) · <kbd>Del</kbd> apagar
          </li>
          <li>
            <kbd>[</kbd> <kbd>]</kbd> camada · <kbd>Enter</kbd> editar texto · <kbd>Alt</kbd> mover sem grudar
          </li>
          <li>
            <kbd>Ctrl</kbd> + roda do mouse: zoom
          </li>
        </ul>
      </Grupo>
    </div>
  );
}
