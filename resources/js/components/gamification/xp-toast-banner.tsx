import { ensureGsapEases, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { SPRING_GESTURE, SPRING_SETTLE } from '@/components/motion';
import { type FlashData, type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { AlertCircle, CheckCircle2, RotateCcw, Trophy, Undo2, X, Zap } from 'lucide-react';
import { AnimatePresence, motion, type PanInfo, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

export function XpToastBanner() {
    const { flash } = usePage<SharedData>().props;
    const [dismissedFlash, setDismissedFlash] = useState<FlashData | null>(null);
    const reduce = useReducedMotion();

    const xpAwarded = Boolean(flash?.xp?.awarded && flash.xp.xp > 0);
    const xpRevoked = Boolean(flash?.xp && flash.xp.xp < 0);
    const leveledUp = Boolean(xpAwarded && flash?.xp?.leveled_up);
    const hasSuccess = Boolean(flash?.success);
    const hasUndo = Boolean(flash?.undo?.url);
    const hasError = Boolean(flash?.error);
    const hasContent = xpAwarded || xpRevoked || hasSuccess || hasUndo || hasError;
    const isVisible = hasContent && dismissedFlash !== flash;
    const undoBarRef = useRef<HTMLSpanElement | null>(null);

    useIsomorphicLayoutEffect(() => {
        if (!isVisible || !hasUndo) return;
        const bar = undoBarRef.current;
        if (!bar) return;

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
                    gsap.set(bar, { scaleX: 1, opacity: 0.45, transformOrigin: 'left center' });
                    return;
                }

                gsap.fromTo(
                    bar,
                    { scaleX: 1, opacity: 1, transformOrigin: 'left center' },
                    {
                        scaleX: 0,
                        duration: 7,
                        ease: 'none',
                        onComplete: () => {
                            gsap.set(bar, { opacity: 0, clearProps: 'transform' });
                        },
                    },
                );
            },
            bar,
        );

        return () => mm.revert();
    }, [flash, hasUndo, isVisible]);

    useEffect(() => {
        if (!isVisible) return;

        const durationMs = hasUndo ? 7000 : leveledUp ? 6500 : hasError ? 6000 : xpAwarded ? 4500 : 4000;
        const timeoutId = window.setTimeout(() => {
            setDismissedFlash(flash);
        }, durationMs);

        return () => window.clearTimeout(timeoutId);
    }, [flash, hasError, hasUndo, isVisible, leveledUp, xpAwarded]);

    const handleUndo = () => {
        if (!flash?.undo?.url) return;
        setDismissedFlash(flash);
        router.post(flash.undo.url, {}, { preserveScroll: true });
    };

    const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        if (Math.abs(info.offset.x) > 72 || info.offset.y < -36 || Math.abs(info.velocity.x) > 320 || info.velocity.y < -260) {
            setDismissedFlash(flash);
        }
    };

    const toastMotion = reduce
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
        : {
              initial: { opacity: 0, y: -14, scale: 0.95 },
              animate: { opacity: 1, y: 0, scale: 1 },
              exit: { opacity: 0, y: -10, scale: 0.96 },
              transition: leveledUp ? SPRING_GESTURE : SPRING_SETTLE,
          };

    return (
        <div
            className="pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-50 flex flex-col items-stretch gap-2 sm:right-4 sm:left-auto sm:w-auto sm:max-w-md"
            role="status"
            aria-live="polite"
        >
            <AnimatePresence>
                {isVisible && (xpAwarded || xpRevoked || hasSuccess || hasUndo) && (
                    <motion.div
                        key="status-toast"
                        {...toastMotion}
                        drag={reduce ? false : 'x'}
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.45}
                        onDragEnd={handleDragEnd}
                        className="apple-material pointer-events-auto relative flex items-center justify-between gap-3 overflow-hidden rounded-full border px-4 py-2.5 text-sm shadow-lg"
                        style={
                            leveledUp
                                ? {
                                      backgroundColor: 'var(--md-primary-container)',
                                      color: 'var(--md-on-primary-container)',
                                      borderColor: 'var(--md-primary)',
                                  }
                                : undefined
                        }
                    >
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            {xpAwarded && flash.xp ? (
                                <>
                                    {leveledUp ? (
                                        <Trophy className="size-4.5 shrink-0" style={{ color: 'var(--md-primary)' }} />
                                    ) : (
                                        <Zap className="size-4 shrink-0" style={{ color: 'var(--md-primary)' }} />
                                    )}
                                    <span className="font-semibold tracking-tight">
                                        {leveledUp ? `Level ${flash.xp.level} reached!` : 'XP earned'}
                                    </span>
                                    <span
                                        className="tabular-num rounded-full px-2.5 py-0.5 text-xs font-bold"
                                        style={{
                                            backgroundColor: 'var(--md-primary)',
                                            color: 'var(--md-on-primary)',
                                        }}
                                    >
                                        +{flash.xp.xp} XP
                                    </span>
                                    {flash.success && <span className="text-muted-foreground text-xs">{flash.success}</span>}
                                </>
                            ) : xpRevoked && flash.xp ? (
                                <>
                                    <RotateCcw className="size-4 shrink-0" style={{ color: 'var(--c-warn)' }} />
                                    <span className="font-semibold">XP reversed</span>
                                    <span
                                        className="tabular-num rounded-full px-2.5 py-0.5 text-xs font-bold"
                                        style={{ backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' }}
                                    >
                                        {flash.xp.xp} XP
                                    </span>
                                    {flash.success && <span className="text-muted-foreground text-xs">{flash.success}</span>}
                                </>
                            ) : flash.success ? (
                                <>
                                    <CheckCircle2 className="size-4 shrink-0" style={{ color: 'var(--c-ok)' }} />
                                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{flash.success}</span>
                                </>
                            ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                            {hasUndo && flash.undo && (
                                <button
                                    type="button"
                                    onClick={handleUndo}
                                    className="pressable inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground transition-[transform,opacity] duration-150 ease-[var(--ease-out)]"
                                >
                                    <Undo2 className="size-3 shrink-0" />
                                    {flash.undo.label || 'Undo'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setDismissedFlash(flash)}
                                className="pressable flex size-7 shrink-0 items-center justify-center rounded-full opacity-70 hover:opacity-100"
                                aria-label="Dismiss notification"
                            >
                                <X className="size-3.5" />
                            </button>
                        </div>

                        {hasUndo && (
                            <span
                                ref={undoBarRef}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] origin-left"
                                style={{
                                    backgroundColor: leveledUp
                                        ? 'var(--md-primary)'
                                        : 'color-mix(in srgb, var(--md-primary) 75%, transparent)',
                                }}
                            />
                        )}
                    </motion.div>
                )}

                {isVisible && hasError && (
                    <motion.div
                        key="error-toast"
                        role="alert"
                        {...toastMotion}
                        className="pointer-events-auto flex items-center justify-between gap-3 rounded-full border px-4 py-2.5 text-sm shadow-lg"
                        style={{
                            backgroundColor: 'var(--md-error-container)',
                            color: 'var(--md-on-error-container)',
                            borderColor: 'var(--md-error)',
                        }}
                    >
                        <div className="flex items-center gap-2.5">
                            <AlertCircle className="size-4 shrink-0" />
                            <span className="font-medium">{flash.error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setDismissedFlash(flash)}
                            className="pressable flex size-7 shrink-0 items-center justify-center rounded-full opacity-70 hover:opacity-100"
                            aria-label="Dismiss error notification"
                        >
                            <X className="size-3.5" />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
