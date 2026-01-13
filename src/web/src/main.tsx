import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { VentilatorProvider } from './context/VentilatorContext';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <VentilatorProvider>
      <App />
    </VentilatorProvider>
  </React.StrictMode>
);
