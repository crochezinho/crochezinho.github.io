import { href, ir } from '../app/router.ts';
import { Icone } from './Icone.tsx';

/** O ⋮ das abas: abre a tela com tudo o que o app tem. */
export function BotaoMenu() {
  return (
    <button class="botao-voltar botao-menu" aria-label="Abrir o menu" onClick={() => ir(href.menu)}>
      <Icone nome="opcoes" />
    </button>
  );
}
