import { CollapsibleReveal, ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type Assignment, type BreadcrumbItem, type SharedData, type StudySession, type Subject, type Task } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import {
    AlertTriangle,
    ArrowUpRight,
    CalendarArrowUp,
    CalendarClock,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Plus,
} from 'lucide-react';
import { type FormEvent, useMemo, useRef, useState } from 'react';

type ItemKind = 'task' | 'assignment' | 'session';
type FilterKind = 'all' | ItemKind;
type AgendaMode = 'day' | 'week';

interface CalendarProps {
    month: string;
    monthStart: string;
    monthEnd: string;
    gridStart: string;
    gridEnd: string;
    prevMonth: string;
    nextMonth: string;
    today: string;
    selectedDate: string;
    tasks: Task[];
    assignments: Assignment[];
    studySessions: StudySession[];
    overdueTasks: Task[];
    overdueAssignments: Assignment[];
    subjects: Pick<Subject, 'id' | 'name' | 'color'>[];
}

type CalendarItem =
    | { kind: 'task'; key: string; id: number; dateKey: string; sortKey: string; completed: boolean; data: Task }
    | { kind: 'assignment'; key: string; id: number; dateKey: string; sortKey: string; completed: boolean; data: Assignment }
    | { kind: 'session'; key: string; id: number; dateKey: string; sortKey: string; completed: boolean; data: StudySession };

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Calendar', href: '/calendar' },
];

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const KIND_META: Record<ItemKind, { label: string; plural: string; color: string }> = {
    task: { label: 'Task', plural: 'Tasks', color: 'var(--md-primary)' },
    assignment: { label: 'Assignment', plural: 'Assignments', color: 'var(--c-warn)' },
    session: { label: 'Study', plural: 'Study sessions', color: 'var(--c-ok)' },
};

const DURATION_OPTIONS = [25, 45, 60, 90];

const fmt = (n: number): string => n.toLocaleString();

function safeTimeZone(tz?: string | null): string | undefined {
    if (!tz) return undefined;
    try {
        new Intl.DateTimeFormat(undefined, { timeZone: tz });
        return tz;
    } catch {
        return undefined;
    }
}

function parseYmd(ymd: string): Date {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function toYmd(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(ymd: string, delta: number): string {
    const d = parseYmd(ymd);
    d.setDate(d.getDate() + delta);
    return toYmd(d);
}

function getNextMonday(fromYmd: string): string {
    const d = parseYmd(fromYmd);
    const day = d.getDay(); // 0=Sun..6=Sat
    const daysUntilMonday = day === 0 ? 1 : 8 - day;
    d.setDate(d.getDate() + daysUntilMonday);
    return toYmd(d);
}

function getWeekDaysFor(ymd: string): string[] {
    const d = parseYmd(ymd);
    const day = d.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMon);
    return Array.from({ length: 7 }, (_, i) => {
        const cur = new Date(d);
        cur.setDate(d.getDate() + i);
        return toYmd(cur);
    });
}

function buildDateRange(startYmd: string, endYmd: string): string[] {
    const out: string[] = [];
    const cur = parseYmd(startYmd);
    const end = parseYmd(endYmd);
    while (cur <= end && out.length < 49) {
        out.push(toYmd(cur));
        cur.setDate(cur.getDate() + 1);
    }
    return out;
}

function isoToDateKey(iso: string, timeZone?: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(date);
}

function isoToTimeHm(iso: string, timeZone?: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '09:00';
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(date);
    const hour = parts.find((p) => p.type === 'hour')?.value ?? '09';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hour === '24' ? '00' : hour}:${minute}`;
}

function localDateTimeToIso(ymd: string, timeHm: string): string {
    const [y, m, d] = ymd.split('-').map(Number);
    const [hh, mm] = timeHm.split(':').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0);
    return dt.toISOString();
}

function formatTime(iso: string, timeZone?: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, {
        timeZone,
        hour: 'numeric',
        minute: '2-digit',
    }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes < 60) return `${fmt(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${fmt(hours)}h` : `${fmt(hours)}h ${remainder}m`;
}

function formatMonthTitle(monthStart: string): string {
    return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(parseYmd(monthStart));
}

function formatShortDate(ymd: string): string {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parseYmd(ymd));
}

function formatDayHeading(ymd: string, today: string): string {
    const d = parseYmd(ymd);
    const short = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(d);
    if (ymd === today) return `Today · ${short}`;
    if (ymd === addDays(today, 1)) return `Tomorrow · ${short}`;
    if (ymd === addDays(today, -1)) return `Yesterday · ${short}`;
    return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).format(d);
}

function formatWeekRangeLabel(weekDays: string[]): string {
    if (weekDays.length === 0) return '';
    const start = parseYmd(weekDays[0]);
    const end = parseYmd(weekDays[weekDays.length - 1]);
    const sameMonth = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
    const startLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(start);
    const endLabel = sameMonth
        ? new Intl.DateTimeFormat(undefined, { day: 'numeric' }).format(end)
        : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(end);
    return `${startLabel} – ${endLabel}`;
}

function isFutureRecurringTask(task: Task, today: string): boolean {
    return task.recurrence !== 'none' && Boolean(task.due_date && task.due_date > today);
}

export default function CalendarIndex({
    month,
    monthStart,
    monthEnd,
    gridStart,
    gridEnd,
    prevMonth,
    nextMonth,
    today,
    selectedDate,
    tasks,
    assignments,
    studySessions,
    overdueTasks,
    overdueAssignments,
    subjects,
}: CalendarProps) {
    const { auth } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const userTimeZone = useMemo(() => safeTimeZone(auth.user.timezone), [auth.user.timezone]);

    const [filter, setFilter] = useState<FilterKind>('all');
    const [agendaMode, setAgendaMode] = useState<AgendaMode>('day');
    const [pickedDate, setPickedDate] = useState<string>(selectedDate);
    const [overdueOpen, setOverdueOpen] = useState<boolean>(true);
    const [movingOverdue, setMovingOverdue] = useState<boolean>(false);

    // Inline quick-add state
    const [quickKind, setQuickKind] = useState<ItemKind>('task');
    const [quickTitle, setQuickTitle] = useState<string>('');
    const [quickSubjectId, setQuickSubjectId] = useState<string>('');
    const [quickTime, setQuickTime] = useState<string>('09:00');
    const [quickDuration, setQuickDuration] = useState<number>(45);
    const [quickSubmitting, setQuickSubmitting] = useState<boolean>(false);
    const [quickError, setQuickError] = useState<string | null>(null);
    const quickInputRef = useRef<HTMLInputElement | null>(null);

    // Month glide animation refs (GPU-only, only when stepping Prev/Next month)
    const monthGridRef = useRef<HTMLDivElement | null>(null);
    const pendingDirRef = useRef<-1 | 0 | 1>(0);
    const prevMonthRef = useRef<string>(month);

    // Agenda card content transition refs (single container carry, no row stagger)
    const agendaBodyRef = useRef<HTMLDivElement | null>(null);
    const prevAgendaKeyRef = useRef<{ date: string; mode: AgendaMode }>({ date: selectedDate, mode: 'day' });

    // Inline Quick-Add contextual controls reveal ref (Time / Duration chips)
    const quickExtrasRef = useRef<HTMLSpanElement | null>(null);
    const prevQuickKindRef = useRef<ItemKind>('task');

    const gridDays = useMemo(() => buildDateRange(gridStart, gridEnd), [gridStart, gridEnd]);
    const activeDate = pickedDate >= monthStart && pickedDate <= monthEnd ? pickedDate : selectedDate;
    const activeWeekDays = useMemo(() => getWeekDaysFor(activeDate), [activeDate]);
    const tomorrow = useMemo(() => addDays(today, 1), [today]);
    const nextMonday = useMemo(() => getNextMonday(today), [today]);

    const subjectDot = (color?: string | null): string | undefined =>
        color ? harmonizeSubjectColor(color, theme.seed, isDark, theme.harmonize).color : undefined;

    const navigateMonth = (targetMonth?: string, dir: -1 | 0 | 1 = 0, targetDate?: string) => {
        pendingDirRef.current = dir;
        const params: Record<string, string> = {};
        if (targetMonth) params.month = targetMonth;
        if (targetDate) params.date = targetDate;

        router.get(route('calendar.index'), params, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                if (targetDate) {
                    setPickedDate(targetDate);
                } else if (!targetMonth) {
                    setPickedDate(today);
                }
            },
            onError: () => {
                pendingDirRef.current = 0;
            },
        });
    };

    useIsomorphicLayoutEffect(() => {
        const previous = prevMonthRef.current;
        if (previous === month) return;

        prevMonthRef.current = month;
        const dir = pendingDirRef.current !== 0 ? pendingDirRef.current : month > previous ? 1 : -1;
        pendingDirRef.current = 0;

        const grid = monthGridRef.current;
        if (!grid) return;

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
                    gsap.fromTo(grid, { opacity: 0.72 }, { opacity: 1, duration: 0.14, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                gsap.fromTo(
                    grid,
                    { x: dir * 14, opacity: 0.4 },
                    { x: 0, opacity: 1, duration: 0.24, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                );
            },
            grid,
        );

        return () => mm.revert();
    }, [month]);

    // Opportunity 2: Agenda card container carry on date selection or Day <-> Week switch (180ms GPU-only)
    useIsomorphicLayoutEffect(() => {
        const prev = prevAgendaKeyRef.current;
        if (prev.date === activeDate && prev.mode === agendaMode) return;

        const modeChanged = prev.mode !== agendaMode;
        const dateDir = activeDate > prev.date ? 1 : -1;
        prevAgendaKeyRef.current = { date: activeDate, mode: agendaMode };

        const body = agendaBodyRef.current;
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
                        { opacity: 0.78 },
                        { opacity: 1, duration: 0.12, ease: 'power2.out', overwrite: 'auto', clearProps: 'opacity' },
                    );
                    return;
                }

                gsap.fromTo(
                    body,
                    modeChanged ? { y: 6, opacity: 0.55 } : { x: dateDir * 10, opacity: 0.5 },
                    {
                        x: 0,
                        y: 0,
                        opacity: 1,
                        duration: 0.18,
                        ease: GSAP_EASE.out,
                        overwrite: 'auto',
                        clearProps: 'transform,opacity',
                    },
                );
            },
            body,
        );

        return () => mm.revert();
    }, [activeDate, agendaMode]);

    // Opportunity 3: Quick-Add Time/Duration chips reveal when switching to Assignment or Study (180ms GPU-only)
    useIsomorphicLayoutEffect(() => {
        const prev = prevQuickKindRef.current;
        prevQuickKindRef.current = quickKind;
        if (prev === quickKind || quickKind === 'task') return;

        const extras = quickExtrasRef.current;
        if (!extras) return;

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
                        extras,
                        { opacity: 0 },
                        { opacity: 1, duration: 0.12, ease: 'power2.out', overwrite: 'auto', clearProps: 'opacity' },
                    );
                    return;
                }

                gsap.fromTo(
                    extras,
                    { opacity: 0, scale: 0.94, x: -4 },
                    {
                        opacity: 1,
                        scale: 1,
                        x: 0,
                        duration: 0.18,
                        ease: GSAP_EASE.out,
                        overwrite: 'auto',
                        clearProps: 'transform,opacity',
                    },
                );
            },
            extras,
        );

        return () => mm.revert();
    }, [quickKind]);

    const allItems = useMemo<CalendarItem[]>(() => {
        const items: CalendarItem[] = [];

        for (const task of tasks) {
            if (!task.due_date) continue;
            items.push({
                kind: 'task',
                key: `task-${task.id}`,
                id: task.id,
                dateKey: task.due_date,
                sortKey: `${task.status === 'completed' ? 1 : 0}:0:${String(task.id).padStart(8, '0')}`,
                completed: task.status === 'completed',
                data: task,
            });
        }

        for (const assignment of assignments) {
            if (!assignment.due_at) continue;
            const dateKey = isoToDateKey(assignment.due_at, userTimeZone);
            if (!dateKey) continue;
            items.push({
                kind: 'assignment',
                key: `assignment-${assignment.id}`,
                id: assignment.id,
                dateKey,
                sortKey: `${assignment.status === 'completed' ? 1 : 0}:1:${assignment.due_at}`,
                completed: assignment.status === 'completed',
                data: assignment,
            });
        }

        for (const session of studySessions) {
            const dateKey = isoToDateKey(session.scheduled_at, userTimeZone);
            if (!dateKey) continue;
            items.push({
                kind: 'session',
                key: `session-${session.id}`,
                id: session.id,
                dateKey,
                sortKey: `${session.status === 'completed' ? 1 : 0}:1:${session.scheduled_at}`,
                completed: session.status === 'completed',
                data: session,
            });
        }

        return items;
    }, [tasks, assignments, studySessions, userTimeZone]);

    const itemsByDay = useMemo(() => {
        const map = new Map<string, CalendarItem[]>();

        for (const item of allItems) {
            if (filter !== 'all' && item.kind !== filter) continue;
            const list = map.get(item.dateKey);
            if (list) {
                list.push(item);
            } else {
                map.set(item.dateKey, [item]);
            }
        }

        for (const list of map.values()) {
            list.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
        }

        return map;
    }, [allItems, filter]);

    const overdueItems = useMemo<CalendarItem[]>(() => {
        const list: CalendarItem[] = [];

        if (filter === 'all' || filter === 'task') {
            for (const task of overdueTasks) {
                if (!task.due_date) continue;
                list.push({
                    kind: 'task',
                    key: `overdue-task-${task.id}`,
                    id: task.id,
                    dateKey: task.due_date,
                    sortKey: `0:${task.due_date}:${String(task.id).padStart(8, '0')}`,
                    completed: false,
                    data: task,
                });
            }
        }

        if (filter === 'all' || filter === 'assignment') {
            for (const assignment of overdueAssignments) {
                const dateKey = assignment.due_at ? isoToDateKey(assignment.due_at, userTimeZone) : '';
                list.push({
                    kind: 'assignment',
                    key: `overdue-assignment-${assignment.id}`,
                    id: assignment.id,
                    dateKey,
                    sortKey: `1:${assignment.due_at ?? ''}:${String(assignment.id).padStart(8, '0')}`,
                    completed: false,
                    data: assignment,
                });
            }
        }

        list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
        return list;
    }, [overdueTasks, overdueAssignments, filter, userTimeZone]);

    const monthItemCount = useMemo(
        () => allItems.filter((item) => item.dateKey >= monthStart && item.dateKey <= monthEnd).length,
        [allItems, monthStart, monthEnd],
    );

    const activeDayItems = itemsByDay.get(activeDate) ?? [];
    const activeDayRemaining = activeDayItems.filter((item) => !item.completed).length;

    const weekItemCount = useMemo(
        () => activeWeekDays.reduce((sum, day) => sum + (itemsByDay.get(day)?.length ?? 0), 0),
        [activeWeekDays, itemsByDay],
    );

    const isViewingTodayMonth = today >= monthStart && today <= monthEnd;
    const isTodaySelected = isViewingTodayMonth && activeDate === today;

    const handleSelectDay = (day: string) => {
        if (day < monthStart || day > monthEnd) {
            const targetMonth = day.slice(0, 7);
            navigateMonth(targetMonth, day < monthStart ? -1 : 1, day);
            return;
        }
        setPickedDate(day);
    };

    const handleToggleItem = (item: CalendarItem) => {
        if (item.kind === 'task') {
            if (isFutureRecurringTask(item.data, today)) return;
            const nextStatus = item.completed ? 'todo' : 'completed';
            router.patch(route('tasks.status', item.id), { status: nextStatus }, { preserveScroll: true });
            return;
        }

        if (item.kind === 'assignment') {
            const nextStatus = item.completed ? 'todo' : 'completed';
            router.patch(route('assignments.status', item.id), { status: nextStatus }, { preserveScroll: true });
            return;
        }

        const nextStatus = item.completed ? 'planned' : 'completed';
        router.patch(route('study-sessions.status', item.id), { status: nextStatus }, { preserveScroll: true });
    };

    const handleReschedule = (item: CalendarItem, targetYmd: string) => {
        if (!targetYmd) return;

        if (item.kind === 'task') {
            router.patch(route('tasks.schedule', item.id), { due_date: targetYmd }, { preserveScroll: true });
            return;
        }

        if (item.kind === 'assignment') {
            router.patch(route('assignments.reschedule', item.id), { due_date: targetYmd }, { preserveScroll: true });
            return;
        }

        const timeHm = isoToTimeHm(item.data.scheduled_at, userTimeZone);
        const scheduledAt = localDateTimeToIso(targetYmd, timeHm);
        router.patch(route('study-sessions.reschedule', item.id), { scheduled_at: scheduledAt }, { preserveScroll: true });
    };

    const handleMoveAllOverdue = () => {
        if (movingOverdue) return;
        setMovingOverdue(true);
        router.post(
            route('calendar.move-overdue'),
            {},
            {
                preserveScroll: true,
                onFinish: () => setMovingOverdue(false),
            },
        );
    };

    const handleQuickKindChange = (kind: ItemKind) => {
        setQuickKind(kind);
        setQuickError(null);
        if (kind === 'assignment') {
            setQuickTime('23:59');
        } else if (kind === 'session') {
            setQuickTime('09:00');
        }
    };

    const handleQuickAdd = (e: FormEvent) => {
        e.preventDefault();
        const title = quickTitle.trim();
        if (!title || quickSubmitting) return;

        setQuickSubmitting(true);
        setQuickError(null);

        const subjectId = quickSubjectId ? Number(quickSubjectId) : null;
        const onSuccess = () => {
            setQuickTitle('');
            setQuickError(null);
        };
        const onError = (errors: Record<string, string>) => {
            const first = Object.values(errors)[0];
            setQuickError(first || 'Could not add item. Please check the fields.');
        };
        const onFinish = () => setQuickSubmitting(false);

        if (quickKind === 'task') {
            router.post(
                route('tasks.store'),
                {
                    title,
                    due_date: activeDate,
                    subject_id: subjectId,
                    priority: 'medium',
                    recurrence: 'none',
                },
                { preserveScroll: true, onSuccess, onError, onFinish },
            );
            return;
        }

        if (quickKind === 'assignment') {
            router.post(
                route('assignments.store'),
                {
                    title,
                    due_at: localDateTimeToIso(activeDate, quickTime || '23:59'),
                    subject_id: subjectId,
                    priority: 'medium',
                },
                { preserveScroll: true, onSuccess, onError, onFinish },
            );
            return;
        }

        router.post(
            route('study-sessions.store'),
            {
                title,
                scheduled_at: localDateTimeToIso(activeDate, quickTime || '09:00'),
                duration_minutes: quickDuration,
                subject_id: subjectId,
            },
            { preserveScroll: true, onSuccess, onError, onFinish },
        );
    };

    const renderRow = (item: CalendarItem, isOverdueRow = false) => {
        const meta = KIND_META[item.kind];
        const locked = item.kind === 'task' && isFutureRecurringTask(item.data, today);
        const subject = item.data.subject;
        const dotColor = subjectDot(subject?.color);

        const workspaceHref =
            item.kind === 'task'
                ? route('tasks.index')
                : item.kind === 'assignment'
                  ? route('assignments.index')
                  : route('study-sessions.index');

        let timeText = '';
        let durationText = '';
        if (item.kind === 'assignment' && item.data.due_at) {
            timeText = `Due ${formatTime(item.data.due_at, userTimeZone)}`;
        } else if (item.kind === 'session') {
            timeText = formatTime(item.data.scheduled_at, userTimeZone);
            const mins = item.completed ? (item.data.actual_minutes ?? item.data.duration_minutes) : item.data.duration_minutes;
            durationText = formatDuration(mins);
        }

        return (
            <div
                key={item.key}
                className={cn(
                    'group flex items-start gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-150 hover:bg-muted/65',
                    item.completed && 'opacity-55',
                )}
            >
                <Checkbox
                    checked={item.completed}
                    disabled={locked}
                    onCheckedChange={() => handleToggleItem(item)}
                    aria-label={`${item.completed ? 'Reopen' : 'Complete'} "${item.data.title}"`}
                    title={locked ? 'Unlocks on due date' : undefined}
                    className="mt-0.5 size-[18px] shrink-0"
                />

                <span
                    aria-hidden="true"
                    className="mt-1 h-4 w-[3px] shrink-0 rounded-full"
                    style={{ backgroundColor: meta.color }}
                />

                <div className="min-w-0 flex-1">
                    <p
                        title={item.data.title}
                        className={cn(
                            'text-sm leading-snug font-medium [overflow-wrap:anywhere]',
                            item.completed && 'text-muted-foreground line-through',
                        )}
                    >
                        {item.data.title}
                    </p>
                    <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        {isOverdueRow && item.dateKey && (
                            <span className="tabular-num font-semibold" style={{ color: 'var(--c-warn)' }}>
                                {formatShortDate(item.dateKey)}
                            </span>
                        )}
                        <span className="font-medium" style={{ color: isOverdueRow ? undefined : meta.color }}>
                            {meta.label}
                        </span>
                        {timeText && <span className="tabular-num">{timeText}</span>}
                        {durationText && (
                            <span className="surface-track tabular-num rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold">
                                {durationText}
                            </span>
                        )}
                        {subject && (
                            <span className="inline-flex min-w-0 items-center gap-1">
                                <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                                <span className="max-w-[140px] truncate" title={subject.name}>
                                    {subject.name}
                                </span>
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                    {isOverdueRow && (
                        <button
                            type="button"
                            onClick={() => handleReschedule(item, today)}
                            className="pressable surface-track hover:text-foreground text-muted-foreground h-7 rounded-full px-2.5 text-[11px] font-semibold"
                            title="Move to today"
                        >
                            Today
                        </button>
                    )}

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label={`Reschedule "${item.data.title}"`}
                                title="Reschedule"
                                className="pressable text-muted-foreground hover:bg-muted hover:text-foreground flex size-7 items-center justify-center rounded-full"
                            >
                                <CalendarClock className="size-3.5" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel className="text-muted-foreground text-xs font-medium">Move to</DropdownMenuLabel>
                            {item.dateKey !== today && (
                                <DropdownMenuItem onSelect={() => handleReschedule(item, today)}>
                                    Today ({formatShortDate(today)})
                                </DropdownMenuItem>
                            )}
                            {item.dateKey !== tomorrow && (
                                <DropdownMenuItem onSelect={() => handleReschedule(item, tomorrow)}>
                                    Tomorrow ({formatShortDate(tomorrow)})
                                </DropdownMenuItem>
                            )}
                            {item.dateKey !== nextMonday && (
                                <DropdownMenuItem onSelect={() => handleReschedule(item, nextMonday)}>
                                    Next Mon ({formatShortDate(nextMonday)})
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <div className="px-2 py-1.5">
                                <label className="text-muted-foreground mb-1 block text-[11px] font-medium">Pick a date</label>
                                <input
                                    type="date"
                                    defaultValue={item.dateKey || today}
                                    onKeyDown={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                        if (e.target.value) handleReschedule(item, e.target.value);
                                    }}
                                    className="border-input bg-background text-foreground w-full rounded-lg border px-2 py-1 text-xs"
                                />
                            </div>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Link
                        href={workspaceHref}
                        aria-label={`Open in ${meta.plural}`}
                        title={`Open in ${meta.plural}`}
                        className="pressable text-muted-foreground/75 hover:bg-muted hover:text-foreground flex size-7 items-center justify-center rounded-full"
                    >
                        <ArrowUpRight className="size-3.5" />
                    </Link>
                </div>
            </div>
        );
    };

    const quickPlaceholder =
        quickKind === 'task'
            ? `Add a task for ${formatShortDate(activeDate)}…`
            : quickKind === 'assignment'
              ? `Add an assignment due ${formatShortDate(activeDate)}…`
              : `Schedule a study session on ${formatShortDate(activeDate)}…`;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Calendar" />
            <div className="flex flex-1 flex-col gap-4 px-4 pt-1 pb-10 md:px-0">
                {/* Compact Header + Type Filter Bar */}
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2.5">
                        <h1 className="text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[28px]">Calendar</h1>
                        <span className="text-muted-foreground text-sm font-medium">{formatMonthTitle(monthStart)}</span>
                    </div>

                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Filter calendar">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={filter === 'all'}
                            onClick={() => setFilter('all')}
                            className={cn(
                                'pressable h-8 shrink-0 rounded-full px-3 text-xs font-semibold',
                                filter === 'all'
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                            )}
                        >
                            All
                        </button>
                        {(['task', 'assignment', 'session'] as ItemKind[]).map((kind) => {
                            const active = filter === kind;
                            const meta = KIND_META[kind];
                            return (
                                <button
                                    key={kind}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setFilter(kind)}
                                    className={cn(
                                        'pressable inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
                                        active
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'surface-tile text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <span className="size-2 rounded-full" style={{ backgroundColor: meta.color }} />
                                    <span>{meta.plural}</span>
                                </button>
                            );
                        })}
                    </div>
                </header>

                {/* Two-Column Apple Calendar / Fantastical Split */}
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[364px_minmax(0,1fr)]">
                    {/* Left: Compact Mon–Sun Month Calendar */}
                    <aside
                        data-tour="calendar-month"
                        aria-label="Month calendar"
                        className="bg-card rounded-[24px] border border-border/55 p-4 lg:sticky lg:top-4"
                    >
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="truncate text-[15px] font-semibold tracking-[-0.015em]">{formatMonthTitle(monthStart)}</h2>
                            <div className="flex shrink-0 items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (isViewingTodayMonth) {
                                            setPickedDate(today);
                                        } else {
                                            navigateMonth(undefined, today < monthStart ? -1 : 1, today);
                                        }
                                    }}
                                    disabled={isTodaySelected}
                                    className={cn(
                                        'pressable h-7 rounded-full px-2.5 text-xs font-semibold',
                                        isTodaySelected
                                            ? 'text-muted-foreground/55 cursor-default'
                                            : 'surface-tile text-foreground hover:bg-muted',
                                    )}
                                >
                                    Today
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigateMonth(prevMonth, -1)}
                                    aria-label="Previous month"
                                    title="Previous month"
                                    className="pressable text-muted-foreground hover:bg-muted hover:text-foreground flex size-7 items-center justify-center rounded-full"
                                >
                                    <ChevronLeft className="size-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigateMonth(nextMonth, 1)}
                                    aria-label="Next month"
                                    title="Next month"
                                    className="pressable text-muted-foreground hover:bg-muted hover:text-foreground flex size-7 items-center justify-center rounded-full"
                                >
                                    <ChevronRight className="size-4" />
                                </button>
                            </div>
                        </div>

                        <div className="mb-1 grid grid-cols-7 text-center">
                            {WEEKDAY_HEADERS.map((label) => (
                                <span key={label} className="text-muted-foreground/80 py-1 text-[11px] font-semibold">
                                    {label}
                                </span>
                            ))}
                        </div>

                        <div className="-mx-1 overflow-x-clip px-1">
                            <div ref={monthGridRef} data-month-grid className="grid grid-cols-7 gap-1">
                                {gridDays.map((day) => {
                                    const inMonth = day >= monthStart && day <= monthEnd;
                                    const isToday = day === today;
                                    const isSelected = day === activeDate;
                                    const inActiveWeek = agendaMode === 'week' && activeWeekDays.includes(day);
                                    const dayItems = itemsByDay.get(day) ?? [];

                                    const hasTask = dayItems.some((i) => i.kind === 'task');
                                    const hasAssignment = dayItems.some((i) => i.kind === 'assignment');
                                    const hasSession = dayItems.some((i) => i.kind === 'session');

                                    return (
                                        <button
                                            key={day}
                                            type="button"
                                            onClick={() => handleSelectDay(day)}
                                            aria-label={`${formatDayHeading(day, today)}${dayItems.length > 0 ? `, ${dayItems.length} items` : ''}`}
                                            aria-pressed={isSelected}
                                            className={cn(
                                                'pressable flex h-11 flex-col items-center justify-center gap-1 rounded-xl text-xs transition-colors duration-100',
                                                isSelected
                                                    ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                                                    : isToday
                                                      ? 'text-primary ring-primary/45 bg-primary/8 font-bold ring-1'
                                                      : inActiveWeek
                                                        ? 'bg-muted/75 text-foreground font-medium'
                                                        : inMonth
                                                          ? 'text-foreground hover:bg-muted/70 font-medium'
                                                          : 'text-muted-foreground/45 hover:bg-muted/40',
                                            )}
                                        >
                                            <span className="tabular-num leading-none">{parseYmd(day).getDate()}</span>
                                            <span className="flex h-1.5 items-center gap-0.5">
                                                {hasTask && (
                                                    <span
                                                        className="size-1.5 rounded-full"
                                                        style={{
                                                            backgroundColor: isSelected ? 'var(--md-on-primary)' : KIND_META.task.color,
                                                        }}
                                                    />
                                                )}
                                                {hasAssignment && (
                                                    <span
                                                        className="size-1.5 rounded-full"
                                                        style={{
                                                            backgroundColor: isSelected ? 'var(--md-on-primary)' : KIND_META.assignment.color,
                                                        }}
                                                    />
                                                )}
                                                {hasSession && (
                                                    <span
                                                        className="size-1.5 rounded-full"
                                                        style={{
                                                            backgroundColor: isSelected ? 'var(--md-on-primary)' : KIND_META.session.color,
                                                        }}
                                                    />
                                                )}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="border-border/45 mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11px] text-muted-foreground">
                            <div className="flex items-center gap-3">
                                {(['task', 'assignment', 'session'] as ItemKind[]).map((kind) => (
                                    <span key={kind} className="inline-flex items-center gap-1">
                                        <span className="size-1.5 rounded-full" style={{ backgroundColor: KIND_META[kind].color }} />
                                        {KIND_META[kind].label}
                                    </span>
                                ))}
                            </div>
                            <span className="tabular-num font-medium">
                                {fmt(monthItemCount)} {monthItemCount === 1 ? 'item' : 'items'}
                            </span>
                        </div>
                    </aside>

                    {/* Right: Overdue Strip + Spacious Day/Week Agenda */}
                    <div className="flex min-w-0 flex-col gap-4">
                        {overdueItems.length > 0 && (
                            <section
                                aria-label="Overdue items"
                                className="overflow-hidden rounded-[22px] border"
                                style={{
                                    borderColor: 'color-mix(in srgb, var(--c-warn) 28%, var(--border))',
                                    backgroundColor: 'color-mix(in srgb, var(--c-warn) 5%, var(--card))',
                                }}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                                    <button
                                        type="button"
                                        onClick={() => setOverdueOpen((prev) => !prev)}
                                        aria-expanded={overdueOpen}
                                        className="pressable inline-flex items-center gap-2 text-left text-sm font-semibold"
                                    >
                                        <AlertTriangle className="size-4 shrink-0" style={{ color: 'var(--c-warn)' }} />
                                        <span>Overdue</span>
                                        <span
                                            className="tabular-num rounded-full px-2 py-0.5 text-[11px] font-bold"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--c-warn) 16%, transparent)',
                                                color: 'var(--c-warn)',
                                            }}
                                        >
                                            {fmt(overdueItems.length)}
                                        </span>
                                        <ChevronDown
                                            className={cn(
                                                'text-muted-foreground size-4 transition-transform duration-150',
                                                overdueOpen && 'rotate-180',
                                            )}
                                        />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleMoveAllOverdue}
                                        disabled={movingOverdue}
                                        className="pressable inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold disabled:opacity-50"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--c-warn) 14%, transparent)',
                                            color: 'var(--c-warn)',
                                        }}
                                    >
                                        <CalendarArrowUp className="size-3.5" />
                                        <span>{movingOverdue ? 'Moving…' : 'Move all to today'}</span>
                                    </button>
                                </div>

                                <CollapsibleReveal open={overdueOpen} openDuration={0.24} closeDuration={0.2}>
                                    <div className="border-t border-border/40 px-2 py-2">
                                        {overdueItems.map((item) => renderRow(item, true))}
                                    </div>
                                </CollapsibleReveal>
                            </section>
                        )}

                        <section
                            data-tour="calendar-agenda"
                            aria-label={agendaMode === 'day' ? `Agenda for ${formatDayHeading(activeDate, today)}` : 'Week agenda'}
                            className="bg-card overflow-hidden rounded-[24px] border border-border/55"
                        >
                            {/* Agenda Header */}
                            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
                                <div className="min-w-0">
                                    <h2 className="truncate text-base font-bold tracking-[-0.02em] sm:text-lg">
                                        {agendaMode === 'day' ? formatDayHeading(activeDate, today) : formatWeekRangeLabel(activeWeekDays)}
                                    </h2>
                                    <p className="text-muted-foreground text-xs">
                                        {agendaMode === 'day'
                                            ? activeDayItems.length === 0
                                                ? 'Nothing scheduled yet'
                                                : activeDayRemaining === 0
                                                  ? `All ${fmt(activeDayItems.length)} completed`
                                                  : `${fmt(activeDayRemaining)} left · ${fmt(activeDayItems.length)} total`
                                            : `${fmt(weekItemCount)} ${weekItemCount === 1 ? 'item' : 'items'} in this week`}
                                    </p>
                                </div>

                                <div className="surface-track inline-flex shrink-0 items-center rounded-full p-0.5" role="tablist" aria-label="Agenda view">
                                    {(['day', 'week'] as AgendaMode[]).map((mode) => {
                                        const active = agendaMode === mode;
                                        return (
                                            <button
                                                key={mode}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                onClick={() => setAgendaMode(mode)}
                                                className={cn(
                                                    'pressable h-7 rounded-full px-3 text-xs font-semibold capitalize',
                                                    active ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {mode}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Inline Quick-Add Bar */}
                            <form data-tour="calendar-quick-add" onSubmit={handleQuickAdd} className="px-4 pb-3 sm:px-5">
                                <div className="surface-tile focus-within:ring-primary/35 rounded-2xl border border-border/45 p-2.5 transition-shadow focus-within:ring-2">
                                    <div className="flex items-center gap-2">
                                        <Plus className="text-muted-foreground size-4 shrink-0" />
                                        <input
                                            ref={quickInputRef}
                                            type="text"
                                            value={quickTitle}
                                            onChange={(e) => {
                                                setQuickTitle(e.target.value);
                                                if (quickError) setQuickError(null);
                                            }}
                                            placeholder={quickPlaceholder}
                                            maxLength={160}
                                            aria-label={quickPlaceholder}
                                            className="placeholder:text-muted-foreground/75 min-w-0 flex-1 bg-transparent text-sm outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={!quickTitle.trim() || quickSubmitting}
                                            className="pressable bg-primary text-primary-foreground h-7 shrink-0 rounded-full px-3 text-xs font-semibold disabled:opacity-40"
                                        >
                                            {quickSubmitting ? 'Adding…' : 'Add'}
                                        </button>
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/35 pt-2">
                                        {(['task', 'assignment', 'session'] as ItemKind[]).map((kind) => {
                                            const active = quickKind === kind;
                                            const meta = KIND_META[kind];
                                            return (
                                                <button
                                                    key={kind}
                                                    type="button"
                                                    onClick={() => handleQuickKindChange(kind)}
                                                    aria-pressed={active}
                                                    className={cn(
                                                        'pressable inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold',
                                                        active
                                                            ? 'bg-card text-foreground shadow-xs'
                                                            : 'text-muted-foreground hover:text-foreground',
                                                    )}
                                                >
                                                    <span className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                                                    <span>{meta.label}</span>
                                                </button>
                                            );
                                        })}

                                        <span className="bg-border/60 mx-0.5 hidden h-3.5 w-px sm:inline-block" aria-hidden="true" />

                                        {subjects.length > 0 && (
                                            <select
                                                value={quickSubjectId}
                                                onChange={(e) => setQuickSubjectId(e.target.value)}
                                                aria-label="Subject"
                                                className="bg-card/80 text-foreground border-border/50 h-6 max-w-[150px] rounded-full border px-2 text-[11px] font-medium outline-none"
                                            >
                                                <option value="">No subject</option>
                                                {subjects.map((subject) => (
                                                    <option key={subject.id} value={subject.id}>
                                                        {subject.name}
                                                    </option>
                                                ))}
                                            </select>
                                        )}

                                        {(quickKind === 'assignment' || quickKind === 'session') && (
                                            <span ref={quickExtrasRef} className="inline-flex items-center gap-1.5">
                                                <input
                                                    type="time"
                                                    value={quickTime}
                                                    onChange={(e) => setQuickTime(e.target.value)}
                                                    aria-label={quickKind === 'assignment' ? 'Due time' : 'Start time'}
                                                    className="bg-card/80 text-foreground border-border/50 tabular-num h-6 rounded-full border px-2 text-[11px] font-medium outline-none"
                                                />
                                                {quickKind === 'session' && (
                                                    <select
                                                        value={quickDuration}
                                                        onChange={(e) => setQuickDuration(Number(e.target.value))}
                                                        aria-label="Duration"
                                                        className="bg-card/80 text-foreground border-border/50 tabular-num h-6 rounded-full border px-2 text-[11px] font-medium outline-none"
                                                    >
                                                        {DURATION_OPTIONS.map((mins) => (
                                                            <option key={mins} value={mins}>
                                                                {mins} min
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    {quickError && (
                                        <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--md-error)' }}>
                                            {quickError}
                                        </p>
                                    )}
                                </div>
                            </form>

                            {/* Agenda Body: Day vs Week (single-container GSAP carry) */}
                            <div className="overflow-x-clip">
                                <div ref={agendaBodyRef} data-agenda-body>
                                    {agendaMode === 'day' ? (
                                        <div className="border-t border-border/40 px-2 py-2.5 sm:px-3">
                                            {activeDayItems.length === 0 ? (
                                                <div className="px-4 py-10 text-center">
                                                    <p className="text-foreground text-sm font-semibold">
                                                        Clear day on {formatShortDate(activeDate)}
                                                    </p>
                                                    <p className="text-muted-foreground mt-1 text-xs">
                                                        Type above to add a task, assignment, or study session.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-0.5">{activeDayItems.map((item) => renderRow(item))}</div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-border/40 border-t border-border/40">
                                            {activeWeekDays.map((day) => {
                                                const dayItems = itemsByDay.get(day) ?? [];
                                                const isToday = day === today;
                                                const isSelected = day === activeDate;

                                                return (
                                                    <div
                                                        key={day}
                                                        className={cn(
                                                            'px-3 py-2.5 sm:px-4',
                                                            isSelected && 'bg-muted/35',
                                                        )}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 px-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSelectDay(day)}
                                                                className="pressable inline-flex min-w-0 items-center gap-2 text-left"
                                                            >
                                                                <span
                                                                    className={cn(
                                                                        'truncate text-xs font-bold',
                                                                        isToday ? 'text-primary' : 'text-foreground',
                                                                    )}
                                                                >
                                                                    {formatDayHeading(day, today)}
                                                                </span>
                                                                {dayItems.length === 0 && (
                                                                    <span className="text-muted-foreground/70 text-xs font-normal">Clear</span>
                                                                )}
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    handleSelectDay(day);
                                                                    quickInputRef.current?.focus();
                                                                }}
                                                                aria-label={`Add item to ${formatShortDate(day)}`}
                                                                title={`Add to ${formatShortDate(day)}`}
                                                                className="pressable text-muted-foreground hover:bg-muted hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded-full"
                                                            >
                                                                <Plus className="size-3.5" />
                                                            </button>
                                                        </div>

                                                        {dayItems.length > 0 && (
                                                            <div className="mt-1 flex flex-col gap-0.5">
                                                                {dayItems.map((item) => renderRow(item))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
