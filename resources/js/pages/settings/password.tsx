import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { Check, Eye, EyeOff, KeyRound } from 'lucide-react';
import { type FormEventHandler, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Password settings',
        href: '/settings/password',
    },
];

export default function Password() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const passwordsMatch = data.password === data.password_confirmation;

    const updatePassword: FormEventHandler = (e) => {
        e.preventDefault();

        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errors) => {
                if (errors.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current?.focus();
                }

                if (errors.current_password) {
                    reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Password settings" />

            <SettingsLayout>
                <Card>
                    <CardHeader className="pb-4">
                        <div className="flex items-start gap-3">
                            <div
                                className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl"
                                style={{
                                    backgroundColor: 'color-mix(in srgb, var(--md-primary) 14%, transparent)',
                                    color: 'var(--md-primary)',
                                }}
                                aria-hidden="true"
                            >
                                <KeyRound className="size-4" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                                <p className="eyebrow-mono text-muted-foreground">Security</p>
                                <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Update password</CardTitle>
                                <CardDescription className="text-xs [overflow-wrap:anywhere]">
                                    Use at least 8 characters with a mix of letters and numbers.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={updatePassword} className="space-y-5">
                            <div className="max-w-xl space-y-4">
                                <div className="min-w-0 space-y-1.5">
                                    <Label htmlFor="current_password">Current password</Label>

                                    <div className="relative">
                                        <Input
                                            id="current_password"
                                            ref={currentPasswordInput}
                                            value={data.current_password}
                                            onChange={(e) => setData('current_password', e.target.value)}
                                            type={showCurrent ? 'text' : 'password'}
                                            className="block w-full pr-10"
                                            autoComplete="current-password"
                                            placeholder="Current password"
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                                            aria-pressed={showCurrent}
                                            onClick={() => setShowCurrent((prev) => !prev)}
                                            className="pressable text-muted-foreground hover:text-foreground absolute inset-y-0 right-1.5 my-auto flex size-7 items-center justify-center rounded-lg transition-[color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>

                                    <InputError message={errors.current_password} />
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <Label htmlFor="password">New password</Label>

                                    <div className="relative">
                                        <Input
                                            id="password"
                                            ref={passwordInput}
                                            value={data.password}
                                            onChange={(e) => setData('password', e.target.value)}
                                            type={showNew ? 'text' : 'password'}
                                            className="block w-full pr-10"
                                            autoComplete="new-password"
                                            placeholder="New password"
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            aria-label={showNew ? 'Hide new password' : 'Show new password'}
                                            aria-pressed={showNew}
                                            onClick={() => setShowNew((prev) => !prev)}
                                            className="pressable text-muted-foreground hover:text-foreground absolute inset-y-0 right-1.5 my-auto flex size-7 items-center justify-center rounded-lg transition-[color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>

                                    <InputError message={errors.password} />
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <Label htmlFor="password_confirmation">Confirm password</Label>

                                    <div className="relative">
                                        <Input
                                            id="password_confirmation"
                                            value={data.password_confirmation}
                                            onChange={(e) => setData('password_confirmation', e.target.value)}
                                            type={showConfirm ? 'text' : 'password'}
                                            className="block w-full pr-10"
                                            autoComplete="new-password"
                                            placeholder="Confirm password"
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                                            aria-pressed={showConfirm}
                                            onClick={() => setShowConfirm((prev) => !prev)}
                                            className="pressable text-muted-foreground hover:text-foreground absolute inset-y-0 right-1.5 my-auto flex size-7 items-center justify-center rounded-lg transition-[color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>

                                    <InputError message={errors.password_confirmation} />

                                    {data.password_confirmation.length > 0 && !errors.password_confirmation && (
                                        <p
                                            aria-live="polite"
                                            className="inline-flex items-center gap-1.5 text-xs font-medium"
                                            style={{ color: passwordsMatch ? 'var(--c-ok)' : 'var(--md-error)' }}
                                        >
                                            {passwordsMatch && <Check className="size-3.5 shrink-0" />}
                                            {passwordsMatch ? 'Passwords match' : "Passwords don't match yet"}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/45 pt-4">
                                <div aria-live="polite" className="flex min-h-7 min-w-0 items-center">
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-[opacity,transform] duration-[180ms] ease-[var(--ease-out)] ${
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
                                </div>

                                <Button type="submit" disabled={processing} className="pressable shrink-0 rounded-full px-5">
                                    Save password
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </SettingsLayout>
        </AppLayout>
    );
}
