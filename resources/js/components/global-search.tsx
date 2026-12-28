import { cn } from '@/lib/utils';
import { type GlobalSearchGroup, type GlobalSearchResultItem } from '@/types/productivity';
import { router } from '@inertiajs/react';
import {
    BookMarked,
    BrainCircuit,
    CalendarDays,
    CheckSquare,
    ClipboardList,
    FileText,
    Loader2,
    Search,
    Settings,
    SunMedium,
    Timer,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

interface PaletteItem {
    key: string;
    title: string;
    subtitle: string | null;
    url: string;
    color?: string | null;
    badge?: string | null;
    icon: LucideIcon;
    isSubjectDot?: boolean;
}

interface PaletteGroup {
    key: string;
    label: string;
    items: PaletteItem[];
}

const QUICK_JUMP_ITEMS: PaletteItem[] = [
    { key: 'jump-today', title: 'Today', subtitle: null, url: '/dashboard', icon: SunMedium },
    { key: 'jump-calendar', title: 'Calendar', subtitle: null, url: '/calendar', icon: CalendarDays },
    { key: 'jump-tasks', title: 'Tasks', subtitle: null, url: '/tasks', icon: CheckSquare },
    { key: 'jump-assignments', title: 'Assignments', subtitle: null, url: '/assignments', icon: ClipboardList },
    { key: 'jump-study-sessions', title: 'Study sessions', subtitle: null, url: '/study-sessions', icon: Timer },
    { key: 'jump-subjects', title: 'Subjects', subtitle: null, url: '/subjects', icon: BookMarked },
    { key: 'jump-notes', title: 'Notes', subtitle: null, url: '/notes', icon: FileText },
    { key: 'jump-exercises', title: 'Practice', subtitle: null, url: '/exercises', icon: BrainCircuit },
    { key: 'jump-money', title: 'Money', subtitle: null, url: '/finance', icon: Wallet },
    { key: 'jump-settings', title: 'Settings', subtitle: null, url: '/settings/profile', icon: Settings },
];

const RESULT_ICON_MAP: Record<GlobalSearchResultItem['type'], LucideIcon> = {
    task: CheckSquare,
    assignment: ClipboardList,
    note: FileText,
    subject: BookMarked,
    study_session: Timer,
    transaction: Wallet,
};

export function GlobalSearch() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [groups, setGroups] = useState<GlobalSearchGroup[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const triggerRef = useRef<HTMLButtonElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const listboxId = useId();

    const close = useCallback((restoreFocus = false) => {
        setOpen(false);
        setQuery('');
        setGroups([]);
        setLoading(false);
        setError(false);
        setActiveIndex(0);
        if (restoreFocus) {
            queueMicrotask(() => triggerRef.current?.focus());
        }
    }, []);

    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((prev) => {
                    if (prev) {
                        setQuery('');
                        setGroups([]);
                        setLoading(false);
                        setError(false);
                        setActiveIndex(0);
                        return false;
                    }
                    return true;
                });
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        inputRef.current?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    const trimmedQuery = query.trim();

    useEffect(() => {
        if (!open) return;

        if (!trimmedQuery) {
            setGroups([]);
            setLoading(false);
            setError(false);
            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setError(false);

        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch(route('search.index', { q: trimmedQuery }), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`Search failed (${response.status})`);
                }

                const data = (await response.json()) as { groups?: GlobalSearchGroup[] };
                if (!controller.signal.aborted) {
                    setGroups(Array.isArray(data.groups) ? data.groups : []);
                    setLoading(false);
                }
            } catch (err) {
                if ((err as DOMException)?.name === 'AbortError') return;
                setGroups([]);
                setError(true);
                setLoading(false);
            }
        }, 160);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [open, trimmedQuery]);

    const paletteGroups = useMemo<PaletteGroup[]>(() => {
        const needle = trimmedQuery.toLowerCase();
        const matchingJumps = needle
            ? QUICK_JUMP_ITEMS.filter((item) => item.title.toLowerCase().includes(needle))
            : QUICK_JUMP_ITEMS;

        const next: PaletteGroup[] = [];

        if (!needle) {
            next.push({ key: 'quick_jump', label: 'Quick jump', items: matchingJumps });
            return next;
        }

        for (const group of groups) {
            if (group.items.length === 0) continue;
            next.push({
                key: group.key,
                label: group.label,
                items: group.items.map((item) => ({
                    key: `${group.key}-${item.id}`,
                    title: item.title,
                    subtitle: item.subtitle,
                    url: item.url,
                    color: item.color,
                    badge: item.badge,
                    icon: RESULT_ICON_MAP[item.type],
                    isSubjectDot: item.type === 'subject' && Boolean(item.color),
                })),
            });
        }

        if (matchingJumps.length > 0) {
            next.push({ key: 'quick_jump', label: 'Quick jump', items: matchingJumps });
        }

        return next;
    }, [groups, trimmedQuery]);

    const flatItems = useMemo(() => paletteGroups.flatMap((group) => group.items), [paletteGroups]);

    useEffect(() => {
        setActiveIndex(0);
    }, [trimmedQuery, flatItems.length]);

    useEffect(() => {
        if (!open) return;
        itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }, [open, activeIndex]);

    const selectItem = useCallback(
        (item: PaletteItem) => {
            close(false);
            router.visit(item.url);
        },
        [close],
    );

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            close(true);
            return;
        }

        if (e.key === 'ArrowDown') {
            if (flatItems.length === 0) return;
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % flatItems.length);
            return;
        }

        if (e.key === 'ArrowUp') {
            if (flatItems.length === 0) return;
            e.preventDefault();
            setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
            return;
        }

        if (e.key === 'Enter') {
            const activeItem = flatItems[activeIndex];
            if (!activeItem) return;
            e.preventDefault();
            selectItem(activeItem);
        }
    };

    const safeActiveIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : -1;
    const activeOptionId = safeActiveIndex >= 0 ? `${listboxId}-opt-${safeActiveIndex}` : undefined;

    itemRefs.current = [];
    let runningIndex = 0;

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Search"
                className="surface-tile pressable inline-flex h-9 items-center gap-2 rounded-full border border-border/50 px-3 text-xs text-muted-foreground hover:text-foreground"
            >
                <Search className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Search…</span>
                <kbd className="hidden rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium sm:inline">⌘K</kbd>
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[2px]"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) close(true);
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Global search"
                        onKeyDown={handleKeyDown}
                        className="flex w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-[24px] border border-border/70 bg-popover text-popover-foreground shadow-2xl"
                    >
                        <div className="flex items-center gap-2.5 border-b border-border/60 px-4 py-3">
                            {loading ? (
                                <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
                            ) : (
                                <Search className="size-4 shrink-0 text-muted-foreground" />
                            )}

                            <input
                                ref={inputRef}
                                type="text"
                                autoFocus
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search tasks, notes, subjects, money…"
                                role="combobox"
                                aria-expanded="true"
                                aria-controls={listboxId}
                                aria-activedescendant={activeOptionId}
                                aria-autocomplete="list"
                                autoComplete="off"
                                spellCheck={false}
                                className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                            />

                            {query.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery('');
                                        inputRef.current?.focus();
                                    }}
                                    aria-label="Clear search"
                                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}

                            <kbd className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                                Esc
                            </kbd>
                        </div>

                        <div id={listboxId} role="listbox" className="max-h-[60dvh] min-w-0 overflow-y-auto overscroll-contain p-2">
                            {paletteGroups.map((group) => (
                                <div key={group.key} role="group" aria-label={group.label} className="mb-1.5 last:mb-0">
                                    <div className="eyebrow-mono px-3 pt-2 pb-1 text-muted-foreground/80">{group.label}</div>
                                    {group.items.map((item) => {
                                        const index = runningIndex++;
                                        const active = index === safeActiveIndex;
                                        const Icon = item.icon;

                                        return (
                                            <button
                                                key={item.key}
                                                ref={(el) => {
                                                    itemRefs.current[index] = el;
                                                }}
                                                id={`${listboxId}-opt-${index}`}
                                                type="button"
                                                role="option"
                                                aria-selected={active}
                                                onMouseEnter={() => setActiveIndex(index)}
                                                onClick={() => selectItem(item)}
                                                className={cn(
                                                    'flex w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm',
                                                    active
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-foreground',
                                                )}
                                            >
                                                {item.isSubjectDot && item.color ? (
                                                    <span
                                                        className="size-2.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: item.color }}
                                                        aria-hidden="true"
                                                    />
                                                ) : (
                                                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                                                )}

                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate font-medium">{item.title}</span>
                                                    {item.subtitle && (
                                                        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                                                            {!item.isSubjectDot && item.color && (
                                                                <span
                                                                    className="size-1.5 shrink-0 rounded-full"
                                                                    style={{ backgroundColor: item.color }}
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                            <span className="truncate">{item.subtitle}</span>
                                                        </span>
                                                    )}
                                                </span>

                                                {item.badge && (
                                                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                                                        {item.badge}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}

                            {trimmedQuery && !loading && error && (
                                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                                    Couldn&apos;t load search results. Try again.
                                </p>
                            )}

                            {trimmedQuery && !loading && !error && flatItems.length === 0 && (
                                <p className="px-3 py-8 text-center text-sm text-muted-foreground [overflow-wrap:anywhere]">
                                    No results for &ldquo;{trimmedQuery}&rdquo;
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
