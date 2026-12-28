import { type MascotMode } from '@/components/auth/pancake-auth-mascot';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Eye, EyeOff, LoaderCircle, Lock, Mail } from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

type LoginForm = {
    email: string;
    password: string;
    remember: boolean;
};

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

const THROTTLE_RE = /\bin\s+(\d+)\s+seconds?\b/i;

function formatCountdown(seconds: number): string {
    if (seconds < 60) {
        return `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
    }
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const [showPassword, setShowPassword] = useState(false);
    const [mascotMode, setMascotMode] = useState<MascotMode>('idle');
    const [errorTick, setErrorTick] = useState(0);
    const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
    const [lockoutRemaining, setLockoutRemaining] = useState(0);
    const passwordFocusedRef = useRef(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: true,
    });

    const clearErrorsRef = useRef(clearErrors);
    useEffect(() => {
        clearErrorsRef.current = clearErrors;
    }, [clearErrors]);

    const hasError = Boolean(errors.email || errors.password);
    useEffect(() => {
        if (hasError) {
            setErrorTick((n) => n + 1);
            setMascotMode('idle');
        }
    }, [hasError, errors.email, errors.password]);

    useEffect(() => {
        if (lockoutUntil === null) return;

        const tick = () => {
            const left = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
            setLockoutRemaining(left);
            if (left === 0) {
                setLockoutUntil(null);
                clearErrorsRef.current('email');
            }
        };

        tick();
        const id = window.setInterval(tick, 1000);
        return () => window.clearInterval(id);
    }, [lockoutUntil]);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        if (lockoutRemaining > 0) return;

        post(route('login'), {
            onError: (errs) => {
                const match = errs.email?.match(THROTTLE_RE);
                if (match) {
                    const secs = Number(match[1]);
                    if (secs > 0) {
                        setLockoutUntil(Date.now() + secs * 1000);
                        setLockoutRemaining(secs);
                    }
                }
            },
            onFinish: () => reset('password'),
        });
    };

    const emailError =
        lockoutRemaining > 0 && errors.email
            ? errors.email.replace(THROTTLE_RE, `in ${formatCountdown(lockoutRemaining)}`)
            : errors.email;

    const handleTogglePassword = () => {
        setShowPassword((prev) => {
            const next = !prev;
            if (passwordFocusedRef.current) {
                setMascotMode(next ? 'peek' : 'cover');
            }
            return next;
        });
    };

    return (
        <AuthLayout
            eyebrow="Welcome back"
            title="Sign in"
            mascotMode={mascotMode}
            mascotLookProgress={Math.min(1, data.email.length / 26)}
            mascotErrorTick={errorTick}
        >
            <Head title="Log in" />

            {status && (
                <div
                    className="mb-4 rounded-2xl px-3.5 py-2.5 text-center text-xs font-semibold"
                    style={{ backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }}
                >
                    {status}
                </div>
            )}

            <form className="flex flex-col gap-3.5" onSubmit={submit}>
                <div className="grid gap-1.5">
                    <Label htmlFor="email" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Email
                    </Label>
                    <div className="group relative">
                        <Mail className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="email"
                            type="email"
                            inputMode="email"
                            autoCapitalize="none"
                            autoCorrect="off"
                            enterKeyHint="next"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="email"
                            value={data.email}
                            onFocus={() => {
                                passwordFocusedRef.current = false;
                                setMascotMode('email');
                            }}
                            onBlur={() => setMascotMode('idle')}
                            onChange={(e) => {
                                setData('email', e.target.value);
                                if (lockoutUntil !== null) {
                                    setLockoutUntil(null);
                                    setLockoutRemaining(0);
                                    clearErrors('email');
                                }
                            }}
                            placeholder="you@example.com"
                            className="bg-muted/40 h-11 rounded-2xl pl-10"
                        />
                    </div>
                    <InputError message={emailError} className="tabular-nums" />
                </div>

                <div className="grid gap-1.5">
                    <Label htmlFor="password" className="text-muted-foreground pl-0.5 text-[11.5px] font-semibold">
                        Password
                    </Label>
                    <div className="group relative">
                        <Lock className="text-muted-foreground/70 group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors duration-150" />
                        <Input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            enterKeyHint="go"
                            required
                            tabIndex={2}
                            autoComplete="current-password"
                            value={data.password}
                            onFocus={() => {
                                passwordFocusedRef.current = true;
                                setMascotMode(showPassword ? 'peek' : 'cover');
                            }}
                            onBlur={() => {
                                passwordFocusedRef.current = false;
                                setMascotMode('idle');
                            }}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="Enter your password"
                            className="bg-muted/40 h-11 rounded-2xl pr-10 pl-10"
                        />
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleTogglePassword}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="pressable text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                        >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                    <InputError message={errors.password} />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="remember"
                            name="remember"
                            tabIndex={3}
                            checked={data.remember}
                            onCheckedChange={(checked) => setData('remember', checked === true)}
                        />
                        <Label htmlFor="remember" className="text-muted-foreground cursor-pointer text-xs font-medium">
                            Keep me signed in
                        </Label>
                    </div>
                    {canResetPassword && (
                        <Link
                            href={route('password.request')}
                            tabIndex={5}
                            className="text-primary text-xs font-semibold hover:underline"
                        >
                            Forgot password?
                        </Link>
                    )}
                </div>

                <Button
                    type="submit"
                    className="pressable mt-1.5 h-11.5 w-full rounded-full font-bold tabular-nums"
                    tabIndex={4}
                    disabled={processing || lockoutRemaining > 0}
                >
                    {processing ? <LoaderCircle className="size-4 animate-spin" /> : null}
                    {lockoutRemaining > 0 ? `Try again in ${formatCountdown(lockoutRemaining)}` : 'Sign in'}
                </Button>

                <p className="text-muted-foreground pt-1 text-center text-xs">
                    Don&apos;t have an account?{' '}
                    <Link href={route('register')} prefetch className="text-primary font-bold hover:underline">
                        Sign up
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
}
