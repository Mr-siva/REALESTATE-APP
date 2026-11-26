import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Property } from '@srinivasa/shared';
import { api } from './api';

export function useShortlistToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Property) => (p.shortlisted ? api.shortlist.remove(p.id) : api.shortlist.add(p.id)),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['properties'] });
      void qc.invalidateQueries({ queryKey: ['property'] });
      void qc.invalidateQueries({ queryKey: ['shortlist'] });
    },
  });
}
