import type { Cancha } from '@fulbito/shared';
import { useQuery } from '@tanstack/react-query';

import { api } from '../api/cliente';

/** Catálogo de canchas activas, con estados de carga y error. */
export function useCanchas() {
  return useQuery<Cancha[]>({
    queryKey: ['canchas'],
    queryFn: api.canchas,
  });
}
