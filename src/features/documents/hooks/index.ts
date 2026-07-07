'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { documentsApi } from '../client/api'

const QUERY_KEY = ['documents']

export function useDocuments() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: documentsApi.list,
    // Ripolla mentre ci sono documenti in elaborazione, così lo stato si aggiorna.
    refetchInterval: (query) =>
      (query.state.data ?? []).some((d) => d.status === 'processing' || d.status === 'pending')
        ? 2500
        : false,
  })
  return { documents: data ?? [], isLoading, refetch }
}

export function useUploadDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => documentsApi.upload(file),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: QUERY_KEY })
      // L'ingest ora è asincrono: qui il documento è "pending", l'esito arriva
      // via polling (useDocuments) e viene mostrato dal pallino di stato.
      toast.success(`"${doc.filename}" caricato, elaborazione in corso…`)
    },
    onError: (error: Error) => toast.error(error.message),
  })
}

export function useDeleteDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => documentsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY })
      toast.success('Documento eliminato')
    },
    onError: (error: Error) => toast.error(error.message),
  })
}
