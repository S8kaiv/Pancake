import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/search-input';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import gsap from 'gsap';
import { Flame, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

interface AdminKpis {
    total_users: number;
    signups_today: number;
    signups_7d: number;
    active_today: number;
    active_7d: number;
    onboarded_count: number;
    pending_count: number;
    onboarded_rate_pct: number;
}

interface AdminTrendPoint {
    date: string; // 'YYYY-MM-DD', length 14 ending today
    signups: number;
    last_active: number;
}

type AdminUserStatusFilter = 'all' | 'active_7d' | 'pending';
type TrendMetric = 'signups' | 'last_active';

interface AdminRecentUser {
    id: number;
    name: string;
    email: string;
    created_at: string | null;
    onboarded: boolean;
    last_activity_date: string | null;
    current_level: number;
    current_streak: number;
}

interface AdminDashboardProps {
    kpis: AdminKpis;
    trend: AdminTrendPoint[];
    recentUsers: AdminRecentUser[];
    filters: {
        search: string;
        status: AdminUserStatusFilter;
    };
}

interface IndicatorRect {
    x: number;
    y: number;
    scaleX: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Admin', href: '/admin' },
];

const fmt = (n: number): string => n.toLocaleString();

function formattedTodayLabel(): string {
    return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
}

function parseLocalDate(raw: string | null): Date | null {
    if (!raw) return null;
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw.replace(' ', 'T');
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatShortDate(raw: string | null, fallback = '—'): string {
    if (!raw) return fallback;
    const date = parseLocalDate(raw);
    if (!date) return raw;
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function formatFullDate(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const date = parseLocalDate(raw);
    if (!date) return raw;
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function describeLastActive(raw: string | null, todayStartMs: number): { label: string; isRecent: boolean; fullTitle?: string } {
    if (!raw) {
        return { label: 'Never', isRecent: false };
    }
    const date = parseLocalDate(raw);
    if (!date) {
        return { label: raw, isRecent: false, fullTitle: raw };
    }
    const dateStartMs = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diffDays = Math.round((todayStartMs - dateStartMs) / 86_400_000);

    let label: string;
    if (diffDays === 0) {
        label = 'Today';
    } else if (diffDays === 1) {
        label = 'Yesterday';
    } else {
        label = formatShortDate(raw);
    }

    return {
        label,
        isRecent: diffDays >= 0 && diffDays <= 7,
        fullTitle: formatFullDate(raw),
    };
}

function arraysEqual(a: number[], b: number[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (Math.abs(a[i] - b[i]) > 0.0001) return false;
    }
    return true;
}

export default function AdminIndex({ kpis, trend, recentUsers, filters }: AdminDashboardProps) {
    const [metric, setMetric] = useState<TrendMetric>('signups');
    const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
    const [pinnedBarIndex, setPinnedBarIndex] = useState<number | null>(null);

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState<AdminUserStatusFilter>(filters.status ?? 'all');
    const searchTimeoutRef = useRef<number | null>(null);

    const kpiStripRef = useRef<HTMLDivElement | null>(null);
    const signupsTabRef = useRef<HTMLButtonElement | null>(null);
    const activeTabRef = useRef<HTMLButtonElement | null>(null);
    const indicatorRef = useRef<HTMLSpanElement | null>(null);
    const prevIndicatorRef = useRef<IndicatorRect | null>(null);

    const plotContainerRef = useRef<HTMLDivElement | null>(null);
    const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
    const hasMountedChartRef = useRef(false);
    const prevRatiosRef = useRef<number[]>([]);

    const trendPoints = useMemo(() => trend ?? [], [trend]);

    const { seriesValues, seriesTotal, seriesMax, targetRatios } = useMemo(() => {
        const values = trendPoints.map((point) => (metric === 'signups' ? point.signups : point.last_active));
        const total = values.reduce((acc, value) => acc + value, 0);
        const max = values.reduce((acc, value) => (value > acc ? value : acc), 0);
        const ratios = values.map((value) => (value <= 0 || max <= 0 ? 0 : Math.max(0.06, value / max)));
        return { seriesValues: values, seriesTotal: total, seriesMax: max, targetRatios: ratios };
    }, [trendPoints, metric]);

    const todayStartMs = useMemo(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }, []);

    useEffect(() => {
        setStatusFilter(filters.status ?? 'all');
    }, [filters.status]);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    // Position and animate the active KPI tab bottom underline indicator
    useIsomorphicLayoutEffect(() => {
        const strip = kpiStripRef.current;
        const indicator = indicatorRef.current;
        const activeTab = metric === 'signups' ? signupsTabRef.current : activeTabRef.current;
        if (!strip || !indicator || !activeTab) return;

        ensureGsapEases();

        const measure = (): IndicatorRect | null => {
            if (strip.offsetWidth <= 0) return null;
            return {
                x: activeTab.offsetLeft,
                y: activeTab.offsetTop + activeTab.offsetHeight - 2,
                scaleX: activeTab.offsetWidth / strip.offsetWidth,
            };
        };

        const next = measure();
        if (!next) return;

        const mm = gsap.matchMedia();

        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };
                const prev = prevIndicatorRef.current;

                const isSamePosition =
                    prev !== null &&
                    Math.abs(prev.x - next.x) < 0.5 &&
                    Math.abs(prev.y - next.y) < 0.5 &&
                    Math.abs(prev.scaleX - next.scaleX) < 0.001;

                if (!prev || reduce || isSamePosition) {
                    gsap.set(indicator, { x: next.x, y: next.y, scaleX: next.scaleX, opacity: 1 });
                    prevIndicatorRef.current = next;
                    return;
                }

                // On 2x2 mobile grid wrap, avoid slashing diagonally across KPI text
                if (Math.abs(prev.y - next.y) > 1) {
                    gsap.set(indicator, { x: next.x, y: next.y, scaleX: next.scaleX });
                    gsap.fromTo(
                        indicator,
                        { opacity: 0.35 },
                        { opacity: 1, duration: 0.16, ease: GSAP_EASE.out, overwrite: 'auto' },
                    );
                    prevIndicatorRef.current = next;
                    return;
                }

                gsap.fromTo(
                    indicator,
                    { x: prev.x, y: prev.y, scaleX: prev.scaleX, opacity: 1 },
                    {
                        x: next.x,
                        y: next.y,
                        scaleX: next.scaleX,
                        opacity: 1,
                        duration: 0.2,
                        ease: GSAP_EASE.out,
                        overwrite: 'auto',
                    },
                );
                prevIndicatorRef.current = next;
            },
            strip,
        );

        const resizeObserver = new ResizeObserver(() => {
            const updated = measure();
            if (!updated) return;
            gsap.set(indicator, { x: updated.x, y: updated.y, scaleX: updated.scaleX, opacity: 1 });
            prevIndicatorRef.current = updated;
        });
        resizeObserver.observe(strip);

        return () => {
            resizeObserver.disconnect();
            prevIndicatorRef.current = {
                x: Number(gsap.getProperty(indicator, 'x')) || next.x,
                y: Number(gsap.getProperty(indicator, 'y')) || next.y,
                scaleX: Number(gsap.getProperty(indicator, 'scaleX')) || next.scaleX,
            };
            mm.revert();
        };
    }, [metric]);

    // Drive the 14-day bar chart heights with GSAP (instant on mount, smooth on metric switch)
    useIsomorphicLayoutEffect(() => {
        barRefs.current.length = trendPoints.length;
        const barEls = barRefs.current.filter((el): el is HTMLSpanElement => el !== null);
        if (barEls.length === 0) return;

        const plotEl = plotContainerRef.current;
        ensureGsapEases();

        const mm = gsap.matchMedia();

        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };

                if (!hasMountedChartRef.current) {
                    gsap.set(barEls, { scaleY: (index: number) => targetRatios[index] ?? 0 });
                    prevRatiosRef.current = targetRatios;
                    hasMountedChartRef.current = true;
                    return;
                }

                if (arraysEqual(prevRatiosRef.current, targetRatios)) {
                    gsap.set(barEls, { scaleY: (index: number) => targetRatios[index] ?? 0 });
                    return;
                }

                if (reduce) {
                    gsap.set(barEls, { scaleY: (index: number) => targetRatios[index] ?? 0 });
                    prevRatiosRef.current = targetRatios;
                    if (plotEl) {
                        gsap.fromTo(
                            plotEl,
                            { opacity: 0.75 },
                            { opacity: 1, duration: 0.12, ease: 'power2.out', overwrite: 'auto', clearProps: 'opacity' },
                        );
                    }
                    return;
                }

                const startRatios = prevRatiosRef.current;
                gsap.fromTo(
                    barEls,
                    { scaleY: (index: number) => startRatios[index] ?? 0 },
                    {
                        scaleY: (index: number) => targetRatios[index] ?? 0,
                        duration: 0.22,
                        stagger: 0.005,
                        ease: GSAP_EASE.out,
                        overwrite: 'auto',
                    },
                );
                prevRatiosRef.current = targetRatios;
            },
            plotEl ?? undefined,
        );

        return () => {
            prevRatiosRef.current = barEls.map((el) => Number(gsap.getProperty(el, 'scaleY')) || 0);
            mm.revert();
        };
    }, [metric, targetRatios, trendPoints.length]);

    const handleMetricChange = (nextMetric: TrendMetric) => {
        if (nextMetric === metric) return;
        setMetric(nextMetric);
        setHoveredBarIndex(null);
        setPinnedBarIndex(null);
    };

    const navigateUsers = (nextSearch: string, nextStatus: AdminUserStatusFilter) => {
        const params: Record<string, string> = {};
        const trimmed = nextSearch.trim();
        if (trimmed !== '') {
            params.search = trimmed;
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
        }
        router.get(route('admin.index'), params, {
            only: ['recentUsers', 'filters'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleStatusChange = (nextStatus: AdminUserStatusFilter) => {
        if (nextStatus === statusFilter) return;
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
        setStatusFilter(nextStatus);
        navigateUsers(searchInput, nextStatus);
    };

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
        if (value.trim() === '') {
            navigateUsers('', statusFilter);
            return;
        }
        searchTimeoutRef.current = window.setTimeout(() => {
            navigateUsers(value, statusFilter);
        }, 250);
    };

    const resetFilters = () => {
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
        setSearchInput('');
        setStatusFilter('all');
        navigateUsers('', 'all');
    };

    const activeBarIndex = hoveredBarIndex ?? pinnedBarIndex;
    const activePoint = activeBarIndex !== null ? trendPoints[activeBarIndex] : undefined;
    const activeCount = activeBarIndex !== null ? (seriesValues[activeBarIndex] ?? 0) : 0;

    const chartReadout = (() => {
        if (activePoint) {
            const unit = metric === 'signups' ? (activeCount === 1 ? 'signup' : 'signups') : activeCount === 1 ? 'user' : 'users';
            return `${formatShortDate(activePoint.date)} · ${fmt(activeCount)} ${unit}`;
        }
        if (seriesTotal > 0) {
            return `${fmt(seriesTotal)} in 14d · peak ${fmt(seriesMax)}`;
        }
        return '0 in 14d';
    })();

    const firstDateLabel = trendPoints[0] ? formatShortDate(trendPoints[0].date) : '';
    const midDateLabel = trendPoints[6]
        ? formatShortDate(trendPoints[6].date)
        : trendPoints.length > 2
          ? formatShortDate(trendPoints[Math.floor(trendPoints.length / 2)].date)
          : '';
    const lastDateLabel = trendPoints.length > 0 ? 'Today' : '';

    const trimmedSearch = searchInput.trim();
    const hasActiveFilters =
        trimmedSearch !== '' || (filters.search ?? '').trim() !== '' || statusFilter !== 'all' || filters.status !== 'all';

    const statusOptions: Array<{ key: AdminUserStatusFilter; label: string; count: number }> = [
        { key: 'all', label: 'All', count: kpis.total_users },
        { key: 'active_7d', label: 'Active 7d', count: kpis.active_7d },
        { key: 'pending', label: 'Pending', count: kpis.pending_count },
    ];

    const emptyCopy = (() => {
        if (trimmedSearch !== '') {
            const scopeNote =
                statusFilter === 'active_7d'
                    ? `No users active in the last 7 days matched "${trimmedSearch}".`
                    : statusFilter === 'pending'
                      ? `No pending accounts matched "${trimmedSearch}".`
                      : `No accounts matched "${trimmedSearch}". Try a different name or email.`;
            return { title: 'No matching users', description: scopeNote };
        }
        if (statusFilter === 'active_7d') {
            return {
                title: 'No active users in the last 7 days',
                description: 'Accounts with activity recorded over the past week will show up here.',
            };
        }
        if (statusFilter === 'pending') {
            return {
                title: 'No pending accounts',
                description: 'Every registered user has completed onboarding.',
            };
        }
        return {
            title: 'No users yet',
            description: 'New signups will appear here once accounts are created.',
        };
    })();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Quiet header */}
                <header className="min-w-0 space-y-0.5">
                    <p className="text-muted-foreground text-xs font-medium">{formattedTodayLabel()}</p>
                    <h1 className="pb-0.5 text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[32px]">Admin</h1>
                </header>

                {/* Band 1: Unified Telemetry Card */}
                <Card className="min-w-0 divide-y divide-border/50 overflow-hidden">
                    {/* Top KPI Strip */}
                    <div ref={kpiStripRef} className="relative grid grid-cols-2 lg:grid-cols-4" aria-label="Key metrics">
                        {/* Cell 1: Total users */}
                        <div className="min-w-0 p-4 sm:px-6 sm:py-5">
                            <p className="eyebrow-mono text-muted-foreground truncate">Total users</p>
                            <p className="tabular-num mt-2 text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                {fmt(kpis.total_users)}
                            </p>
                            <p className="text-muted-foreground tabular-num mt-2 truncate text-xs">
                                {kpis.pending_count > 0 ? `${fmt(kpis.pending_count)} pending` : 'All onboarded'}
                            </p>
                        </div>

                        {/* Cell 2: Signups · 7d (interactive toggle) */}
                        <button
                            ref={signupsTabRef}
                            type="button"
                            aria-pressed={metric === 'signups'}
                            aria-controls="admin-trend-panel"
                            onClick={() => handleMetricChange('signups')}
                            className="pressable min-w-0 border-l border-border/50 p-4 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--md-primary)] sm:px-6 sm:py-5 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/35"
                        >
                            <span className="flex items-center gap-1.5">
                                <span
                                    className={cn(
                                        'eyebrow-mono truncate transition-colors duration-150',
                                        metric === 'signups' ? 'text-foreground' : 'text-muted-foreground',
                                    )}
                                >
                                    Signups · 7d
                                </span>
                                {metric === 'signups' && (
                                    <span className="size-1.5 shrink-0 rounded-full bg-[var(--md-primary)]" aria-hidden="true" />
                                )}
                            </span>
                            <span className="tabular-num mt-2 block text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                +{fmt(kpis.signups_7d)}
                            </span>
                            <span className="text-muted-foreground tabular-num mt-2 block truncate text-xs">
                                +{fmt(kpis.signups_today)} today
                            </span>
                        </button>

                        {/* Cell 3: Active · 7d (interactive toggle) */}
                        <button
                            ref={activeTabRef}
                            type="button"
                            aria-pressed={metric === 'last_active'}
                            aria-controls="admin-trend-panel"
                            onClick={() => handleMetricChange('last_active')}
                            className="pressable min-w-0 border-t border-border/50 p-4 text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--md-primary)] sm:px-6 sm:py-5 lg:border-t-0 lg:border-l [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/35"
                        >
                            <span className="flex items-center gap-1.5">
                                <span
                                    className={cn(
                                        'eyebrow-mono truncate transition-colors duration-150',
                                        metric === 'last_active' ? 'text-foreground' : 'text-muted-foreground',
                                    )}
                                >
                                    Active · 7d
                                </span>
                                {metric === 'last_active' && (
                                    <span className="size-1.5 shrink-0 rounded-full bg-[var(--md-primary)]" aria-hidden="true" />
                                )}
                            </span>
                            <span className="tabular-num mt-2 block text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                {fmt(kpis.active_7d)}
                            </span>
                            <span className="text-muted-foreground tabular-num mt-2 block truncate text-xs">
                                {fmt(kpis.active_today)} today
                            </span>
                        </button>

                        {/* Cell 4: Onboarded */}
                        <div className="min-w-0 border-t border-l border-border/50 p-4 sm:px-6 sm:py-5 lg:border-t-0">
                            <p className="eyebrow-mono text-muted-foreground truncate">Onboarded</p>
                            <p className="tabular-num mt-2 text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                {kpis.total_users > 0 ? `${fmt(kpis.onboarded_rate_pct)}%` : '—'}
                            </p>
                            <p className="text-muted-foreground tabular-num mt-2 truncate text-xs">
                                {fmt(kpis.onboarded_count)} of {fmt(kpis.total_users)}
                            </p>
                        </div>

                        {/* Active bottom underline indicator */}
                        <span
                            ref={indicatorRef}
                            aria-hidden="true"
                            className="pointer-events-none absolute top-0 left-0 h-0.5 w-full origin-left bg-[var(--md-primary)] will-change-transform"
                            style={{ opacity: 0 }}
                        />
                    </div>

                    {/* Bottom 14-Day Switchable Bar Chart */}
                    <div id="admin-trend-panel" className="p-5 sm:px-6 sm:py-5">
                        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                            <span className="eyebrow-mono text-muted-foreground">
                                {metric === 'signups' ? 'Signups · last 14 days' : 'Last active · last 14 days'}
                            </span>
                            <span
                                className={cn(
                                    'tabular-num text-xs font-semibold',
                                    !activePoint && seriesTotal === 0 ? 'text-muted-foreground' : 'text-foreground',
                                )}
                            >
                                {chartReadout}
                            </span>
                        </div>

                        <div ref={plotContainerRef} className="relative h-[108px] sm:h-[120px]">
                            {/* Faint reference hairlines at 100% and 50% */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border/40"
                            >
                                {seriesMax > 0 && (
                                    <span className="tabular-num text-muted-foreground/70 absolute top-1 right-0 text-[10px] leading-none">
                                        {fmt(seriesMax)}
                                    </span>
                                )}
                            </div>
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border/40"
                            />

                            {/* 14-column interactive bars */}
                            <div className="relative z-10 grid h-full grid-cols-[repeat(14,minmax(0,1fr))] items-end gap-1.5 sm:gap-2">
                                {trendPoints.map((point, index) => {
                                    const count = seriesValues[index] ?? 0;
                                    const isDimmed = activeBarIndex !== null && activeBarIndex !== index;
                                    const isPinned = pinnedBarIndex === index;
                                    const unit =
                                        metric === 'signups'
                                            ? count === 1
                                                ? 'signup'
                                                : 'signups'
                                            : count === 1
                                              ? 'user'
                                              : 'users';

                                    return (
                                        <button
                                            key={point.date}
                                            type="button"
                                            aria-label={`${formatShortDate(point.date)}: ${fmt(count)} ${unit}`}
                                            aria-pressed={isPinned}
                                            onMouseEnter={() => setHoveredBarIndex(index)}
                                            onMouseLeave={() => setHoveredBarIndex((prev) => (prev === index ? null : prev))}
                                            onFocus={() => setHoveredBarIndex(index)}
                                            onBlur={() => setHoveredBarIndex((prev) => (prev === index ? null : prev))}
                                            onClick={() => setPinnedBarIndex((prev) => (prev === index ? null : index))}
                                            className="group relative flex h-full w-full flex-col justify-end rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-primary)]"
                                        >
                                            <span className="relative flex h-full w-full items-end">
                                                <span
                                                    aria-hidden="true"
                                                    className="surface-track absolute inset-x-0 bottom-0 h-[2px] w-full rounded-full"
                                                />
                                                <span
                                                    ref={(el) => {
                                                        barRefs.current[index] = el;
                                                    }}
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'block h-full w-full origin-bottom rounded-t-[5px] bg-[var(--md-primary)] transition-opacity duration-150 ease-[var(--ease-out)]',
                                                        isDimmed ? 'opacity-45' : 'opacity-100',
                                                    )}
                                                />
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Quiet all-zero overlay */}
                            {seriesTotal === 0 && (
                                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                                    <span className="bg-card/90 text-muted-foreground rounded-full px-3 py-1 text-xs">
                                        {metric === 'signups' ? 'No signups in the last 14 days' : 'No recent activity in the last 14 days'}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* X-axis (3 quiet labels) */}
                        {trendPoints.length > 0 && (
                            <div className="text-muted-foreground tabular-num mt-2 flex items-center justify-between text-[11px]">
                                <span>{firstDateLabel}</span>
                                <span>{midDateLabel}</span>
                                <span>{lastDateLabel}</span>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Band 2: Streamlined Users Table Card */}
                <Card className="min-w-0 overflow-hidden">
                    <div className="flex flex-col gap-3 p-5 pb-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <h2 className="sr-only">Users</h2>

                        <div
                            role="tablist"
                            aria-label="Filter users by status"
                            className="surface-tile inline-flex items-center gap-1 self-start rounded-full p-1"
                        >
                            {statusOptions.map((option) => {
                                const isActive = statusFilter === option.key;
                                return (
                                    <button
                                        key={option.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        onClick={() => handleStatusChange(option.key)}
                                        className={cn(
                                            'pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-primary)]',
                                            isActive
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                : 'text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground',
                                        )}
                                    >
                                        <span>{option.label}</span>
                                        <span className={cn('tabular-num text-[11px]', isActive ? 'opacity-80' : 'text-muted-foreground/80')}>
                                            {fmt(option.count)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <SearchInput
                            value={searchInput}
                            onValueChange={handleSearchChange}
                            placeholder="Search name or email…"
                            aria-label="Search users by name or email"
                            containerClassName="sm:w-64"
                        />
                    </div>

                    {recentUsers.length === 0 ? (
                        <div className="flex flex-col items-center gap-2.5 border-t border-border/50 px-5 py-12 text-center sm:px-6">
                            <span className="surface-tile flex size-10 items-center justify-center rounded-full">
                                <Users className="text-muted-foreground size-4.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 max-w-sm space-y-1">
                                <p className="text-sm font-semibold">{emptyCopy.title}</p>
                                <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                    {emptyCopy.description}
                                </p>
                            </div>
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="pressable mt-1 h-8 rounded-full px-3.5 text-xs"
                                    onClick={resetFilters}
                                >
                                    <X className="size-3.5" aria-hidden="true" />
                                    Reset filters
                                </Button>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* Desktop 5-column table */}
                            <div className="hidden overflow-x-auto md:block">
                                <table className="w-full border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="text-muted-foreground border-y border-border/50">
                                            <th className="eyebrow-mono py-2.5 pr-3 pl-6 font-medium">User</th>
                                            <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Status</th>
                                            <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Joined</th>
                                            <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Last active</th>
                                            <th className="eyebrow-mono py-2.5 pr-6 pl-3 text-right font-medium whitespace-nowrap">
                                                Progress
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/50">
                                        {recentUsers.map((user) => {
                                            const lastActive = describeLastActive(user.last_activity_date, todayStartMs);
                                            const joinedFull = formatFullDate(user.created_at);

                                            return (
                                                <tr
                                                    key={user.id}
                                                    className="transition-colors duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/35"
                                                >
                                                    <td className="max-w-[20rem] min-w-0 py-3 pr-3 pl-6">
                                                        <p className="truncate leading-snug font-semibold" title={user.name}>
                                                            {user.name}
                                                        </p>
                                                        <p className="text-muted-foreground truncate text-xs leading-snug" title={user.email}>
                                                            {user.email}
                                                        </p>
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <UserStatusIndicator onboarded={user.onboarded} />
                                                    </td>
                                                    <td
                                                        className="text-muted-foreground tabular-num px-3 py-3 text-xs whitespace-nowrap"
                                                        title={joinedFull}
                                                    >
                                                        {formatShortDate(user.created_at)}
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'tabular-num px-3 py-3 text-xs whitespace-nowrap',
                                                            lastActive.isRecent ? 'text-foreground font-medium' : 'text-muted-foreground',
                                                        )}
                                                        title={lastActive.fullTitle}
                                                    >
                                                        {lastActive.label}
                                                    </td>
                                                    <td className="tabular-num py-3 pr-6 pl-3 text-right text-xs font-semibold whitespace-nowrap">
                                                        <span className="inline-flex items-center justify-end gap-1.5">
                                                            <span>Lv. {fmt(user.current_level)}</span>
                                                            {user.current_streak > 0 && (
                                                                <>
                                                                    <span className="text-muted-foreground font-normal" aria-hidden="true">
                                                                        ·
                                                                    </span>
                                                                    <span className="inline-flex items-center gap-0.5">
                                                                        <Flame
                                                                            className="size-3 text-[var(--md-primary)]"
                                                                            aria-hidden="true"
                                                                        />
                                                                        {fmt(user.current_streak)}d
                                                                    </span>
                                                                </>
                                                            )}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile compact 2-row list */}
                            <ul className="divide-y divide-border/50 border-t border-border/50 md:hidden">
                                {recentUsers.map((user) => {
                                    const lastActive = describeLastActive(user.last_activity_date, todayStartMs);
                                    const joinedFull = formatFullDate(user.created_at);

                                    return (
                                        <li key={user.id} className="space-y-2 px-5 py-3.5">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm leading-snug font-semibold" title={user.name}>
                                                        {user.name}
                                                    </p>
                                                    <p className="text-muted-foreground mt-0.5 text-xs leading-snug [overflow-wrap:anywhere]">
                                                        {user.email}
                                                    </p>
                                                </div>
                                                <UserStatusIndicator onboarded={user.onboarded} />
                                            </div>
                                            <div className="text-muted-foreground tabular-num flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                    <span title={joinedFull}>Joined {formatShortDate(user.created_at)}</span>
                                                    <span aria-hidden="true">·</span>
                                                    <span
                                                        className={cn(lastActive.isRecent && 'text-foreground font-medium')}
                                                        title={lastActive.fullTitle}
                                                    >
                                                        {lastActive.label === 'Never' ? 'Never active' : `Active ${lastActive.label}`}
                                                    </span>
                                                </div>
                                                <span className="text-foreground inline-flex items-center gap-1.5 font-semibold">
                                                    <span>Lv. {fmt(user.current_level)}</span>
                                                    {user.current_streak > 0 && (
                                                        <>
                                                            <span className="text-muted-foreground font-normal" aria-hidden="true">
                                                                ·
                                                            </span>
                                                            <span className="inline-flex items-center gap-0.5">
                                                                <Flame className="size-3 text-[var(--md-primary)]" aria-hidden="true" />
                                                                {fmt(user.current_streak)}d
                                                            </span>
                                                        </>
                                                    )}
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </Card>
            </div>
        </AppLayout>
    );
}

function UserStatusIndicator({ onboarded }: { onboarded: boolean }) {
    if (onboarded) {
        return (
            <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap">
                <span className="size-1.5 shrink-0 rounded-full bg-[var(--c-ok)]" aria-hidden="true" />
                Onboarded
            </span>
        );
    }

    return (
        <span className="surface-tile text-foreground inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--c-warn)]" aria-hidden="true" />
            Pending
        </span>
    );
}
