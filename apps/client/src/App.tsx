import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { Layout } from './componentes/Layout';
import { PaginaAsistente } from './paginas/PaginaAsistente';
import { PaginaNuevaReserva } from './paginas/PaginaNuevaReserva';
import { PaginaPanel } from './paginas/PaginaPanel';

const clienteQuery = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export function App() {
  return (
    <QueryClientProvider client={clienteQuery}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/reservas/nueva" replace />} />
            <Route path="/reservas/nueva" element={<PaginaNuevaReserva />} />
            <Route path="/reservas" element={<PaginaPanel />} />
            <Route path="/asistente" element={<PaginaAsistente />} />
            <Route path="*" element={<Navigate to="/reservas/nueva" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
