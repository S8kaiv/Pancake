import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/search-input';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import {
    Activity,
    BookMarked,
    BrainCircuit,
    CheckCircle2,
    CheckSquare,
    ClipboardList,
    Database,
    FileText,
    Flame,
    Shield,
    Timer,
    UserPlus,
    Users,
    Wallet,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface AdminKpis {
    total_users: number;
    signups_today: number;
    signups_7d: number;
    active_today: number;
    active_7d: number;
    onboarded_count: number;
    onboarded_rate_pct: number;
}

interface AdminModuleAdoptionItem {
    key: string;
    label: string;
    distinct_users: number;
    total_count: number;
}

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
    moduleAdoption: AdminModuleAdoptionItem[];
    recentUsers: AdminRecentUser[];
    filters: {
        search: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Admin', href: '/admin' },
];

const MODULE_ICONS: Record<string, LucideIcon> = {
    subjects: BookMarked,
    assignments: ClipboardList,
    tasks: CheckSquare,
    study_sessions: Timer,
    notes: FileText,
    exercises: BrainCircuit,
    practice_cards: BrainCircuit,
    finance: Wallet,
    finance_entries: Wallet,
};

const fmt = (n: number): string => n.toLocaleString();

function clampPct(pct: number): number {
    if (!Number.isFinite(pct)) return 0;
    return Math.min(100, Math.max(0, Math.round(pct)));
}

function adoptionPct(distinctUsers: number, totalUsers: number): number {
    if (totalUsers <= 0) return 0;
    return clampPct((distinctUsers / totalUsers) * 100);
}

function formatDate(raw: string | null, fallback = '—'): string {
    if (!raw) return fallback;
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw.replace(' ', 'T');
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return raw;
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function resolveModuleIcon(key: string): LucideIcon {
    return MODULE_ICONS[key.toLowerCase()] ?? Database;
}

export default function AdminIndex({ kpis, moduleAdoption, recentUsers, filters }: AdminDashboardProps) {
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const searchTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const navigateSearch = (value: string) => {
        const trimmed = value.trim();
        router.get(route('admin.index'), trimmed ? { search: trimmed } : {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
        if (value.trim() === '') {
            navigateSearch('');
            return;
        }
        searchTimeoutRef.current = window.setTimeout(() => {
            navigateSearch(value);
        }, 250);
    };

    const clearSearch = () => {
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
        setSearchInput('');
        navigateSearch('');
    };

    const trimmedSearch = searchInput.trim();
    const hasActiveSearch = trimmedSearch !== '' || (filters.search ?? '').trim() !== '';
    const onboardedBarPct = clampPct(kpis.onboarded_rate_pct);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Compact header */}
                <header className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="truncate pb-0.5 text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[32px]">Admin</h1>
                        <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">Read-only usage overview</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--md-secondary-container)] px-3 py-1 text-xs font-semibold text-[var(--md-on-secondary-container)]">
                        <Shield className="size-3.5 shrink-0" aria-hidden="true" />
                        Private
                    </span>
                </header>

                {/* Top 4 KPI cards */}
                <section aria-label="Usage summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Card className="min-w-0">
                        <CardContent className="p-4 sm:p-5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="eyebrow-mono text-muted-foreground truncate">Total users</span>
                                <span className="surface-tile flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--md-primary)]">
                                    <Users className="size-4" aria-hidden="true" />
                                </span>
                            </div>
                            <p className="tabular-num mt-3 text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                {fmt(kpis.total_users)}
                            </p>
                            <p className="text-muted-foreground mt-2 truncate text-xs">Registered accounts</p>
                        </CardContent>
                    </Card>

                    <Card className="min-w-0">
                        <CardContent className="p-4 sm:p-5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="eyebrow-mono text-muted-foreground truncate">New signups</span>
                                <span className="surface-tile flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--md-primary)]">
                                    <UserPlus className="size-4" aria-hidden="true" />
                                </span>
                            </div>
                            <div className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                <p className="tabular-num text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                    +{fmt(kpis.signups_7d)}
                                </p>
                                <span className="text-muted-foreground text-xs font-medium">7d</span>
                            </div>
                            <p className="text-muted-foreground tabular-num mt-2 truncate text-xs">+{fmt(kpis.signups_today)} today</p>
                        </CardContent>
                    </Card>

                    <Card className="min-w-0">
                        <CardContent className="p-4 sm:p-5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="eyebrow-mono text-muted-foreground truncate">Active users</span>
                                <span className="surface-tile flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--c-ok)]">
                                    <Activity className="size-4" aria-hidden="true" />
                                </span>
                            </div>
                            <div className="mt-3 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                <p className="tabular-num text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                    {fmt(kpis.active_7d)}
                                </p>
                                <span className="text-muted-foreground text-xs font-medium">7d</span>
                            </div>
                            <p className="text-muted-foreground tabular-num mt-2 truncate text-xs">{fmt(kpis.active_today)} today</p>
                        </CardContent>
                    </Card>

                    <Card className="min-w-0">
                        <CardContent className="p-4 sm:p-5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="eyebrow-mono text-muted-foreground truncate">Onboarding</span>
                                <span className="surface-tile flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--c-ok)]">
                                    <CheckCircle2 className="size-4" aria-hidden="true" />
                                </span>
                            </div>
                            <p className="tabular-num mt-3 text-2xl leading-none font-bold tracking-[-0.03em] sm:text-[28px]">
                                {fmt(kpis.onboarded_rate_pct)}%
                            </p>
                            <div className="mt-2 space-y-1.5">
                                <div className="surface-track h-1.5 w-full overflow-hidden rounded-full" aria-hidden="true">
                                    <div
                                        className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                        style={{ width: `${onboardedBarPct}%`, backgroundColor: 'var(--c-ok)' }}
                                    />
                                </div>
                                <p className="text-muted-foreground tabular-num truncate text-xs">
                                    {fmt(kpis.onboarded_count)} of {fmt(kpis.total_users)} completed
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </section>

                {/* Module adoption */}
                <Card className="min-w-0 overflow-hidden">
                    <CardHeader className="pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <CardTitle className="text-base sm:text-lg">Module adoption</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none">
                                        {fmt(moduleAdoption.length)}
                                    </span>
                                </div>
                                <CardDescription className="mt-1">Distinct users and total records created across modules</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="px-0 pb-2 pt-0 sm:px-0 sm:pb-2">
                        {moduleAdoption.length === 0 ? (
                            <p className="text-muted-foreground px-5 pb-5 text-sm sm:px-6">No module data available yet.</p>
                        ) : (
                            <ul className="divide-y divide-border/50">
                                {moduleAdoption.map((item) => {
                                    const Icon = resolveModuleIcon(item.key);
                                    const pct = adoptionPct(item.distinct_users, kpis.total_users);

                                    return (
                                        <li
                                            key={item.key}
                                            className="flex flex-col gap-2.5 px-5 py-3.5 sm:grid sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-6"
                                        >
                                            <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <span className="surface-tile flex size-8 shrink-0 items-center justify-center rounded-xl text-[var(--md-primary)]">
                                                        <Icon className="size-4" aria-hidden="true" />
                                                    </span>
                                                    <span className="truncate text-sm font-semibold">{item.label}</span>
                                                </div>
                                                <span className="tabular-num shrink-0 text-xs font-semibold sm:hidden">{pct}%</span>
                                            </div>

                                            <div className="flex min-w-0 items-center gap-3">
                                                <div
                                                    className="surface-track h-2 min-w-0 flex-1 overflow-hidden rounded-full"
                                                    role="progressbar"
                                                    aria-label={`${item.label} adoption`}
                                                    aria-valuenow={pct}
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                >
                                                    <div
                                                        className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                                        style={{ width: `${pct}%`, backgroundColor: 'var(--md-primary)' }}
                                                    />
                                                </div>
                                                <span className="text-muted-foreground tabular-num hidden w-9 shrink-0 text-right text-xs font-semibold sm:inline">
                                                    {pct}%
                                                </span>
                                            </div>

                                            <div className="tabular-num flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 text-xs sm:w-44 sm:flex-col sm:items-end sm:justify-center">
                                                <span className="font-semibold text-foreground">
                                                    {fmt(item.distinct_users)} / {fmt(kpis.total_users)}{' '}
                                                    <span className="text-muted-foreground font-normal">users</span>
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {fmt(item.total_count)} {item.total_count === 1 ? 'record' : 'records'}
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </CardContent>
                </Card>

                {/* Recent users */}
                <Card className="min-w-0 overflow-hidden">
                    <CardHeader className="space-y-3 pb-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <CardTitle className="text-base sm:text-lg">Recent users</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none">
                                        {fmt(recentUsers.length)}
                                    </span>
                                </div>
                                <CardDescription className="mt-1">
                                    {hasActiveSearch ? 'Filtered matches from recent signups' : 'Latest 25 signups'}
                                </CardDescription>
                            </div>
                            <div className="flex w-full items-center gap-2 sm:w-auto">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search name or email…"
                                    aria-label="Search recent users by name or email"
                                    containerClassName="sm:w-72"
                                />
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="px-0 pb-2 pt-0 sm:px-0 sm:pb-2">
                        {recentUsers.length === 0 ? (
                            <div className="flex flex-col items-center gap-2.5 px-5 py-12 text-center sm:px-6">
                                <span className="surface-tile flex size-11 items-center justify-center rounded-full">
                                    <Users className="text-muted-foreground size-5" aria-hidden="true" />
                                </span>
                                <div className="min-w-0 max-w-sm space-y-1">
                                    <p className="text-sm font-semibold">
                                        {trimmedSearch ? 'No matching users' : 'No users yet'}
                                    </p>
                                    <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                        {trimmedSearch
                                            ? `No recent accounts matched "${trimmedSearch}". Try a different name or email.`
                                            : 'New signups will appear here once accounts are created.'}
                                    </p>
                                </div>
                                {hasActiveSearch && (
                                    <Button type="button" variant="secondary" size="sm" className="mt-1 h-8 rounded-full px-3.5 text-xs" onClick={clearSearch}>
                                        <X className="size-3.5" aria-hidden="true" />
                                        Clear search
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Desktop table */}
                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full border-collapse text-left text-sm">
                                        <thead>
                                            <tr className="border-y border-border/50 text-muted-foreground">
                                                <th className="eyebrow-mono py-2.5 pl-6 pr-3 font-medium">User</th>
                                                <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Joined</th>
                                                <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Onboarding</th>
                                                <th className="eyebrow-mono px-3 py-2.5 font-medium whitespace-nowrap">Last active</th>
                                                <th className="eyebrow-mono px-3 py-2.5 text-right font-medium whitespace-nowrap">Level</th>
                                                <th className="eyebrow-mono py-2.5 pl-3 pr-6 text-right font-medium whitespace-nowrap">Streak</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {recentUsers.map((user) => (
                                                <tr key={user.id} className="transition-colors hover:bg-muted/35">
                                                    <td className="max-w-[18rem] min-w-0 py-3 pl-6 pr-3">
                                                        <p className="truncate font-semibold leading-snug" title={user.name}>
                                                            {user.name}
                                                        </p>
                                                        <p
                                                            className="text-muted-foreground truncate text-xs leading-snug"
                                                            title={user.email}
                                                        >
                                                            {user.email}
                                                        </p>
                                                    </td>
                                                    <td className="text-muted-foreground tabular-num px-3 py-3 text-xs whitespace-nowrap">
                                                        {formatDate(user.created_at)}
                                                    </td>
                                                    <td className="px-3 py-3 whitespace-nowrap">
                                                        <OnboardingPill onboarded={user.onboarded} />
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'tabular-num px-3 py-3 text-xs whitespace-nowrap',
                                                            user.last_activity_date ? 'text-foreground' : 'text-muted-foreground',
                                                        )}
                                                    >
                                                        {formatDate(user.last_activity_date, 'Never')}
                                                    </td>
                                                    <td className="tabular-num px-3 py-3 text-right text-xs font-semibold whitespace-nowrap">
                                                        Lv. {fmt(user.current_level)}
                                                    </td>
                                                    <td className="tabular-num py-3 pl-3 pr-6 text-right text-xs font-semibold whitespace-nowrap">
                                                        <span className="inline-flex items-center justify-end gap-1">
                                                            {user.current_streak > 0 && (
                                                                <Flame className="size-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                                                            )}
                                                            {fmt(user.current_streak)}d
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile stacked rows */}
                                <ul className="divide-y divide-border/50 border-t border-border/50 md:hidden">
                                    {recentUsers.map((user) => (
                                        <li key={user.id} className="space-y-2 px-5 py-3.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold leading-snug" title={user.name}>
                                                        {user.name}
                                                    </p>
                                                    <p className="text-muted-foreground mt-0.5 text-xs leading-snug [overflow-wrap:anywhere]">
                                                        {user.email}
                                                    </p>
                                                </div>
                                                <OnboardingPill onboarded={user.onboarded} />
                                            </div>
                                            <div className="text-muted-foreground tabular-num flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                                <span>Joined {formatDate(user.created_at)}</span>
                                                <span aria-hidden="true">·</span>
                                                <span>Active {formatDate(user.last_activity_date, 'Never')}</span>
                                                <span aria-hidden="true">·</span>
                                                <span className="font-semibold text-foreground">Lv. {fmt(user.current_level)}</span>
                                                <span aria-hidden="true">·</span>
                                                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                                    {user.current_streak > 0 && (
                                                        <Flame className="size-3 text-[var(--md-primary)]" aria-hidden="true" />
                                                    )}
                                                    {fmt(user.current_streak)}d
                                                </span>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

function OnboardingPill({ onboarded }: { onboarded: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                !onboarded && 'surface-tile text-muted-foreground',
            )}
            style={
                onboarded
                    ? {
                          backgroundColor: 'var(--c-ok-ctr)',
                          color: 'var(--on-c-ok-ctr)',
                      }
                    : undefined
            }
        >
            {onboarded && <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />}
            {onboarded ? 'Onboarded' : 'Pending'}
        </span>
    );
}
