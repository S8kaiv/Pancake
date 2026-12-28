import DeleteUser from '@/components/delete-user';
import { CollapsibleReveal } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AlertCircle, ArrowRightLeft, Check, Coins, Download, LifeBuoy, Mail } from 'lucide-react';
import { type FormEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Profile settings',
        href: '/settings/profile',
    },
];

interface CurrencyRateBundle {
    base: string;
    rates: Record<string, number>;
    source: 'live' | 'fallback';
    as_of: string | null;
}

interface ProfileProps {
    mustVerifyEmail: boolean;
    status?: string;
    currencyRates?: CurrencyRateBundle;
    hasFinanceRecords?: boolean;
}

function formatRate(rate: number): string {
    if (rate >= 10) return rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (rate >= 1) return rate.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    return rate.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

export default function Profile({ mustVerifyEmail, status, currencyRates, hasFinanceRecords = false }: ProfileProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const currentCurrency = auth.user.currency_code ?? hub.finance.default_currency;

    const { data, setData, patch, reset, errors, processing, recentlySuccessful, isDirty } = useForm({
        name: auth.user.name,
        email: auth.user.email,
        current_password: '',
        currency_code: currentCurrency,
        convert_existing_amounts: true as boolean,
        daily_digest_enabled: auth.user.daily_digest_enabled ?? true,
    });

    const emailChanged = data.email.trim().toLowerCase() !== auth.user.email.trim().toLowerCase();
    const currencyChanged = data.currency_code !== currentCurrency;
    const previewRate = currencyChanged ? (currencyRates?.rates?.[data.currency_code] ?? null) : null;

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        patch(route('profile.update'), {
            preserveScroll: true,
            onSuccess: () => reset('current_password'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profile settings" />

            <SettingsLayout>
                <form onSubmit={submit} className="space-y-5">
                    <Card>
                        <CardHeader className="pb-4">
                            <p className="eyebrow-mono text-muted-foreground">Profile</p>
                            <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Personal information</CardTitle>
                            <CardDescription className="text-xs">How your name and email appear across Pancake.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="min-w-0 space-y-1.5">
                                    <Label htmlFor="name">Name</Label>

                                    <Input
                                        id="name"
                                        className="block w-full"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        required
                                        maxLength={255}
                                        autoComplete="name"
                                        placeholder="Full name"
                                    />

                                    <InputError message={errors.name} />
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <Label htmlFor="email">Email address</Label>

                                    <Input
                                        id="email"
                                        type="email"
                                        className="block w-full"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        required
                                        maxLength={255}
                                        autoComplete="username"
                                        placeholder="Email address"
                                    />

                                    <InputError message={errors.email} />
                                </div>
                            </div>

                            <CollapsibleReveal open={emailChanged} openDuration={0.22} closeDuration={0.18} className="mt-0!">
                                <div className="pt-4">
                                    <div className="surface-tile min-w-0 space-y-1.5 rounded-2xl p-4">
                                        <Label htmlFor="current_password">Current password</Label>
                                        <p className="text-muted-foreground text-xs leading-relaxed">
                                            Confirm your password to change your email address.
                                        </p>
                                        <Input
                                            id="current_password"
                                            type="password"
                                            className="block w-full sm:max-w-sm"
                                            value={data.current_password}
                                            onChange={(e) => setData('current_password', e.target.value)}
                                            required={emailChanged}
                                            autoComplete="current-password"
                                            placeholder="Current password"
                                        />
                                        <InputError message={errors.current_password} />
                                    </div>
                                </div>
                            </CollapsibleReveal>

                            {mustVerifyEmail && auth.user.email_verified_at === null && (
                                <div className="surface-tile flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs">
                                    <AlertCircle className="mt-0.5 size-4 shrink-0" style={{ color: 'var(--md-tertiary)' }} />
                                    <div className="min-w-0 space-y-1">
                                        <p className="text-muted-foreground leading-relaxed [overflow-wrap:anywhere]">
                                            Your email address is unverified.{' '}
                                            <Link
                                                href={route('verification.send')}
                                                method="post"
                                                as="button"
                                                className="pressable text-foreground font-semibold underline underline-offset-4"
                                            >
                                                Re-send verification email
                                            </Link>
                                        </p>

                                        {status === 'verification-link-sent' && (
                                            <p className="font-medium" style={{ color: 'var(--c-ok)' }}>
                                                A new verification link has been sent to your email address.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-4">
                            <p className="eyebrow-mono text-muted-foreground">Preferences</p>
                            <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Regional &amp; reminders</CardTitle>
                            <CardDescription className="text-xs">Currency display and morning focus summaries.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="divide-y divide-border/45">
                                <div className="py-3.5 first:pt-0">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <div
                                                className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                                style={{
                                                    backgroundColor: 'color-mix(in srgb, var(--md-primary) 14%, transparent)',
                                                    color: 'var(--md-primary)',
                                                }}
                                                aria-hidden="true"
                                            >
                                                <Coins className="size-4" />
                                            </div>
                                            <div className="min-w-0 space-y-0.5">
                                                <Label htmlFor="currency-code" className="text-sm font-medium">
                                                    Preferred currency
                                                </Label>
                                                <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                                    Used for wallets, budgets, and quick log.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="w-full shrink-0 sm:w-52">
                                            <Select value={data.currency_code} onValueChange={(value) => setData('currency_code', value)}>
                                                <SelectTrigger id="currency-code" className="h-9 w-full rounded-full text-xs">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {Object.entries(hub.finance.currencies).map(([code, label]) => (
                                                        <SelectItem key={code} value={code}>
                                                            {label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError message={errors.currency_code} className="mt-1.5" />
                                        </div>
                                    </div>

                                    <CollapsibleReveal open={currencyChanged} openDuration={0.22} closeDuration={0.18}>
                                        <div className="pt-3">
                                            <div className="surface-tile space-y-2.5 rounded-2xl p-3.5 text-xs">
                                                {previewRate !== null && (
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <span className="inline-flex items-center gap-1.5 font-semibold tabular-num [overflow-wrap:anywhere]">
                                                            <ArrowRightLeft className="text-primary size-3.5 shrink-0" />1 {currentCurrency} ≈{' '}
                                                            {formatRate(previewRate)} {data.currency_code}
                                                        </span>
                                                        <span className="text-muted-foreground text-[11px]">
                                                            {currencyRates?.source === 'live'
                                                                ? `Live rate${currencyRates.as_of ? ` · ${currencyRates.as_of}` : ''}`
                                                                : 'Estimated rate'}
                                                        </span>
                                                    </div>
                                                )}

                                                {hasFinanceRecords ? (
                                                    <div className="flex items-start gap-2.5">
                                                        <Checkbox
                                                            id="convert-existing-amounts"
                                                            checked={data.convert_existing_amounts}
                                                            onCheckedChange={(checked) => setData('convert_existing_amounts', checked === true)}
                                                            className="mt-0.5 shrink-0"
                                                        />
                                                        <div className="min-w-0 space-y-0.5">
                                                            <Label htmlFor="convert-existing-amounts" className="cursor-pointer text-xs font-semibold">
                                                                Convert existing wallets, transactions &amp; budgets
                                                            </Label>
                                                            <p className="text-muted-foreground text-[11px] leading-relaxed">
                                                                Uncheck to keep the same numbers and only switch the currency symbol.
                                                            </p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <p className="text-muted-foreground text-[11px]">
                                                        Your Money page will display balances and budgets in {data.currency_code}.
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </CollapsibleReveal>
                                </div>

                                <div className="py-3.5 last:pb-0">
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <div
                                                className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                                style={{
                                                    backgroundColor: 'color-mix(in srgb, var(--md-tertiary) 18%, transparent)',
                                                    color: 'var(--md-tertiary)',
                                                }}
                                                aria-hidden="true"
                                            >
                                                <Mail className="size-4" />
                                            </div>
                                            <div className="min-w-0 space-y-0.5">
                                                <Label htmlFor="daily-digest-enabled" className="cursor-pointer text-sm font-medium">
                                                    Daily morning digest
                                                </Label>
                                                <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                                    One calm summary when you have due items
                                                    {auth.user.timezone ? ` (${auth.user.timezone})` : ''}.
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            id="daily-digest-enabled"
                                            type="button"
                                            role="switch"
                                            aria-checked={data.daily_digest_enabled}
                                            onClick={() => setData('daily_digest_enabled', !data.daily_digest_enabled)}
                                            className={`pressable relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                                                data.daily_digest_enabled ? 'bg-primary' : 'surface-track'
                                            }`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`block size-5 rounded-full shadow-xs transition-transform duration-150 ease-[var(--ease-out)] ${
                                                    data.daily_digest_enabled ? 'translate-x-5 bg-primary-foreground' : 'translate-x-0 bg-foreground/75'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                    <InputError message={errors.daily_digest_enabled} className="mt-2" />
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/45 pt-4">
                                <div aria-live="polite" className="grid min-h-7 min-w-0 items-center">
                                    <span
                                        aria-hidden={!recentlySuccessful}
                                        className={`col-start-1 row-start-1 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-[opacity,transform] duration-180 ease-[var(--ease-out)] motion-reduce:translate-y-0 ${
                                            recentlySuccessful ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
                                        }`}
                                        style={{
                                            backgroundColor: 'var(--c-ok-ctr)',
                                            color: 'var(--on-c-ok-ctr)',
                                        }}
                                    >
                                        <Check className="size-3.5 shrink-0" />
                                        Saved
                                    </span>
                                    {!recentlySuccessful && isDirty && (
                                        <span className="text-muted-foreground col-start-1 row-start-1 inline-flex items-center gap-2 text-xs font-medium">
                                            <span className="bg-primary size-1.5 shrink-0 rounded-full" aria-hidden="true" />
                                            You have unsaved changes
                                        </span>
                                    )}
                                </div>

                                <Button type="submit" disabled={processing} className="pressable shrink-0 rounded-full px-5">
                                    Save changes
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>

                <Card>
                    <CardHeader className="pb-4">
                        <p className="eyebrow-mono text-muted-foreground">Data &amp; Help</p>
                        <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Export &amp; support</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="divide-y divide-border/45">
                            <div className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-start gap-3">
                                    <div
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-primary) 14%, transparent)',
                                            color: 'var(--md-primary)',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <Download className="size-4" />
                                    </div>
                                    <div className="min-w-0 space-y-0.5">
                                        <p className="text-sm font-medium">Export my data</p>
                                        <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                            Download a JSON copy of your subjects, tasks, notes, study sessions, and finance logs.
                                        </p>
                                    </div>
                                </div>

                                <Button
                                    asChild
                                    variant="secondary"
                                    size="sm"
                                    className="pressable ml-12 shrink-0 self-start rounded-full px-4 text-xs sm:ml-0 sm:self-center"
                                >
                                    <a href={route('profile.export')} download>
                                        Download JSON
                                    </a>
                                </Button>
                            </div>

                            <div className="flex flex-col gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-start gap-3">
                                    <div
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-tertiary) 18%, transparent)',
                                            color: 'var(--md-tertiary)',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <LifeBuoy className="size-4" />
                                    </div>
                                    <div className="min-w-0 space-y-0.5">
                                        <p className="text-sm font-medium">Support &amp; feedback</p>
                                        <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                            Spotted a bug or have an idea? Reach us directly without ticket portals.
                                        </p>
                                    </div>
                                </div>

                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="pressable ml-12 shrink-0 self-start rounded-full px-4 text-xs sm:ml-0 sm:self-center"
                                >
                                    <Link href={route('legal.support')}>Get support</Link>
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <DeleteUser />
            </SettingsLayout>
        </AppLayout>
    );
}
