import { dispatchQuickTour } from '@/components/quick-tour';
import { CollapsibleReveal, ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { SegmentedXpBar, SwipeableRow } from '@/components/motion';
import { DeadlineCountdown } from '@/components/productivity/deadline-countdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import {
    type Assignment,
    type BreadcrumbItem,
    type GamificationProgress,
    type SharedData,
    type StudySession,
    type Task,
    type TaskRecurrence,
    type XpLogItem,
} from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUp,
    ArrowUpRight,
    BrainCircuit,
    Check,
    CheckCircle2,
    ClipboardList,
    Compass,
    FileText,
    Flame,
    Play,
    Plus,
    Repeat,
    Timer,
    Wallet,
    X,
    Zap,
} from 'lucide-react';
import { type FormEventHandler, useEffect, useMemo, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Today', href: '/dashboard' }];

const RECURRENCE_LABELS: Record<Exclude<TaskRecurrence, 'none'>, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
};

function todayLocalYmd(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function greetingForHour(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
}

function formattedTodayLabel(): string {
    return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
}

function formatDateTime(iso: string | null, emptyLabel = 'No deadline'): string {
    if (!iso) return emptyLabel;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? emptyLabel : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDueDate(ymd: string | null): string {
    if (!ymd) return '';
    if (ymd === todayLocalYmd()) return 'Today';
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime()) ? ymd : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

const fmt = (n: number): string => n.toLocaleString();

function formatDuration(minutes: number): string {
    if (minutes < 60) return `${fmt(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${fmt(hours)}h` : `${fmt(hours)}h ${remainder}m`;
}

function activityPresentation(log: XpLogItem): {
    label: string;
    title: string;
    Icon: typeof Zap;
    tintBg: string;
    tintColor: string;
} {
    const raw = log.description.trim();

    switch (log.source_type) {
        case 'task':
            return {
                label: 'Task',
                title: raw.replace(/^Completed task:\s*/i, '') || raw,
                Icon: CheckCircle2,
                tintBg: 'color-mix(in srgb, var(--c-ok) 15%, transparent)',
                tintColor: 'var(--c-ok)',
            };
        case 'assignment':
            return {
                label: 'Assignment',
                title: raw.replace(/^Completed assignment:\s*/i, '') || raw,
                Icon: ClipboardList,
                tintBg: 'color-mix(in srgb, var(--md-primary) 16%, transparent)',
                tintColor: 'var(--md-primary)',
            };
        case 'study_session':
            return {
                label: 'Focus',
                title: raw.replace(/^Completed study session:\s*/i, '') || raw,
                Icon: Timer,
                tintBg: 'color-mix(in srgb, var(--c-warn) 16%, transparent)',
                tintColor: 'var(--c-warn)',
            };
        case 'exercise':
            return {
                label: 'Practice',
                title: raw.replace(/^Practiced\s+/i, (m) => m.charAt(0).toUpperCase() + m.slice(1)),
                Icon: BrainCircuit,
                tintBg: 'color-mix(in srgb, var(--md-tertiary) 18%, transparent)',
                tintColor: 'var(--md-tertiary)',
            };
        default:
            return {
                label: 'Activity',
                title: raw,
                Icon: Zap,
                tintBg: 'color-mix(in srgb, var(--md-primary) 15%, transparent)',
                tintColor: 'var(--md-primary)',
            };
    }
}

interface PracticeSnapshot {
    pending_count: number;
    weak_subject: {
        id: number;
        name: string;
        color: string;
        average_score: number | null;
    } | null;
}

interface FinanceSnapshot {
    accounts_count: number;
    total_balance_cents: number;
    budgeted_cents: number;
    budget_spent_cents: number;
    budget_remaining_cents: number;
}

interface FirstStepsStatus {
    completed_task: boolean;
    completed_focus: boolean;
    notes_and_practice: boolean;
    logged_money: boolean;
}

interface DashboardProps {
    gamification: GamificationProgress;
    earnedXpToday: number;
    firstSteps: FirstStepsStatus;
    subjectsCount: number;
    notesCount: number;
    summaryDays: number;
    weeklyStudyMinutes: number;
    weeklyXp: number;
    upcomingAssignments: Assignment[];
    activeTasks: Task[];
    upcomingStudySessions: StudySession[];
    practiceSnapshot: PracticeSnapshot;
    financeSnapshot: FinanceSnapshot;
    recentXpLogs: XpLogItem[];
}

export default function Dashboard({
    gamification,
    earnedXpToday,
    firstSteps,
    subjectsCount,
    notesCount,
    summaryDays,
    weeklyStudyMinutes,
    weeklyXp,
    upcomingAssignments,
    activeTasks,
    upcomingStudySessions,
    practiceSnapshot,
    financeSnapshot,
    recentXpLogs,
}: DashboardProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const todayYmd = todayLocalYmd();
    const currencyCode = auth.user.currency_code ?? hub.finance.default_currency;
    const warningPct = hub.finance.budget_warning_pct;
    const firstName = auth.user.name.trim().split(/\s+/)[0] || auth.user.name;
    const nextSession = upcomingStudySessions[0] ?? null;
    const nextSessionDotColor = nextSession?.subject
        ? harmonizeSubjectColor(nextSession.subject.color, theme.seed, isDark, theme.harmonize).color
        : null;

    const firstStepsDismissKey = `pancake_first_steps_dismissed_v1:${auth.user.id}`;
    const firstStepsSeenKey = `pancake_first_steps_seen_v1:${auth.user.id}`;

    const checklistItems = useMemo(
        () => [
            {
                id: 'completed_task',
                done: firstSteps.completed_task,
                title: 'Complete a task or assignment',
                hint: 'Earn your first XP and warm up your streak',
                href: route('tasks.index'),
                Icon: CheckCircle2,
            },
            {
                id: 'completed_focus',
                done: firstSteps.completed_focus,
                title: 'Finish a focus session',
                hint: 'Try the study timer and log weekly focus',
                href: route('study-sessions.index'),
                Icon: Timer,
            },
            {
                id: 'notes_and_practice',
                done: firstSteps.notes_and_practice,
                title: 'Write a note & generate practice cards',
                hint: notesCount > 0 ? 'Turn your note into flashcard drills' : 'Connect class notes straight to flashcards',
                href: notesCount > 0 ? route('exercises.index') : route('notes.index'),
                Icon: FileText,
            },
            {
                id: 'logged_money',
                done: firstSteps.logged_money,
                title: 'Log a money entry with Quick Log',
                hint: 'Try typing naturally like "coffee 120 gcash"',
                href: route('finance.index'),
                Icon: Wallet,
            },
        ],
        [firstSteps, notesCount],
    );

    const completedStepsCount = checklistItems.filter((item) => item.done).length;
    const allStepsDone = completedStepsCount === checklistItems.length;

    const [firstStepsDismissed, setFirstStepsDismissed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            if (localStorage.getItem(firstStepsDismissKey) === '1') return true;
            // Veteran users who already completed all 4 steps before seeing this card stay uncluttered
            if (allStepsDone && localStorage.getItem(firstStepsSeenKey) !== '1') return true;
            return false;
        } catch {
            return false;
        }
    });

    const dismissFirstSteps = () => {
        setFirstStepsDismissed(true);
        try {
            localStorage.setItem(firstStepsDismissKey, '1');
            localStorage.removeItem(firstStepsSeenKey);
        } catch {
            // Ignore storage errors in private browsing
        }
    };

    useEffect(() => {
        if (typeof window === 'undefined' || firstStepsDismissed) return;
        try {
            if (!allStepsDone) {
                localStorage.setItem(firstStepsSeenKey, '1');
            }
        } catch {
            // Ignore storage errors
        }
    }, [allStepsDone, firstStepsDismissed, firstStepsSeenKey]);

    // Auto-hide smoothly after a brief celebratory pause once all 4 steps are completed
    useEffect(() => {
        if (!allStepsDone || firstStepsDismissed) return;
        const timer = window.setTimeout(() => {
            setFirstStepsDismissed(true);
            try {
                localStorage.setItem(firstStepsDismissKey, '1');
                localStorage.removeItem(firstStepsSeenKey);
            } catch {
                // Ignore storage errors
            }
        }, 6500);
        return () => window.clearTimeout(timer);
    }, [allStepsDone, firstStepsDismissed, firstStepsDismissKey, firstStepsSeenKey]);

    const celebrationBannerRef = useRef<HTMLDivElement | null>(null);

    useIsomorphicLayoutEffect(() => {
        if (!allStepsDone || firstStepsDismissed) return;
        const banner = celebrationBannerRef.current;
        if (!banner) return;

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
                        banner,
                        { opacity: 0 },
                        { opacity: 1, duration: 0.15, ease: 'power2.out', overwrite: 'auto', clearProps: 'opacity' },
                    );
                    return;
                }

                const tl = gsap.timeline();
                tl.fromTo(
                    '[data-celebrate-badge]',
                    { opacity: 0, scale: 0.88 },
                    { opacity: 1, scale: 1, duration: 0.26, ease: 'back.out(1.4)', overwrite: 'auto', clearProps: 'transform,opacity' },
                    0,
                ).fromTo(
                    '[data-celebrate-copy]',
                    { opacity: 0, y: 8 },
                    { opacity: 1, y: 0, duration: 0.22, stagger: 0.05, ease: GSAP_EASE.out, overwrite: 'auto', clearProps: 'transform,opacity' },
                    0.04,
                );
            },
            banner,
        );

        return () => mm.revert();
    }, [allStepsDone, firstStepsDismissed]);

    const quickTaskForm = useForm({ title: '' });

    const formatMoney = (cents: number): string =>
        new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: currencyCode,
        }).format(cents / 100);

    const handleQuickTask: FormEventHandler = (e) => {
        e.preventDefault();
        if (!quickTaskForm.data.title.trim()) return;
        quickTaskForm.transform((data) => ({
            title: data.title.trim(),
            due_date: todayYmd,
            priority: 'medium',
            recurrence: 'none',
            status: 'todo',
        }));
        quickTaskForm.post(route('tasks.store'), {
            preserveScroll: true,
            onSuccess: () => quickTaskForm.reset('title'),
        });
    };

    const completeAssignment = (assignmentId: number) => {
        router.patch(route('assignments.status', assignmentId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeTask = (taskId: number) => {
        router.patch(route('tasks.status', taskId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeStudySession = (sessionId: number) => {
        router.patch(route('study-sessions.status', sessionId), { status: 'completed' }, { preserveScroll: true });
    };

    const totalRemaining = activeTasks.length + upcomingAssignments.length;
    const budgetPct =
        financeSnapshot.budgeted_cents > 0
            ? Math.min(100, Math.round((financeSnapshot.budget_spent_cents / financeSnapshot.budgeted_cents) * 100))
            : 0;
    const availableCashCents = Math.max(0, financeSnapshot.total_balance_cents);
    const hasWallets = financeSnapshot.accounts_count > 0;
    const isOverBudget = financeSnapshot.budget_remaining_cents < 0;
    const cappedByBalance = hasWallets && !isOverBudget && availableCashCents < financeSnapshot.budget_remaining_cents;
    const safeToSpendCents = hasWallets
        ? Math.min(financeSnapshot.budget_remaining_cents, availableCashCents)
        : financeSnapshot.budget_remaining_cents;
    const safeBarPct = isOverBudget
        ? 100
        : financeSnapshot.budgeted_cents > 0
          ? Math.max(0, Math.min(100, Math.round((safeToSpendCents / financeSnapshot.budgeted_cents) * 100)))
          : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Today" />
            <div className="@container flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* 1. Compact Header: Greeting on left, Focus button inline on right */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                        <p className="text-muted-foreground text-xs font-medium">{formattedTodayLabel()}</p>
                        <h1 className="truncate pb-0.5 text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[32px]">
                            {greetingForHour()},{' '}
                            <span className="text-primary" title={auth.user.name}>
                                {firstName}
                            </span>
                        </h1>
                        <p className="text-muted-foreground truncate text-xs sm:text-sm">
                            {totalRemaining > 0
                                ? `${fmt(totalRemaining)} ${totalRemaining === 1 ? 'item' : 'items'} left today`
                                : 'Your schedule is clear today'}
                            {practiceSnapshot.pending_count > 0
                                ? ` · ${fmt(practiceSnapshot.pending_count)} ${practiceSnapshot.pending_count === 1 ? 'card' : 'cards'} ready`
                                : ''}
                        </p>
                    </div>

                    <Button asChild size="sm" className="h-9 shrink-0 px-3.5 text-xs sm:h-10 sm:px-4 sm:text-sm">
                        <Link href={route('study-sessions.index')}>
                            <Play className="size-3.5 fill-current" />
                            <span className="sm:hidden">Focus</span>
                            <span className="hidden sm:inline">Start focus</span>
                        </Link>
                    </Button>
                </header>

                <CollapsibleReveal open={!firstStepsDismissed} openDuration={0.22} closeDuration={0.2}>
                    <Card className="border-border/60">
                        <CardContent className="space-y-3.5 p-4 sm:p-5">
                            {allStepsDone ? (
                                <div ref={celebrationBannerRef} className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span
                                            data-celebrate-badge
                                            className="flex size-9 shrink-0 items-center justify-center rounded-full"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--c-ok) 16%, transparent)',
                                                color: 'var(--c-ok)',
                                            }}
                                            aria-hidden="true"
                                        >
                                            <CheckCircle2 className="size-4.5" />
                                        </span>
                                        <div data-celebrate-copy className="min-w-0">
                                            <p className="text-sm font-semibold">All 4 first steps done</p>
                                            <p className="text-muted-foreground text-xs">
                                                You have the hang of Pancake — you can reopen the quick tour anytime from the ? button.
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        data-celebrate-copy
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        onClick={dismissFirstSteps}
                                        className="h-8 shrink-0 rounded-full px-3 text-xs"
                                    >
                                        Got it
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h2 className="text-[15px] font-semibold tracking-[-0.015em]">First steps</h2>
                                                <span
                                                    className="tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                                    style={{
                                                        backgroundColor: 'var(--md-secondary-container)',
                                                        color: 'var(--md-on-secondary-container)',
                                                    }}
                                                >
                                                    {completedStepsCount} of {checklistItems.length}
                                                </span>
                                            </div>
                                            <p className="text-muted-foreground mt-0.5 text-xs">
                                                Try the four core flows at your own pace — this card hides itself once you finish.
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={dispatchQuickTour}
                                                className="pressable text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors duration-150"
                                            >
                                                <Compass className="size-3.5" />
                                                <span>Quick tour</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={dismissFirstSteps}
                                                aria-label="Dismiss first steps checklist"
                                                className="pressable text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors duration-150"
                                            >
                                                <span>Dismiss</span>
                                                <X className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                                        {checklistItems.map((item, idx) => (
                                            <span
                                                key={item.id}
                                                className={cn(
                                                    'h-1.5 rounded-full transition-colors duration-200',
                                                    idx < completedStepsCount ? 'bg-primary' : 'surface-track',
                                                )}
                                            />
                                        ))}
                                    </div>

                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {checklistItems.map((item) => {
                                            const Icon = item.Icon;
                                            return (
                                                <Link
                                                    key={item.id}
                                                    href={item.href}
                                                    aria-label={`${item.title}${item.done ? ' (completed)' : ''}`}
                                                    className={cn(
                                                        'surface-tile pressable group flex items-center gap-3 rounded-2xl px-3.5 py-3 transition-colors duration-150 hover:bg-muted/85',
                                                        item.done && 'opacity-65',
                                                    )}
                                                >
                                                    <span
                                                        className="flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200"
                                                        style={
                                                            item.done
                                                                ? {
                                                                      backgroundColor: 'color-mix(in srgb, var(--c-ok) 18%, transparent)',
                                                                      color: 'var(--c-ok)',
                                                                  }
                                                                : {
                                                                      backgroundColor: 'color-mix(in srgb, var(--md-primary) 14%, transparent)',
                                                                      color: 'var(--md-primary)',
                                                                  }
                                                        }
                                                        aria-hidden="true"
                                                    >
                                                        {item.done ? <Check className="size-4 stroke-[2.5]" /> : <Icon className="size-4" />}
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p
                                                            className={cn(
                                                                'truncate text-[13.5px] leading-snug font-semibold tracking-[-0.01em]',
                                                                item.done && 'text-muted-foreground line-through',
                                                            )}
                                                            title={item.title}
                                                        >
                                                            {item.title}
                                                        </p>
                                                        <p className="text-muted-foreground truncate text-xs" title={item.hint}>
                                                            {item.hint}
                                                        </p>
                                                    </div>
                                                    {!item.done && (
                                                        <ArrowRight className="text-muted-foreground/70 group-hover:text-foreground size-3.5 shrink-0 transition-colors duration-150" />
                                                    )}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>
                </CollapsibleReveal>

                {/* 2. Unified Progress Band */}
                <section data-tour="progress-band" aria-label="Your progress" className="hero-material overflow-hidden rounded-[24px]">
                        <div className="p-5 sm:px-6 sm:py-5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <p className="eyebrow-mono opacity-75">Level {fmt(gamification.level)} · Your progress</p>
                                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                        <span className="tabular-num text-3xl leading-none font-bold sm:text-[40px]">
                                            {fmt(gamification.total_xp)} XP
                                        </span>
                                        <span className="text-xs font-medium opacity-75">
                                            {fmt(gamification.xp_needed_for_next)} XP to Level {fmt(gamification.level + 1)}
                                        </span>
                                    </div>
                                </div>

                                <span
                                    className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
                                    style={{
                                        backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 11%, transparent)',
                                    }}
                                >
                                    <Flame className="size-3.5" style={{ color: earnedXpToday > 0 ? 'var(--c-warn)' : 'currentColor' }} />
                                    <span className="tabular-num">
                                        {fmt(gamification.current_streak)} {gamification.current_streak === 1 ? 'day' : 'days'}
                                    </span>
                                    <span className="opacity-70">
                                        {earnedXpToday > 0 ? `· +${fmt(earnedXpToday)} today` : '· 1 win keeps it alive'}
                                    </span>
                                </span>
                            </div>

                            <SegmentedXpBar progressPct={gamification.progress_pct} segments={20} className="mt-4" />
                        </div>

                        <div
                            className="grid grid-cols-2 border-t sm:grid-cols-4"
                            style={{
                                borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)',
                                backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 5%, transparent)',
                            }}
                        >
                            <Link
                                href={route('study-sessions.index')}
                                className="min-w-0 px-4 py-3 transition-opacity duration-150 ease-[var(--ease-out)] hover:opacity-80 sm:px-6"
                            >
                                <span className="eyebrow-mono block opacity-70">Focus ({summaryDays}d)</span>
                                <span className="tabular-num mt-0.5 block text-base font-bold sm:text-lg">{formatDuration(weeklyStudyMinutes)}</span>
                            </Link>
                            <div
                                className="min-w-0 border-l px-4 py-3 sm:px-6"
                                style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)' }}
                            >
                                <span className="eyebrow-mono block opacity-70">XP ({summaryDays}d)</span>
                                <span className="tabular-num mt-0.5 block text-base font-bold sm:text-lg">+{fmt(weeklyXp)}</span>
                            </div>
                            <div
                                className="min-w-0 border-t px-4 py-3 sm:border-t-0 sm:border-l sm:px-6"
                                style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)' }}
                            >
                                <span className="eyebrow-mono block opacity-70">Best streak</span>
                                <span className="tabular-num mt-0.5 block text-base font-bold sm:text-lg">
                                    {fmt(gamification.longest_streak)} {gamification.longest_streak === 1 ? 'day' : 'days'}
                                </span>
                            </div>
                            <Link
                                href={route('subjects.index')}
                                className="min-w-0 border-t border-l px-4 py-3 transition-opacity duration-150 ease-[var(--ease-out)] hover:opacity-80 sm:border-t-0 sm:px-6"
                                style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)' }}
                            >
                                <span className="eyebrow-mono block opacity-70">Library</span>
                                <span className="tabular-num mt-0.5 block text-sm leading-snug font-bold sm:text-lg">
                                    <span className="whitespace-nowrap">
                                        {fmt(subjectsCount)} {subjectsCount === 1 ? 'subj' : 'subjs'}
                                    </span>{' '}
                                    ·{' '}
                                    <span className="whitespace-nowrap">
                                        {fmt(notesCount)} {notesCount === 1 ? 'note' : 'notes'}
                                    </span>
                                </span>
                            </Link>
                        </div>
                    </section>

                {/* 3. Today's Agenda — 1 unified card on mobile (hairline-divided), 2 matched cards (7+5) on desktop */}
                <div className="bg-card text-card-foreground divide-y divide-border/50 rounded-[24px] border border-border/50 @[780px]:grid @[780px]:grid-cols-12 @[780px]:items-stretch @[780px]:gap-4 @[780px]:divide-y-0 @[780px]:border-0 @[780px]:bg-transparent">
                        {/* Today's Tasks */}
                        <section
                            data-tour="today-focus"
                            aria-labelledby="heading-tasks"
                            className="flex min-w-0 flex-col gap-3.5 p-5 @[780px]:col-span-7 @[780px]:rounded-[24px] @[780px]:border @[780px]:border-border/50 @[780px]:bg-card"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="eyebrow-mono text-muted-foreground">Planner</p>
                                    <div className="mt-0.5 flex items-center gap-2">
                                        <h2 id="heading-tasks" className="text-[15px] font-semibold tracking-[-0.015em]">
                                            Today&apos;s tasks
                                        </h2>
                                        <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none">
                                            {fmt(activeTasks.length)}
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href={route('tasks.index')}
                                    className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 pt-0.5 text-xs font-medium transition-colors duration-150"
                                >
                                    {activeTasks.length > 5 ? `All ${fmt(activeTasks.length)}` : 'View all'}
                                    <ArrowRight className="size-3" />
                                </Link>
                            </div>

                            <form
                                onSubmit={handleQuickTask}
                                className="surface-tile flex items-center gap-2 rounded-full border border-transparent py-1 pr-1 pl-3.5 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25"
                            >
                                <Plus className="text-primary size-4 shrink-0" />
                                <Input
                                    value={quickTaskForm.data.title}
                                    onChange={(e) => quickTaskForm.setData('title', e.target.value)}
                                    placeholder="Add a task for today…"
                                    enterKeyHint="done"
                                    className="h-9 flex-1 border-0 bg-transparent px-0 text-base shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0 sm:h-8 sm:text-sm"
                                    maxLength={160}
                                    aria-label="Quick add a task for today"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={quickTaskForm.processing || quickTaskForm.data.title.trim() === ''}
                                    className="size-8 shrink-0 rounded-full"
                                    aria-label="Add task"
                                >
                                    <ArrowUp className="size-4 stroke-[2.25]" />
                                </Button>
                            </form>
                            <InputError message={quickTaskForm.errors.title} />

                            {activeTasks.length === 0 ? (
                                <div className="surface-tile flex flex-1 items-center justify-center gap-2 rounded-2xl py-6 text-sm">
                                    <CheckCircle2 className="size-4" style={{ color: 'var(--c-ok)' }} />
                                    <span className="text-muted-foreground">All clear for today</span>
                                </div>
                            ) : (
                                <ul className="space-y-2">
                                    {activeTasks.slice(0, 5).map((task) => {
                                        const overdue = Boolean(task.due_date && task.due_date < todayYmd);
                                        const tones = task.subject
                                            ? harmonizeSubjectColor(task.subject.color, theme.seed, isDark, theme.harmonize)
                                            : null;
                                        const dueLabel = formatDueDate(task.due_date);
                                        const showDatePill = Boolean(dueLabel && dueLabel !== 'Today');

                                        return (
                                            <li key={task.id}>
                                                <SwipeableRow onComplete={() => completeTask(task.id)} completeLabel={`+${hub.xp.task} XP`}>
                                                    <div className="surface-tile flex items-start gap-3 rounded-2xl px-3.5 py-3 transition-colors duration-150 sm:items-center">
                                                        <Checkbox
                                                            checked={false}
                                                            onCheckedChange={(checked) => checked === true && completeTask(task.id)}
                                                            aria-label={`Complete "${task.title}"`}
                                                            className="mt-0.5 size-5 shrink-0 sm:mt-0"
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <p
                                                                className="truncate text-[14px] leading-snug font-medium tracking-[-0.01em]"
                                                                title={task.title}
                                                            >
                                                                {task.title}
                                                            </p>
                                                            {(task.subject || task.recurrence !== 'none') && (
                                                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                                                    {task.subject && tones && (
                                                                        <span
                                                                            className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold"
                                                                            style={{
                                                                                backgroundColor: `color-mix(in srgb, ${tones.container} 65%, transparent)`,
                                                                                color: tones.onContainer,
                                                                            }}
                                                                        >
                                                                            <span
                                                                                className="size-1.5 shrink-0 rounded-full"
                                                                                style={{ backgroundColor: tones.color }}
                                                                            />
                                                                            <span className="truncate" title={task.subject.name}>
                                                                                {task.subject.name}
                                                                            </span>
                                                                        </span>
                                                                    )}
                                                                    {task.recurrence !== 'none' && (
                                                                        <span className="surface-track text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium">
                                                                            <Repeat className="size-2.5" />
                                                                            {RECURRENCE_LABELS[task.recurrence]}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="shrink-0">
                                                            {overdue ? (
                                                                <span className="bg-destructive/15 text-destructive rounded-full px-2 py-0.5 text-[11px] font-semibold">
                                                                    {dueLabel}
                                                                </span>
                                                            ) : showDatePill ? (
                                                                <span className="text-muted-foreground text-xs font-medium">{dueLabel}</span>
                                                            ) : (
                                                                <span className="text-muted-foreground/75 tabular-num text-[11px] font-semibold">
                                                                    +{hub.xp.task} XP
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </SwipeableRow>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>

                        {/* Upcoming Deadlines */}
                        <section
                            aria-labelledby="heading-deadlines"
                            className="flex min-w-0 flex-col gap-3.5 p-5 @[780px]:col-span-5 @[780px]:rounded-[24px] @[780px]:border @[780px]:border-border/50 @[780px]:bg-card"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="eyebrow-mono text-muted-foreground">Deadlines</p>
                                    <div className="mt-0.5 flex items-center gap-2">
                                        <h2 id="heading-deadlines" className="text-[15px] font-semibold tracking-[-0.015em]">
                                            Upcoming deadlines
                                        </h2>
                                        <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none">
                                            {fmt(upcomingAssignments.length)}
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href={route('assignments.index')}
                                    className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 pt-0.5 text-xs font-medium transition-colors duration-150"
                                >
                                    {upcomingAssignments.length > 4 ? `All ${fmt(upcomingAssignments.length)}` : 'View all'}
                                    <ArrowRight className="size-3" />
                                </Link>
                            </div>

                            {upcomingAssignments.length === 0 ? (
                                <div className="surface-tile flex flex-1 flex-col items-center justify-center rounded-2xl py-6 text-center">
                                    <p className="text-muted-foreground text-sm">No upcoming assignments</p>
                                    <Button variant="link" size="sm" asChild className="mt-1 h-auto p-0 text-xs">
                                        <Link href={route('assignments.index')}>Add an assignment</Link>
                                    </Button>
                                </div>
                            ) : (
                                <ul className="space-y-2">
                                    {upcomingAssignments.slice(0, 4).map((assignment) => {
                                        const tones = assignment.subject
                                            ? harmonizeSubjectColor(assignment.subject.color, theme.seed, isDark, theme.harmonize)
                                            : null;

                                        return (
                                            <li key={assignment.id}>
                                                <SwipeableRow
                                                    onComplete={() => completeAssignment(assignment.id)}
                                                    completeLabel={`+${hub.xp.assignment} XP`}
                                                >
                                                    <div className="surface-tile flex items-start justify-between gap-3 rounded-2xl px-3.5 py-3 sm:items-center">
                                                        <div className="min-w-0 flex-1">
                                                            <p
                                                                className="truncate text-[14px] leading-snug font-medium tracking-[-0.01em]"
                                                                title={assignment.title}
                                                            >
                                                                {assignment.title}
                                                            </p>
                                                            <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                                                {assignment.subject && tones && (
                                                                    <span
                                                                        className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold"
                                                                        style={{
                                                                            backgroundColor: `color-mix(in srgb, ${tones.container} 65%, transparent)`,
                                                                            color: tones.onContainer,
                                                                        }}
                                                                    >
                                                                        <span
                                                                            className="size-1.5 shrink-0 rounded-full"
                                                                            style={{ backgroundColor: tones.color }}
                                                                        />
                                                                        <span className="truncate" title={assignment.subject.name}>
                                                                            {assignment.subject.name}
                                                                        </span>
                                                                    </span>
                                                                )}
                                                                <span className="truncate">{formatDateTime(assignment.due_at)}</span>
                                                            </div>
                                                            <div className="mt-2 sm:hidden">
                                                                <DeadlineCountdown dueAt={assignment.due_at} />
                                                            </div>
                                                        </div>
                                                        <div className="flex shrink-0 items-center gap-2">
                                                            <div className="hidden sm:block">
                                                                <DeadlineCountdown dueAt={assignment.due_at} />
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => completeAssignment(assignment.id)}
                                                                aria-label={`Complete "${assignment.title}"`}
                                                                title="Mark complete"
                                                                className="pressable surface-track text-muted-foreground hover:text-foreground flex size-9 items-center justify-center rounded-full sm:size-7"
                                                            >
                                                                <Check className="size-4 sm:size-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </SwipeableRow>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </div>

                {/* 4. Glance Bento (Up Next Strip + 2-Up Practice/Money Widgets) + Native Recent Activity Feed */}
                <div className="grid items-stretch gap-4 @[860px]:grid-cols-12">
                        {/* Left (7 cols on desktop): Compact Up Next Strip + 2-Up Native Widget Grid */}
                        <div className="flex min-w-0 flex-col gap-3 @[860px]:col-span-7">
                            {/* Compact Up Next Strip */}
                            <Card className="p-3.5 sm:px-4 sm:py-3.5">
                                {nextSession ? (
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span
                                                className="flex size-10 shrink-0 items-center justify-center rounded-2xl"
                                                style={{
                                                    backgroundColor: 'color-mix(in srgb, var(--md-primary) 15%, transparent)',
                                                    color: 'var(--md-primary)',
                                                }}
                                            >
                                                <Timer className="size-4.5" />
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="eyebrow-mono text-muted-foreground">Up next</span>
                                                    <span className="surface-tile text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                                                        {formatDuration(nextSession.duration_minutes)}
                                                    </span>
                                                </div>
                                                <p className="truncate text-[14px] leading-snug font-semibold" title={nextSession.title}>
                                                    {nextSession.title}
                                                </p>
                                                <p className="text-muted-foreground flex items-center gap-1.5 truncate text-xs">
                                                    {nextSession.subject && (
                                                        <>
                                                            <span
                                                                className="size-1.5 shrink-0 rounded-full"
                                                                style={{ backgroundColor: nextSessionDotColor ?? undefined }}
                                                            />
                                                            <span className="truncate" title={nextSession.subject.name}>
                                                                {nextSession.subject.name}
                                                            </span>
                                                            <span aria-hidden="true">·</span>
                                                        </>
                                                    )}
                                                    <span className="truncate">{formatDateTime(nextSession.scheduled_at, 'Unscheduled')}</span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <Button size="sm" asChild className="h-9 px-3 text-xs sm:h-8">
                                                <Link href={route('study-sessions.index')}>
                                                    <Play className="size-3 fill-current" />
                                                    Start
                                                </Link>
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                className="size-9 shrink-0 p-0 sm:size-8"
                                                onClick={() => completeStudySession(nextSession.id)}
                                                aria-label={`Mark "${nextSession.title}" done`}
                                                title="Mark done"
                                            >
                                                <Check className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="surface-tile text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-2xl">
                                                <Timer className="size-4" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="eyebrow-mono text-muted-foreground">Up next</p>
                                                <p className="text-muted-foreground truncate text-xs sm:text-[13px]">No study block queued yet</p>
                                            </div>
                                        </div>
                                        <Button size="sm" variant="secondary" asChild className="h-8 shrink-0 px-3 text-xs">
                                            <Link href={route('study-sessions.index')}>Plan →</Link>
                                        </Button>
                                    </div>
                                )}
                            </Card>

                            {/* 2-Up Widget Tiles (Practice + Money side-by-side on BOTH mobile and desktop) */}
                            <div className="grid flex-1 grid-cols-1 gap-3 min-[380px]:grid-cols-2">
                                {/* Practice Tile */}
                                <Link
                                    href={
                                        practiceSnapshot.weak_subject
                                            ? route('exercises.index', { subject_id: practiceSnapshot.weak_subject.id })
                                            : route('exercises.index')
                                    }
                                    className="bg-card pressable hover-lift flex min-w-0 flex-col justify-between rounded-[24px] border border-border/50 p-4"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span
                                            className="flex size-8 items-center justify-center rounded-xl"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--md-tertiary) 18%, transparent)',
                                                color: 'var(--md-tertiary)',
                                            }}
                                        >
                                            <BrainCircuit className="size-4" />
                                        </span>
                                        <ArrowUpRight className="text-muted-foreground size-4" />
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <p className="eyebrow-mono text-muted-foreground">Practice</p>
                                        <p className="tabular-num text-2xl leading-none font-bold tracking-[-0.03em]">
                                            {fmt(practiceSnapshot.pending_count)}{' '}
                                            <span className="text-muted-foreground text-xs font-medium">
                                                {practiceSnapshot.pending_count === 1 ? 'card' : 'cards'}
                                            </span>
                                        </p>
                                        {practiceSnapshot.weak_subject ? (
                                            <p className="text-muted-foreground flex items-center gap-1 pt-0.5 text-[11px]">
                                                <AlertTriangle className="size-3 shrink-0" style={{ color: 'var(--c-warn)' }} />
                                                <span className="truncate" title={practiceSnapshot.weak_subject.name}>
                                                    {practiceSnapshot.weak_subject.name}
                                                </span>
                                            </p>
                                        ) : (
                                            <p className="text-muted-foreground truncate pt-0.5 text-[11px]">
                                                {practiceSnapshot.pending_count > 0 ? 'Tap to review' : 'Generate cards'}
                                            </p>
                                        )}
                                    </div>
                                </Link>

                                {/* Money Tile */}
                                <Link
                                    href={route('finance.index')}
                                    className="bg-card pressable hover-lift flex min-w-0 flex-col justify-between rounded-[24px] border border-border/50 p-4"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span
                                            className="flex size-8 items-center justify-center rounded-xl"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--md-primary) 16%, transparent)',
                                                color: 'var(--md-primary)',
                                            }}
                                        >
                                            <Wallet className="size-4" />
                                        </span>
                                        <ArrowUpRight className="text-muted-foreground size-4" />
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        <p className="eyebrow-mono text-muted-foreground">Money</p>
                                        {financeSnapshot.accounts_count === 0 && financeSnapshot.budgeted_cents === 0 ? (
                                            <p className="text-muted-foreground text-xs">Set up wallets</p>
                                        ) : (
                                            <>
                                                <p
                                                    className="tabular-num text-lg leading-tight font-bold tracking-[-0.03em] break-words sm:text-2xl"
                                                    title={formatMoney(financeSnapshot.total_balance_cents)}
                                                >
                                                    {formatMoney(financeSnapshot.total_balance_cents)}
                                                </p>
                                                {financeSnapshot.budgeted_cents > 0 ? (
                                                    <div className="space-y-1 pt-1">
                                                        <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                            <div
                                                                className="h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                                                style={{
                                                                    width: `${safeBarPct}%`,
                                                                    backgroundColor: isOverBudget
                                                                        ? 'var(--md-error)'
                                                                        : cappedByBalance || budgetPct >= warningPct
                                                                          ? 'var(--c-warn)'
                                                                          : 'var(--md-primary)',
                                                                }}
                                                            />
                                                        </div>
                                                        <p className="text-muted-foreground tabular-num text-[11px] leading-snug break-words">
                                                            {isOverBudget
                                                                ? `${formatMoney(Math.abs(financeSnapshot.budget_remaining_cents))} over`
                                                                : safeToSpendCents === 0
                                                                  ? `${formatMoney(0)} safe`
                                                                  : `${formatMoney(safeToSpendCents)} safe`}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <p className="text-muted-foreground truncate pt-0.5 text-[11px]">
                                                        {fmt(financeSnapshot.accounts_count)}{' '}
                                                        {financeSnapshot.accounts_count === 1 ? 'wallet' : 'wallets'}
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </Link>
                            </div>
                        </div>

                        {/* Right (5 cols on desktop): Native iOS/Android Recent Activity Feed */}
                        <section aria-labelledby="heading-activity" className="flex min-w-0 flex-col @[860px]:col-span-5">
                            <Card className="flex flex-1 flex-col p-5">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 id="heading-activity" className="text-[15px] font-semibold tracking-[-0.015em]">
                                        Recent activity
                                    </h2>
                                    {earnedXpToday > 0 && (
                                        <span
                                            className="tabular-num rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                            style={{
                                                backgroundColor: 'var(--md-primary-container)',
                                                color: 'var(--md-on-primary-container)',
                                            }}
                                        >
                                            +{fmt(earnedXpToday)} XP today
                                        </span>
                                    )}
                                </div>

                                {recentXpLogs.length === 0 ? (
                                    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                                        <p className="text-muted-foreground text-xs">Complete a task, card, or focus block to start logging XP.</p>
                                    </div>
                                ) : (
                                    <ul className="mt-3 divide-y divide-border/45">
                                        {recentXpLogs.slice(0, 4).map((log) => {
                                            const meta = activityPresentation(log);
                                            const Icon = meta.Icon;
                                            const when = formatRelativeTime(log.created_at);

                                            return (
                                                <li key={log.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                                                    <span
                                                        className="flex size-8 shrink-0 items-center justify-center rounded-full"
                                                        style={{ backgroundColor: meta.tintBg, color: meta.tintColor }}
                                                        aria-hidden="true"
                                                    >
                                                        <Icon className="size-4" />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-[13.5px] leading-snug font-medium" title={meta.title}>
                                                            {meta.title}
                                                        </p>
                                                        <p className="text-muted-foreground text-[11px]">
                                                            {meta.label}
                                                            {when ? ` · ${when}` : ''}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className="tabular-num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                                                        style={{
                                                            backgroundColor: 'color-mix(in srgb, var(--md-primary) 14%, transparent)',
                                                            color: 'var(--md-primary)',
                                                        }}
                                                    >
                                                        +{fmt(log.xp_amount)} XP
                                                    </span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </Card>
                        </section>
                    </div>
            </div>
        </AppLayout>
    );
}
