import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initCloud } from './cloud/cloud';
import { openShared } from './cloud/share';
import { saveHome } from './store/store';
import { seedLayouts } from './store/storage';
import './styles/app.css';

seedLayouts();
saveHome();
initCloud();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
openShared();
addEventListener('hashchange', () => { openShared(); });
