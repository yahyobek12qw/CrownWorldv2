import '@fontsource/aref-ruqaa/400.css';
import '@fontsource/aref-ruqaa/700.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { Crash } from './ui/Crash';
import './ui/style.css';

createRoot(document.getElementById('root')!).render(<Crash><App /></Crash>);
