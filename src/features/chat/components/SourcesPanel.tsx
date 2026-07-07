'use client'

import { useRef, useState, type ReactNode } from 'react'
import { FileText, Plus, Trash2, Upload } from 'lucide-react'
import { cn } from '@beehivesud/beehive-utils'
import { Button } from '@/components/ui/button'
import { useDocuments, useUploadDocument, useDeleteDocument } from '@/features/documents/hooks'
import type { DocumentItem, DocumentStatus } from '@/features/documents/interfaces/document'

const ACCEPT = '.pdf,.txt,.md,.csv'

const DOT: Record<DocumentStatus, { className: string; label: string }> = {
  ready: { className: 'bg-emerald-500', label: 'Pronto' },
  processing: { className: 'bg-amber-500 animate-pulse', label: 'Elaborazione' },
  pending: { className: 'bg-amber-500 animate-pulse', label: 'In coda' },
  failed: { className: 'bg-destructive', label: 'Errore' },
}

function documentTitle(doc: DocumentItem, cited: boolean): string {
  if (doc.status === 'failed') return doc.error ?? 'Errore'
  if (cited) return `${DOT[doc.status].label} · citato nell'ultima risposta`
  return DOT[doc.status].label
}

function DocumentRow({
  doc,
  cited,
  selected,
  onToggleScope,
  onDelete,
  deleting,
}: {
  doc: DocumentItem
  cited: boolean
  selected: boolean
  onToggleScope: (id: string) => void
  onDelete: (id: string) => void
  deleting: boolean
}) {
  const dot = DOT[doc.status]
  // Selezionabili solo i documenti pronti: gli altri non hanno chunk indicizzati.
  const selectable = doc.status === 'ready'
  return (
    <li
      title={documentTitle(doc, cited)}
      className={cn(
        'group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors',
        cited ? 'bg-primary/10' : 'hover:bg-accent',
      )}
    >
      <input
        type="checkbox"
        className="h-3.5 w-3.5 shrink-0 accent-primary disabled:opacity-40"
        checked={selected}
        disabled={!selectable}
        aria-label={`Includi ${doc.filename} nel contesto`}
        onChange={() => onToggleScope(doc.id)}
      />
      <span className={cn('h-2 w-2 shrink-0 rounded-full', dot.className)} />
      <FileText
        className={cn('h-3.5 w-3.5 shrink-0', cited ? 'text-primary' : 'text-muted-foreground')}
      />
      <span className={cn('flex-1 truncate font-mono text-xs', cited && 'text-primary')}>
        {doc.filename}
      </span>
      <button
        aria-label={`Elimina ${doc.filename}`}
        className="opacity-0 transition-opacity group-hover:opacity-100"
        disabled={deleting}
        onClick={() => {
          if (confirm(`Eliminare "${doc.filename}"?`)) onDelete(doc.id)
        }}
      >
        <Trash2 className="h-3.5 w-3.5 text-destructive" />
      </button>
    </li>
  )
}

interface SourcesPanelProps {
  highlightedFilenames: Set<string>
  /** Documenti selezionati come scope della conversazione (vuoto = tutti). */
  scopedIds: Set<string>
  onToggleScope: (id: string) => void
}

/**
 * Rail destro dell'assistente: la base di conoscenza. Documenti sempre visibili,
 * caricamento via drag-and-drop o pulsante. Le fonti citate nell'ultima risposta
 * (highlightedFilenames) vengono evidenziate. Le checkbox definiscono lo scope
 * della conversazione: nessuna spuntata = ricerca su tutti i documenti.
 */
export function SourcesPanel({
  highlightedFilenames,
  scopedIds,
  onToggleScope,
}: SourcesPanelProps) {
  const { documents, isLoading } = useDocuments()
  const upload = useUploadDocument()
  const del = useDeleteDocument()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const scopeCount = scopedIds.size

  function uploadFiles(files: FileList | null) {
    if (!files) return
    Array.from(files).forEach((file) => upload.mutate(file))
  }

  let content: ReactNode
  if (isLoading) {
    content = <p className="px-2 py-6 text-center text-xs text-muted-foreground">Caricamento…</p>
  } else if (documents.length === 0) {
    content = (
      <label
        className="mx-2 flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-5 w-5" />
        Trascina un documento qui
        <span className="text-muted-foreground/70">o clicca per caricare</span>
      </label>
    )
  } else {
    content = (
      <ul className="space-y-0.5">
        {documents.map((doc) => (
          <DocumentRow
            key={doc.id}
            doc={doc}
            cited={highlightedFilenames.has(doc.filename)}
            selected={scopedIds.has(doc.id)}
            onToggleScope={onToggleScope}
            onDelete={del.mutate}
            deleting={del.isPending}
          />
        ))}
      </ul>
    )
  }

  // Indicatore di scope: comunica su cosa cercherà l'assistente.
  let scopeLabel = 'Contesto: tutti i documenti'
  if (scopeCount === 1) scopeLabel = 'Contesto: 1 documento selezionato'
  else if (scopeCount > 1) scopeLabel = `Contesto: ${scopeCount} documenti selezionati`

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        uploadFiles(e.dataTransfer.files)
      }}
      className={cn('flex h-full flex-col transition-colors', dragging && 'bg-primary/5')}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Fonti
          </span>
          <span className="text-xs tabular-nums text-muted-foreground/70">{documents.length}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Carica documento"
          disabled={upload.isPending}
          onClick={() => inputRef.current?.click()}
        >
          <Plus className="h-4 w-4" />
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            uploadFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {documents.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-4 pb-2">
          <span className="truncate text-[11px] text-muted-foreground">{scopeLabel}</span>
          {scopeCount > 0 && (
            <button
              className="shrink-0 text-[11px] text-primary hover:underline"
              onClick={() => scopedIds.forEach((id) => onToggleScope(id))}
            >
              azzera
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-2">{content}</div>
    </div>
  )
}
