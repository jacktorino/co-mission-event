import {
    AlertCircle,
    Bot,
    Check,
    ChevronDown,
    Copy,
    Loader2,
    MessageCircle,
    Minus,
    Plus,
    RotateCcw,
    Send,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
    MessageScroller,
    MessageScrollerButton,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerProvider,
    MessageScrollerViewport,
} from '@/components/ui/message-scroller';
import conversation from '@/routes/nica/conversation';
import conversations from '@/routes/nica/conversations';
import messagesRoute from '@/routes/nica/conversations/messages';
import nica from '@/routes/nica';
import { cn } from '@/lib/utils';

type ChatMessage = {
    id: number | string;
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    source?: string | null;
    created_at?: string | null;
};

type ConversationPayload = {
    id: number;
    title: string | null;
    status: string;
    messages: ChatMessage[];
};

type StreamEvent = {
    type: 'chunk' | 'done' | 'error';
    content?: string;
    message?: ChatMessage;
};

function csrfToken(): string | null {
    const cookie = document.cookie
        .split('; ')
        .find((value) => value.startsWith('XSRF-TOKEN='));

    if (cookie) {
        return decodeURIComponent(cookie.slice('XSRF-TOKEN='.length));
    }

    return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? null;
}

function requestHeaders(accept = 'application/json'): HeadersInit {
    const csrf = csrfToken();

    return {
        Accept: accept,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}),
    };
}

function formatTime(value?: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function NicaAssistant() {
    const [isOpen, setIsOpen] = React.useState(false);
    const [isMinimized, setIsMinimized] = React.useState(false);
    const [messages, setMessages] = React.useState<ChatMessage[]>([]);
    const [conversationId, setConversationId] = React.useState<number | null>(null);
    const [input, setInput] = React.useState('');
    const [isLoading, setIsLoading] = React.useState(false);
    const [isLoadingConversation, setIsLoadingConversation] = React.useState(true);
    const [health, setHealth] = React.useState<'loading' | 'online' | 'offline'>('loading');
    const [error, setError] = React.useState<string | null>(null);
    const [copiedId, setCopiedId] = React.useState<number | string | null>(null);
    const [lastFailedPrompt, setLastFailedPrompt] = React.useState<string | null>(null);
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const abortRef = React.useRef<AbortController | null>(null);

    const loadConversation = React.useCallback(async () => {
        setIsLoadingConversation(true);

        try {
            const response = await fetch(conversation.current.url(), {
                headers: requestHeaders(),
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error('Unable to load the conversation.');
            }

            const data = (await response.json()) as { conversation: ConversationPayload | null };
            setConversationId(data.conversation?.id ?? null);
            setMessages(data.conversation?.messages ?? []);
        } catch {
            setError('Nica could not load the conversation. Please try again.');
        } finally {
            setIsLoadingConversation(false);
        }
    }, []);

    const loadHealth = React.useCallback(async () => {
        try {
            const response = await fetch(nica.status.url(), {
                headers: requestHeaders(),
                credentials: 'same-origin',
            });
            const data = (await response.json()) as { available?: boolean };
            setHealth(data.available ? 'online' : 'offline');
        } catch {
            setHealth('offline');
        }
    }, []);

    React.useEffect(() => {
        void Promise.all([loadConversation(), loadHealth()]);

        return () => abortRef.current?.abort();
    }, [loadConversation, loadHealth]);

    const createConversation = React.useCallback(async (): Promise<number> => {
        const response = await fetch(conversations.store.url(), {
            method: 'POST',
            headers: requestHeaders(),
            credentials: 'same-origin',
            body: JSON.stringify({ conversation_title: 'Nica conversation' }),
        });

        if (!response.ok) {
            throw new Error('Unable to start a conversation.');
        }

        const data = (await response.json()) as { conversation: ConversationPayload };
        setConversationId(data.conversation.id);
        setMessages([]);

        return data.conversation.id;
    }, []);

    const sendMessage = React.useCallback(async (messageText: string) => {
        const trimmedMessage = messageText.trim();

        if (!trimmedMessage || isLoading) {
            return;
        }

        setError(null);
        setLastFailedPrompt(null);
        setIsLoading(true);
        setInput('');

        const optimisticMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: trimmedMessage,
            created_at: new Date().toISOString(),
        };
        const assistantId = `assistant-${Date.now()}`;
        const assistantMessage: ChatMessage = {
            id: assistantId,
            role: 'assistant',
            content: '',
            created_at: new Date().toISOString(),
        };

        setMessages((current) => [...current, optimisticMessage, assistantMessage]);

        try {
            const activeConversationId = conversationId ?? (await createConversation());
            abortRef.current?.abort();
            abortRef.current = new AbortController();

            const response = await fetch(messagesRoute.store.url(activeConversationId), {
                method: 'POST',
                headers: requestHeaders('application/x-ndjson'),
                credentials: 'same-origin',
                body: JSON.stringify({ message: trimmedMessage }),
                signal: abortRef.current.signal,
            });

            if (!response.ok || !response.body) {
                throw new Error('Nica could not answer right now.');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            const applyEvent = (event: StreamEvent) => {
                if (event.type === 'chunk' && event.content) {
                    setMessages((current) => current.map((item) => (
                        item.id === assistantId
                            ? { ...item, content: item.content + event.content }
                            : item
                    )));
                }

                if (event.type === 'done' && event.message) {
                    setMessages((current) => current.map((item) => (
                        item.id === assistantId ? event.message as ChatMessage : item
                    )));
                }

                if (event.type === 'error') {
                    throw new Error(event.content ?? 'Nica could not answer right now.');
                }
            };

            while (true) {
                const { done, value } = await reader.read();
                buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';

                for (const line of lines) {
                    if (line.trim()) {
                        applyEvent(JSON.parse(line) as StreamEvent);
                    }
                }

                if (done) {
                    break;
                }
            }

            if (buffer.trim()) {
                applyEvent(JSON.parse(buffer) as StreamEvent);
            }
        } catch (sendError) {
            if ((sendError as Error).name === 'AbortError') {
                return;
            }

            const message = sendError instanceof Error ? sendError.message : 'Nica could not answer right now.';
            setMessages((current) => current.filter((item) => item.id !== assistantId));
            setError(message);
            setLastFailedPrompt(trimmedMessage);
        } finally {
            setIsLoading(false);
            abortRef.current = null;
        }
    }, [conversationId, createConversation, isLoading]);

    const clearConversation = async () => {
        if (!conversationId || !window.confirm('Clear this conversation?')) {
            return;
        }

        await fetch(conversations.destroy.url(conversationId), {
            method: 'DELETE',
            headers: requestHeaders(),
            credentials: 'same-origin',
        });
        setConversationId(null);
        setMessages([]);
        setError(null);
    };

    const copyMessage = async (message: ChatMessage) => {
        await navigator.clipboard.writeText(message.content);
        setCopiedId(message.id);
        window.setTimeout(() => setCopiedId(null), 1500);
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void sendMessage(input);
    };

    return (
        <>
            {isOpen && !isMinimized && (
                <section
                    aria-label="Nica chat"
                    className="fixed right-4 bottom-24 z-40 flex h-[min(70svh,40rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl sm:right-6 sm:w-96"
                >
                    <header className="flex items-center gap-3 bg-gradient-to-r from-primary to-primary/80 px-4 py-3 text-primary-foreground">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/20">
                            <Bot className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 font-semibold">
                                Nica
                                <span className="flex items-center gap-1 text-[11px] font-normal opacity-90">
                                    <span className={cn('size-1.5 rounded-full', health === 'online' ? 'bg-emerald-300' : 'bg-amber-300')} />
                                    {health === 'loading' ? 'Checking' : health === 'online' ? 'Online' : 'Unavailable'}
                                </span>
                            </div>
                            <p className="truncate text-xs opacity-80">Your Event Management Assistant</p>
                        </div>
                        <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={() => setIsMinimized(true)} aria-label="Minimize Nica">
                            <Minus />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" onClick={() => setIsOpen(false)} aria-label="Close Nica">
                            <X />
                        </Button>
                    </header>

                    <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor" scrollPreviousItemPeek={48}>
                        <MessageScroller className="bg-muted/20">
                            <MessageScrollerViewport aria-label="Nica messages" role="log">
                                <MessageScrollerContent aria-live="polite">
                                    {isLoadingConversation ? (
                                        <div className="flex items-center justify-center py-10 text-muted-foreground">
                                            <Loader2 className="mr-2 size-4 animate-spin" /> Loading conversation…
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
                                            <Sparkles className="mb-3 size-8 text-primary" />
                                            <p className="font-medium">How can I help?</p>
                                            <p className="mt-1 text-sm text-muted-foreground">Ask about planning your event or using the system.</p>
                                        </div>
                                    ) : messages.map((message) => (
                                        <MessageScrollerItem key={message.id} messageId={String(message.id)} scrollAnchor={message.role === 'user'} className={cn('group items-end gap-2', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                                            {message.role !== 'user' && (
                                                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot className="size-4" /></div>
                                            )}
                                            <div className={cn('max-w-[82%] rounded-2xl px-3 py-2 text-sm', message.role === 'user' ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border bg-background')}>
                                                {message.content ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : <Loader2 className="size-4 animate-spin text-primary" />}
                                                <div className={cn('mt-1 flex items-center gap-2 text-[10px]', message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                                                    <span>{formatTime(message.created_at)}</span>
                                                    {message.role !== 'user' && message.content && (
                                                        <button type="button" onClick={() => void copyMessage(message)} className="inline-flex items-center gap-1 opacity-0 transition group-hover:opacity-100 hover:text-foreground">
                                                            {copiedId === message.id ? <Check className="size-3" /> : <Copy className="size-3" />}
                                                            {copiedId === message.id ? 'Copied' : 'Copy'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </MessageScrollerItem>
                                    ))}
                                    {isLoading && messages.at(-1)?.role === 'user' && (
                                        <div className="flex items-center gap-2 px-2 text-xs text-muted-foreground"><Bot className="size-4 text-primary" /> Nica is typing…</div>
                                    )}
                                </MessageScrollerContent>
                            </MessageScrollerViewport>
                            <MessageScrollerButton direction="end">Jump to latest</MessageScrollerButton>
                        </MessageScroller>
                    </MessageScrollerProvider>

                    {error && (
                        <div className="flex items-center gap-2 border-t bg-destructive/10 px-3 py-2 text-xs text-destructive">
                            <AlertCircle className="size-4 shrink-0" />
                            <span className="min-w-0 flex-1">{error}</span>
                            {lastFailedPrompt && <button type="button" onClick={() => void sendMessage(lastFailedPrompt)} className="shrink-0 font-medium underline">Retry</button>}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="border-t bg-background p-3">
                        <div className="flex items-end gap-2">
                            <textarea
                                ref={textareaRef}
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && !event.shiftKey) {
                                        event.preventDefault();
                                        void sendMessage(input);
                                    }
                                }}
                                placeholder="Ask Nica anything…"
                                rows={1}
                                disabled={isLoading}
                                className="max-h-28 min-h-9 flex-1 resize-none rounded-md border bg-muted/30 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                aria-label="Message Nica"
                            />
                            <Button type="submit" size="icon" disabled={!input.trim() || isLoading} aria-label="Send message">
                                {isLoading ? <Loader2 className="animate-spin" /> : <Send />}
                            </Button>
                        </div>
                        <p className="mt-2 text-center text-[10px] text-muted-foreground">Powered by Nica – System Assistance</p>
                    </form>
                </section>
            )}

            {isOpen && isMinimized && (
                <button type="button" onClick={() => setIsMinimized(false)} className="fixed right-4 bottom-24 z-40 flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium shadow-lg sm:right-6">
                    <Bot className="size-4 text-primary" /> Nica <ChevronDown className="size-4" />
                </button>
            )}

            <div className="fixed right-4 bottom-5 z-40 flex items-center gap-2 sm:right-6">
                {isOpen && (
                    <div className="flex rounded-full border bg-background p-1 shadow-lg">
                        <Button variant="ghost" size="icon" onClick={() => void createConversation()} aria-label="Start new conversation"><Plus /></Button>
                        <Button variant="ghost" size="icon" onClick={() => void clearConversation()} disabled={!conversationId} aria-label="Clear conversation"><Trash2 /></Button>
                        <Button variant="ghost" size="icon" onClick={() => void loadConversation()} aria-label="Reload conversation"><RotateCcw /></Button>
                    </div>
                )}
                <button type="button" onClick={() => { setIsOpen((open) => !open); setIsMinimized(false); }} aria-label={isOpen ? 'Close Nica chat' : 'Open Nica chat'} className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl ring-4 ring-primary/15 transition hover:scale-105">
                    {isOpen ? <X className="size-6" /> : <MessageCircle className="size-6" />}
                </button>
            </div>
        </>
    );
}
