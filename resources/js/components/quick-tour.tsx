import { ensureGsapEases, GSAP_EASE, prefersReducedMotion, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Palette, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export const QUICK_TOUR_EVENT = 'pancake:open-quick-tour';

export function dispatchQuickTour(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(QUICK_TOUR_EVENT));
}

export type TourRouteKey =
    | 'dashboard'
    | 'calendar'
    | 'subjects'
    | 'assignments'
    | 'tasks'
    | 'study-sessions'
    | 'notes'
    | 'exercises'
    | 'finance';

interface TourStep {
    id: string;
    title: string;
    body: string;
    selectors: string[];
    action?: { label: string; href: string };
}

const TOUR_REGISTRY: Record<TourRouteKey, TourStep[]> = {
    dashboard: [
        {
            id: 'dash-nav',
            title: 'Everything in one calm place',
            body: 'Switch between Today, Calendar, Tasks, Study sessions, Notes, Practice, and Money anytime. Press ⌘K (or Ctrl+K) to jump straight to anything.',
            selectors: ['[data-tour="nav-desktop"]', '[data-tour="nav-mobile"]'],
        },
        {
            id: 'dash-today',
            title: "Start with today's focus",
            body: 'Capture a task for today right here, check off what is due, or tap Start focus when you are ready for a timed study block.',
            selectors: ['[data-tour="today-focus"]'],
        },
        {
            id: 'dash-progress',
            title: 'Steady progress, no pressure',
            body: 'Finished tasks, focus sessions, and practice drills add XP and keep your streak warm. Even one small win a day counts.',
            selectors: ['[data-tour="progress-band"]'],
        },
        {
            id: 'dash-appearance',
            title: 'Make Pancake feel like yours',
            body: 'Flip between light and dark mode anytime, or visit Appearance to switch food themes like Strawberry Jam, Maple Butter, or Matcha Latte.',
            selectors: ['[data-tour="theme-desktop-expanded"]', '[data-tour="theme-desktop-collapsed"]', '[data-tour="nav-mobile-menu"]'],
            action: { label: 'Open Appearance', href: '/settings/appearance' },
        },
    ],
    calendar: [
        {
            id: 'calendar-month',
            title: 'Your month at a glance',
            body: 'Colored dots show Tasks, Assignments, and Study sessions on each date. Tap any day to inspect it, or use the top pills to filter by type.',
            selectors: ['[data-tour="calendar-month"]'],
        },
        {
            id: 'calendar-quick-add',
            title: 'Plan straight onto any day',
            body: 'Type a title and press Enter to add a task for the selected date, or switch to Assignment or Study to set a time, subject, and duration.',
            selectors: ['[data-tour="calendar-quick-add"]'],
        },
        {
            id: 'calendar-agenda',
            title: 'Day focus or full week view',
            body: 'Flip between a calm single Day and a Mon–Sun Week list. Check off items for XP, move overdue work to today, or reschedule in one tap.',
            selectors: ['[data-tour="calendar-agenda"]'],
        },
    ],
    subjects: [
        {
            id: 'subjects-add',
            title: 'Organize by subject',
            body: 'Add a class or focus area with its own accent color. Tasks, notes, study blocks, and flashcards can all link back here.',
            selectors: ['[data-tour="subjects-add"]'],
        },
        {
            id: 'subjects-deck',
            title: 'Open any subject workspace',
            body: 'Tap a subject card to see its assignments, notes, study time, and recall progress grouped in one focused view.',
            selectors: ['[data-tour="subjects-deck"]'],
        },
    ],
    assignments: [
        {
            id: 'assignments-new',
            title: 'Capture upcoming deadlines',
            body: 'Add an assignment with a due date, priority, and subject so it surfaces automatically on Today and Calendar.',
            selectors: ['[data-tour="assignments-new"]'],
        },
        {
            id: 'assignments-list',
            title: 'Filter and check off work',
            body: 'Search by title or filter by status, priority, and subject. Completing an assignment awards XP and supports instant undo on delete.',
            selectors: ['[data-tour="assignments-list"]'],
        },
        {
            id: 'assignments-inspector',
            title: 'Break big work into steps',
            body: 'Select any assignment to add smaller checklist steps or schedule a dedicated study session directly from the inspector.',
            selectors: ['[data-tour="assignments-inspector"]'],
        },
    ],
    tasks: [
        {
            id: 'tasks-capture',
            title: 'Capture tasks or daily habits',
            body: 'Type an action and press Enter, or pick a cadence to turn it into a recurring habit with gentle consistency tracking.',
            selectors: ['[data-tour="tasks-capture"]'],
        },
        {
            id: 'tasks-views',
            title: 'Focus on one view at a time',
            body: 'Use Today for what is due now, Habits for repeating routines, and Inbox for undated ideas you want to triage later.',
            selectors: ['[data-tour="tasks-views"]'],
        },
    ],
    'study-sessions': [
        {
            id: 'study-stage',
            title: 'Start a calm focus block',
            body: 'Launch your next queued session or jump straight into a live timer. Finishing a session logs study time and XP.',
            selectors: ['[data-tour="study-stage"]'],
        },
        {
            id: 'study-plan',
            title: 'Plan blocks ahead',
            body: 'Schedule upcoming focus sessions tied to a subject or assignment so they show up on your Calendar and Today page.',
            selectors: ['[data-tour="study-plan"]'],
        },
        {
            id: 'study-ideas',
            title: 'Gentle study suggestions',
            body: 'Not sure what to work on next? Pick one of these adaptive ideas to start or queue a block in a single tap.',
            selectors: ['[data-tour="study-ideas"]'],
        },
    ],
    notes: [
        {
            id: 'notes-new',
            title: 'Keep clean study notes',
            body: 'Write rich notes linked to a subject and pin important takeaways to the top. Your notes can also generate Practice flashcards.',
            selectors: ['[data-tour="notes-new"]'],
        },
        {
            id: 'notes-filter',
            title: 'Find takeaways fast',
            body: 'Search across note titles and content, or tap Pinned and subject chips to narrow down your library.',
            selectors: ['[data-tour="notes-filter"]'],
        },
    ],
    exercises: [
        {
            id: 'exercises-smart',
            title: 'Turn notes into flashcards',
            body: 'Tap Smart practice to generate fresh review cards directly from your study notes, prioritizing subjects that need a refresher.',
            selectors: ['[data-tour="exercises-smart"]'],
        },
        {
            id: 'exercises-deck',
            title: 'Practice at your own pace',
            body: 'Flip between To practice and Reviewed decks, reveal answers when ready, and rate recall to earn XP.',
            selectors: ['[data-tour="exercises-deck"]'],
        },
        {
            id: 'exercises-snapshot',
            title: 'See what needs review',
            body: 'Your accuracy snapshot and subject decks highlight weak areas quietly so you know where five minutes helps most.',
            selectors: ['[data-tour="exercises-snapshot"]'],
        },
    ],
    finance: [
        {
            id: 'finance-hero',
            title: 'Balance and Safe to Spend',
            body: 'See your live total across wallets, monthly money in and out, and how much of your spending cap is safely left.',
            selectors: ['[data-tour="finance-hero"]'],
        },
        {
            id: 'finance-quick-log',
            title: 'Log in plain language',
            body: 'Type naturally like "coffee 120 gcash" or paste a bank SMS — Pancake parses the amount, wallet, and category for you.',
            selectors: ['[data-tour="finance-quick-log"]'],
        },
        {
            id: 'finance-recurring',
            title: 'Automate repeating entries',
            body: 'Set up recurring rent, allowance, or subscriptions once and let Pancake post them on schedule without manual entry.',
            selectors: ['[data-tour="finance-recurring"]'],
        },
    ],
};

export function resolveTourRoute(url: string): TourRouteKey | null {
    const path = url.split('?')[0].replace(/\/+$/, '') || '/';
    switch (path) {
        case '/dashboard':
            return 'dashboard';
        case '/calendar':
            return 'calendar';
        case '/subjects':
            return 'subjects';
        case '/assignments':
            return 'assignments';
        case '/tasks':
            return 'tasks';
        case '/study-sessions':
            return 'study-sessions';
        case '/notes':
            return 'notes';
        case '/exercises':
            return 'exercises';
        case '/finance':
            return 'finance';
        default:
            return null;
    }
}

interface TargetBox {
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
    isBottomPinned: boolean;
}

function findVisibleTarget(selectors: string[]): HTMLElement | null {
    for (const selector of selectors) {
        const candidates = document.querySelectorAll<HTMLElement>(selector);
        for (const el of candidates) {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return el;
            }
        }
    }
    return null;
}

function measureTarget(el: HTMLElement): TargetBox {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    const parsedRadius = Number.parseFloat(style.borderTopLeftRadius);
    const radius = Number.isFinite(parsedRadius) ? Math.min(28, Math.max(12, parsedRadius)) : 18;
    const pad = 6;
    const top = Math.max(4, rect.top - pad);
    const left = Math.max(4, rect.left - pad);
    const width = Math.min(window.innerWidth - left - 4, rect.width + pad * 2);
    const height = Math.min(window.innerHeight - top - 4, rect.height + pad * 2);

    return {
        top,
        left,
        width,
        height,
        radius,
        isBottomPinned: rect.top > window.innerHeight * 0.65,
    };
}

export function QuickTour() {
    const page = usePage();
    const routeKey = resolveTourRoute(page.url);

    const [open, setOpen] = useState(false);
    const [activeSteps, setActiveSteps] = useState<TourStep[]>([]);
    const [stepIndex, setStepIndex] = useState(0);
    const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
    const [popoverHeight, setPopoverHeight] = useState(210);
    const [viewport, setViewport] = useState(() => ({
        w: typeof window !== 'undefined' ? window.innerWidth : 1200,
        h: typeof window !== 'undefined' ? window.innerHeight : 800,
    }));

    const popoverRef = useRef<HTMLDivElement | null>(null);
    const stepBodyRef = useRef<HTMLDivElement | null>(null);
    const prevStepIndexRef = useRef<number | null>(null);
    const returnFocusRef = useRef<HTMLElement | null>(null);
    const titleId = useId();
    const descId = useId();

    const step = activeSteps[stepIndex] ?? null;
    const isLast = stepIndex >= activeSteps.length - 1;

    const close = useCallback(() => {
        setOpen(false);
        setTargetBox(null);
        setActiveSteps([]);
        const prev = returnFocusRef.current;
        returnFocusRef.current = null;
        if (prev && typeof prev.focus === 'function') {
            queueMicrotask(() => prev.focus());
        }
    }, []);

    const startTour = useCallback(() => {
        if (!routeKey) return;
        const candidates = TOUR_REGISTRY[routeKey];
        // Automatically skip any step whose target isn't mounted or visible on the current viewport
        const visibleSteps = candidates.filter((candidate) => findVisibleTarget(candidate.selectors) !== null);
        if (visibleSteps.length === 0) return;

        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setActiveSteps(visibleSteps);
        setStepIndex(0);
        setOpen(true);
    }, [routeKey]);

    // Close cleanly if the user navigates to another page
    useEffect(() => {
        setOpen(false);
        setTargetBox(null);
        setActiveSteps([]);
    }, [routeKey]);

    // Strictly on-demand trigger only (never auto-opens on mount/login)
    useEffect(() => {
        const handleOpen = () => startTour();
        window.addEventListener(QUICK_TOUR_EVENT, handleOpen);
        return () => window.removeEventListener(QUICK_TOUR_EVENT, handleOpen);
    }, [startTour]);

    // Measure popover height before repaint
    useIsomorphicLayoutEffect(() => {
        if (!open || !popoverRef.current) return;
        const { height } = popoverRef.current.getBoundingClientRect();
        if (height > 0) setPopoverHeight(height);
    }, [open, stepIndex, activeSteps]);

    // Sync inner callout copy softly when stepping through tour steps (skip initial open)
    useIsomorphicLayoutEffect(() => {
        if (!open) {
            prevStepIndexRef.current = null;
            return;
        }

        const prev = prevStepIndexRef.current;
        prevStepIndexRef.current = stepIndex;
        if (prev === null || prev === stepIndex) return;

        const body = stepBodyRef.current;
        if (!body) return;

        ensureGsapEases();

        const mm = gsap.matchMedia();
        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };

                if (reduce) {
                    gsap.fromTo(
                        body,
                        { opacity: 0.5 },
                        { opacity: 1, duration: 0.12, ease: 'power2.out', overwrite: 'auto', clearProps: 'opacity' },
                    );
                    return;
                }

                gsap.fromTo(
                    body,
                    { opacity: 0.45, y: 6 },
                    { opacity: 1, y: 0, duration: 0.2, ease: GSAP_EASE.out, overwrite: 'auto', clearProps: 'transform,opacity' },
                );
            },
            body,
        );

        return () => mm.revert();
    }, [open, stepIndex]);

    // Locate, scroll into view, and track the active target rect
    useIsomorphicLayoutEffect(() => {
        if (!open || !step) return;

        let rafId = 0;
        let settleTimer: number | null = null;
        const el = findVisibleTarget(step.selectors);

        if (el) {
            const rect = el.getBoundingClientRect();
            const outOfView = rect.top < 24 || rect.bottom > window.innerHeight - 24;
            if (outOfView) {
                el.scrollIntoView({
                    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                    block: 'center',
                });
            }
        }

        const update = () => {
            setViewport({ w: window.innerWidth, h: window.innerHeight });
            const current = findVisibleTarget(step.selectors);
            setTargetBox(current ? measureTarget(current) : null);
        };

        update();
        if (!prefersReducedMotion()) {
            settleTimer = window.setTimeout(update, 260);
        }

        const onViewportChange = () => {
            window.cancelAnimationFrame(rafId);
            rafId = window.requestAnimationFrame(update);
        };

        window.addEventListener('resize', onViewportChange);
        window.addEventListener('scroll', onViewportChange, true);

        const observer = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(onViewportChange) : null;
        if (observer && el) observer.observe(el);

        return () => {
            window.cancelAnimationFrame(rafId);
            if (settleTimer !== null) window.clearTimeout(settleTimer);
            window.removeEventListener('resize', onViewportChange);
            window.removeEventListener('scroll', onViewportChange, true);
            observer?.disconnect();
        };
    }, [open, step]);

    // Focus popover + Escape / Arrow keyboard controls
    useEffect(() => {
        if (!open) return;
        popoverRef.current?.focus();

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                close();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                if (stepIndex < activeSteps.length - 1) setStepIndex((i) => i + 1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                if (stepIndex > 0) setStepIndex((i) => i - 1);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, stepIndex, activeSteps.length, close]);

    if (!open || !step || typeof document === 'undefined') return null;

    const isMobile = viewport.w < 768;
    const reduced = prefersReducedMotion();
    const cardWidth = Math.min(340, viewport.w - 32);
    const margin = 16;
    const gap = 14;

    let popoverStyle: React.CSSProperties;

    if (isMobile || !targetBox) {
        const pinTop = isMobile && Boolean(targetBox?.isBottomPinned);
        popoverStyle = pinTop
            ? { top: 'calc(env(safe-area-inset-top, 0px) + 1rem)', left: margin, right: margin }
            : isMobile
              ? { bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.75rem)', left: margin, right: margin }
              : { top: '50%', left: '50%', width: cardWidth, transform: 'translate(-50%, -50%)' };
    } else {
        const canFitRight = targetBox.left + targetBox.width + gap + cardWidth <= viewport.w - margin;
        const canFitLeft = targetBox.left - gap - cardWidth >= margin;
        const canFitBelow = targetBox.top + targetBox.height + gap + popoverHeight <= viewport.h - margin;
        const canFitAbove = targetBox.top - gap - popoverHeight >= margin;

        let top: number;
        let left: number;

        if (targetBox.width < viewport.w * 0.42 && canFitRight) {
            left = targetBox.left + targetBox.width + gap;
            top = Math.min(Math.max(margin, targetBox.top), viewport.h - popoverHeight - margin);
        } else if (targetBox.width < viewport.w * 0.42 && canFitLeft) {
            left = targetBox.left - cardWidth - gap;
            top = Math.min(Math.max(margin, targetBox.top), viewport.h - popoverHeight - margin);
        } else if (canFitBelow) {
            top = targetBox.top + targetBox.height + gap;
            left = Math.min(Math.max(margin, targetBox.left), viewport.w - cardWidth - margin);
        } else if (canFitAbove) {
            top = targetBox.top - popoverHeight - gap;
            left = Math.min(Math.max(margin, targetBox.left), viewport.w - cardWidth - margin);
        } else {
            top = Math.max(margin, viewport.h - popoverHeight - margin);
            left = Math.min(Math.max(margin, targetBox.left + targetBox.width - cardWidth), viewport.w - cardWidth - margin);
        }

        popoverStyle = { top, left, width: cardWidth };
    }

    return createPortal(
        <div className="fixed inset-0 z-50">
            <div aria-hidden="true" onClick={close} className={cn('fixed inset-0', !targetBox && 'bg-black/45')} />

            {targetBox && (
                <div
                    aria-hidden="true"
                    className={cn(
                        'pointer-events-none fixed',
                        !reduced && 'transition-[top,left,width,height] duration-200 ease-[var(--ease-out)]',
                    )}
                    style={{
                        top: targetBox.top,
                        left: targetBox.left,
                        width: targetBox.width,
                        height: targetBox.height,
                        borderRadius: targetBox.radius,
                        boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.50), 0 0 0 2px var(--md-primary)',
                    }}
                />
            )}

            <div
                ref={popoverRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descId}
                style={popoverStyle}
                className={cn(
                    'bg-popover text-popover-foreground fixed z-10 rounded-[22px] border border-border/75 p-4 shadow-2xl outline-none',
                    !reduced && 'animate-in fade-in-0 duration-150',
                )}
            >
                <div className="flex items-center justify-between gap-2">
                    <span
                        className="tabular-num rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                            backgroundColor: 'var(--md-secondary-container)',
                            color: 'var(--md-on-secondary-container)',
                        }}
                    >
                        {stepIndex + 1} of {activeSteps.length}
                    </span>

                    <button
                        type="button"
                        onClick={close}
                        aria-label="Close quick tour"
                        className="pressable text-muted-foreground hover:bg-muted hover:text-foreground flex size-7 items-center justify-center rounded-full"
                    >
                        <X className="size-3.5" />
                    </button>
                </div>

                <div ref={stepBodyRef}>
                    <h2 id={titleId} className="mt-2.5 text-[15px] leading-snug font-semibold tracking-[-0.015em]">
                        {step.title}
                    </h2>
                    <p id={descId} className="text-muted-foreground mt-1 text-xs leading-relaxed sm:text-[13px]">
                        {step.body}
                    </p>

                    {step.action && (
                        <Link
                            href={step.action.href}
                            onClick={close}
                            className="text-primary mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                        >
                            <Palette className="size-3.5" />
                            {step.action.label}
                        </Link>
                    )}
                </div>

                <div className="sr-only" aria-live="polite">
                    Step {stepIndex + 1} of {activeSteps.length}: {step.title}. {step.body}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/45 pt-3">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                        {activeSteps.map((s, idx) => (
                            <span
                                key={s.id}
                                className={cn(
                                    'h-1.5 rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none',
                                    idx === stepIndex ? 'bg-primary w-4' : 'surface-track w-1.5',
                                )}
                            />
                        ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                        {stepIndex === 0 ? (
                            <Button type="button" variant="ghost" size="sm" onClick={close} className="h-8 rounded-full px-2.5 text-xs">
                                Skip
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                                className="h-8 rounded-full px-2.5 text-xs"
                            >
                                <ArrowLeft className="size-3.5" />
                                Back
                            </Button>
                        )}

                        {isLast ? (
                            <Button type="button" size="sm" onClick={close} className="h-8 rounded-full px-3.5 text-xs">
                                Done
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1))}
                                className="h-8 rounded-full px-3.5 text-xs"
                            >
                                Next
                                <ArrowRight className="size-3.5" />
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
