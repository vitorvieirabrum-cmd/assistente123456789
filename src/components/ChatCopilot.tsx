import { Paperclip, RotateCcw, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatBRL } from '../lib/accounting';
import type { ChatMessage } from '../types';

interface ChatCopilotProps {
  messages: ChatMessage[];
  isSending: boolean;
  errorMsg: string | null;
  onSendMessage: (
    text: string,
    image?: { base64: string; mimeType: string; previewUrl: string }
  ) => Promise<void>;
  onUndoBatch: (batchId: string) => Promise<void>;
  onDismissError: () => void;
}

const EXAMPLE_PROMPTS = [
  'Comprei 20 camisetas por R$ 35 cada para vender a R$ 89,90 e paguei R$ 60 de frete',
  'Vendi 6 camisetas no Pix e 2 mochilas por R$ 159 cada',
  'Paguei R$ 480 de aluguel e entrou R$ 900 de serviço de consultoria',
  'Qual produto tem a maior margem de lucro e como está meu estoque?',
];

export function ChatCopilot({
  messages,
  isSending,
  errorMsg,
  onSendMessage,
  onUndoBatch,
  onDismissError,
}: ChatCopilotProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [undoingBatch, setUndoingBatch] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((!input.trim() && !attachment) || isSending) return;

    const textToSend = input.trim();
    const imgToSend = attachment
      ? {
          base64: attachment.base64,
          mimeType: attachment.mimeType,
          previewUrl: attachment.previewUrl,
        }
      : undefined;

    setInput('');
    setAttachment(null);
    await onSendMessage(textToSend, imgToSend);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const commaIdx = result.indexOf(',');
        const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
        setAttachment({
          base64,
          mimeType: file.type || 'image/jpeg',
          previewUrl: result,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleUndo(batchId: string) {
    setUndoingBatch(batchId);
    try {
      await onUndoBatch(batchId);
    } finally {
      setUndoingBatch(null);
    }
  }

  return (
    <aside
      aria-label="Assistente financeiro e de estoque"
      className="bg-white border border-slate-200 rounded-lg flex flex-col lg:h-[calc(100vh-6.5rem)] lg:sticky lg:top-5 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Assistente Financeiro
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Descreva compras, vendas, gastos ou peça um balanço
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-[320px]">
        {messages.length === 0 ? (
          <div className="py-4 space-y-4">
            <div className="text-sm text-slate-600 leading-relaxed">
              Converse naturalmente sobre o movimento do seu negócio. Eu registro os valores no caixa, atualizo o estoque, calculo o custo médio e atualizo as margens automaticamente.
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500">
                Experimente enviar um exemplo:
              </p>
              <div className="flex flex-col gap-2">
                {EXAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      setInput(prompt);
                      textareaRef.current?.focus();
                    }}
                    className="text-left text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2.5 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Comprovante anexado"
                      referrerPolicy="no-referrer"
                      className="mb-2 max-h-40 rounded border border-slate-200 object-cover"
                    />
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.operations && msg.operations.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-500">
                          {msg.undone ? 'Lançamentos desfeitos' : 'Lançamentos aplicados'}
                        </span>
                        {msg.batchId && !msg.undone && (
                          <button
                            type="button"
                            disabled={undoingBatch === msg.batchId}
                            onClick={() => void handleUndo(msg.batchId!)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>
                              {undoingBatch === msg.batchId ? 'Desfazendo...' : 'Desfazer'}
                            </span>
                          </button>
                        )}
                      </div>

                      <div className={`space-y-1 ${msg.undone ? 'opacity-50 line-through' : ''}`}>
                        {msg.operations.map((op, idx) => (
                          <div
                            key={idx}
                            className="flex items-baseline justify-between gap-3 text-xs py-1"
                          >
                            <div className="min-w-0">
                              <span className="font-medium text-slate-800 block truncate">
                                {op.label}
                              </span>
                              <span className="text-slate-500 block truncate">
                                {op.detail}
                              </span>
                            </div>
                            {op.amount !== undefined && op.amount > 0 && (
                              <span
                                className={`font-mono tabular-nums font-medium shrink-0 ${
                                  op.impactSign === 'positive'
                                    ? 'text-emerald-700'
                                    : op.impactSign === 'negative'
                                    ? 'text-red-700'
                                    : 'text-slate-700'
                                }`}
                              >
                                {op.impactSign === 'positive'
                                  ? '+'
                                  : op.impactSign === 'negative'
                                  ? '-'
                                  : ''}
                                {formatBRL(op.amount)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <span className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
                  {new Date(msg.createdAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-start">
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm text-slate-500">
              Analisando lançamento e recalculando balanço...
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mx-4 mb-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg flex items-start justify-between gap-2 text-xs text-red-800"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Fechar aviso de erro"
            className="text-red-600 hover:text-red-900 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white">
        {attachment && (
          <div className="mb-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
            <span className="truncate">{attachment.name}</span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remover imagem anexada"
              className="text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending}
            title="Anexar foto de nota fiscal ou recibo"
            aria-label="Anexar imagem de nota ou recibo"
            className="h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Ex: Vendi 4 tênis por R$ 249 no Pix ou gastei R$ 180 de luz..."
            className="flex-1 resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 disabled:bg-slate-50"
          />

          <button
            type="submit"
            disabled={isSending || (!input.trim() && !attachment)}
            aria-label="Enviar mensagem"
            className="h-10 px-4 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </div>
      </form>
    </aside>
  );
}
