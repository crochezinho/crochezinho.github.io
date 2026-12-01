import { BottomNav } from '../components/BottomNav.tsx';
import { ErroNaTela } from '../components/ErroNaTela.tsx';
import { Toast } from '../components/toast.tsx';
import { TelaCalcular } from '../screens/calculadora/TelaCalcular.tsx';
import { Configuracoes } from '../screens/config/Configuracoes.tsx';
import { Cronometro } from '../screens/cronometro/Cronometro.tsx';
import { Inicio } from '../screens/inicio/Inicio.tsx';
import { CombinarFios } from '../screens/novelos/CombinarFios.tsx';
import { NoveloDetalhe } from '../screens/novelos/NoveloDetalhe.tsx';
import { NoveloForm } from '../screens/novelos/NoveloForm.tsx';
import { Novelos } from '../screens/novelos/Novelos.tsx';
import { ProjetoDetalhe } from '../screens/projetos/ProjetoDetalhe.tsx';
import { ProjetoForm } from '../screens/projetos/ProjetoForm.tsx';
import { Projetos } from '../screens/projetos/Projetos.tsx';
import { DicasShopee } from '../screens/vender/DicasShopee.tsx';
import { Financeiro } from '../screens/financeiro/Financeiro.tsx';
import { ClienteDetalhe } from '../screens/clientes/ClienteDetalhe.tsx';
import { Orcamento } from '../screens/orcamento/Orcamento.tsx';
import { Catalogo } from '../screens/catalogo/Catalogo.tsx';
import { ModeloDetalhe } from '../screens/catalogo/ModeloDetalhe.tsx';
import { ModeloForm } from '../screens/catalogo/ModeloForm.tsx';
import { Menu } from '../screens/menu/Menu.tsx';
import { Estudio } from '../screens/estudio/Estudio.tsx';
import { Editor } from '../screens/estudio/Editor.tsx';
import { AindaCrochetando } from './AindaCrochetando.tsx';
import { SyncAutomatico } from './SyncAutomatico.tsx';
import { ABAS, useRota, type Aba } from './router.ts';

export function App() {
  const rota = useRota();
  const escuro = rota.nome === 'crono';

  return (
    <div class={'app' + (escuro ? ' app-escuro' : '')}>
      {rota.nome === 'inicio' && <Inicio />}
      {rota.nome === 'projetos' && <Projetos />}
      {rota.nome === 'projeto' && <ProjetoDetalhe key={rota.id} id={rota.id} />}
      {rota.nome === 'projetoForm' && <ProjetoForm key={rota.id ?? `novo-${rota.cliente ?? ''}-${rota.modeloId ?? ''}`} id={rota.id} cliente={rota.cliente} modeloId={rota.modeloId} />}
      {rota.nome === 'cliente' && <ClienteDetalhe key={rota.chave} chave={rota.chave} />}
      {rota.nome === 'orcamento' && <Orcamento key={`${rota.projetoId}-${rota.valor}`} projetoId={rota.projetoId} valor={rota.valor} />}
      {rota.nome === 'novelos' && <Novelos key={rota.escolher ? 'escolher' : 'lista'} escolher={rota.escolher} />}
      {rota.nome === 'novelo' && <NoveloDetalhe key={rota.id} id={rota.id} />}
      {rota.nome === 'combinar' && <CombinarFios ids={rota.ids} />}
      {rota.nome === 'noveloForm' && <NoveloForm key={rota.id ?? 'novo'} id={rota.id} />}
      {rota.nome === 'calcular' && <TelaCalcular projetoIdRota={rota.projetoId} />}
      {rota.nome === 'crono' && <Cronometro key={rota.projetoId ?? ''} projetoId={rota.projetoId} />}
      {rota.nome === 'dicasShopee' && <DicasShopee />}
      {rota.nome === 'financeiro' && <Financeiro mes={rota.mes} aba={rota.aba} novoGasto={rota.novoGasto} />}
      {rota.nome === 'catalogo' && <Catalogo />}
      {rota.nome === 'modelo' && <ModeloDetalhe key={rota.id} id={rota.id} />}
      {rota.nome === 'modeloForm' && <ModeloForm key={`${rota.id ?? 'novo'}-${rota.projetoId ?? ''}`} id={rota.id} projetoId={rota.projetoId} />}
      {rota.nome === 'menu' && <Menu />}
      {rota.nome === 'estudio' && <Estudio nova={rota.nova} />}
      {rota.nome === 'arte' && <Editor key={rota.id} id={rota.id} />}
      {rota.nome === 'config' && <Configuracoes secao={rota.secao} />}

      {(ABAS as readonly string[]).includes(rota.nome) && <BottomNav atual={rota.nome as Aba} />}
      <AindaCrochetando />
      <SyncAutomatico />
      <ErroNaTela />
      <Toast />
    </div>
  );
}
