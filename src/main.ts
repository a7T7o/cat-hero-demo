import './styles/tokens.css';
import './styles/main.css';
import './styles/battle.css';
import './styles/mobile.css';
import './styles/overlays.css';
import './styles/responsive.css';
import './styles/arena.css';
import { mountGame } from './ui/app';
import { EFFECTIVE_CONFIG } from './data/tuning';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('缺少游戏入口');
mountGame(root, EFFECTIVE_CONFIG);
performance.mark('ui-ready');
Object.defineProperty(window, '__CAT_READY_MS__', { value: performance.now(), configurable: true });
