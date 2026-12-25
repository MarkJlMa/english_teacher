import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { createSessionClient } from './adapters/client.ts';
import { App } from './ui/App.tsx';

const client = createSessionClient();
const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container missing');
}

createRoot(container).render(<App client={client} />);
void client.bootstrap();
