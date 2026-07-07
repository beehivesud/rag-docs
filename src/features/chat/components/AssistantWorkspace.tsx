'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Bot, ChevronDown, FileText, Plus, PanelRightOpen, Send } from 'lucide-react'
import { cn } from '@beehivesud/beehive-utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useChat, useConversations } from '../hooks'
import type { ChatMessage } from '../interfaces/chat'
import { SourcesPanel } from './SourcesPanel'

export function AssistantWorkspace() {
  const {
    conversationId,
    messages,
    isStreaming,
    scopedIds,
    toggleScope,
    send,
    newConversation,
    loadConversation,
  } = useChat()
  const { conversations } = useConversations()
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages])

  // Elemento firma: le fonti citate nell'ultima risposta si evidenziano nel rail.
  const highlightedFilenames = useMemo(() => {
    const set = new Set<string>()
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.role === 'assistant' && m.sources?.length) {
        m.sources.forEach((s) => set.add(s.filename))
        break
      }
    }
    return set
  }, [messages])

  const currentTitle =
    conversations.find((c) => c.id === conversationId)?.title ?? 'Nuova conversazione'

  function submit() {
    if (!input.trim() || isStreaming) return
    send(input)
    setInput('')
  }

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col overflow-hidden rounded-xl border bg-card">
      {/* Topbar */}
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <Bot className="h-4 w-4 text-primary" />
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Assistente
        </span>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="ml-1 h-7 max-w-[16rem] gap-1">
              <span className="truncate">{currentTitle}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuItem onClick={newConversation}>
              <Plus className="h-4 w-4" /> Nuova conversazione
            </DropdownMenuItem>
            {conversations.length > 0 && <DropdownMenuSeparator />}
            {conversations.map((c) => (
              <DropdownMenuItem
                key={c.id}
                onClick={() => loadConversation(c.id)}
                className={cn(conversationId === c.id && 'bg-accent')}
              >
                <span className="truncate">{c.title || 'Senza titolo'}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="outline" size="sm" className="h-7 gap-1" onClick={newConversation}>
            <Plus className="h-3.5 w-3.5" /> Nuova
          </Button>
          {/* Fonti in Sheet solo su mobile */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 md:hidden" aria-label="Fonti">
                <PanelRightOpen className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 p-0">
              <SheetTitle className="sr-only">Fonti</SheetTitle>
              <SourcesPanel
                highlightedFilenames={highlightedFilenames}
                scopedIds={scopedIds}
                onToggleScope={toggleScope}
              />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Corpo: chat + rail */}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-sm text-muted-foreground">
                <Bot className="h-8 w-8 opacity-40" />
                Fai una domanda sui tuoi documenti.
                <span className="text-xs text-muted-foreground/70">
                  Le fonti usate compaiono sotto la risposta e si illuminano nel pannello.
                </span>
              </div>
            ) : (
              messages.map((m, i) => <MessageBubble key={m.id ?? i} message={m} />)
            )}
          </div>

          <div className="flex items-end gap-2 border-t p-3">
            <textarea
              className="max-h-40 min-h-[2.5rem] flex-1 resize-none rounded-md border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="Scrivi un messaggio…"
              rows={1}
              value={input}
              disabled={isStreaming}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  submit()
                }
              }}
            />
            <Button onClick={submit} disabled={!input.trim() || isStreaming} size="icon">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Rail fonti (desktop) */}
        <aside className="hidden w-72 shrink-0 border-l md:flex md:flex-col">
          <SourcesPanel
            highlightedFilenames={highlightedFilenames}
            scopedIds={scopedIds}
            onToggleScope={toggleScope}
          />
        </aside>
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  const sources = message.sources ? dedupeFilenames(message.sources) : []

  return (
    <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted',
        )}
      >
        {message.content || (
          <span className="inline-block animate-pulse text-muted-foreground">…</span>
        )}

        {!isUser && sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/50 pt-2">
            {sources.map((filename) => (
              <span
                key={filename}
                className="inline-flex items-center gap-1 rounded bg-background/70 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
              >
                <FileText className="h-3 w-3" />
                {filename}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function dedupeFilenames(sources: { filename: string }[]): string[] {
  return Array.from(new Set(sources.map((s) => s.filename)))
}
