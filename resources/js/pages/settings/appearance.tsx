import AppearanceTabs from '@/components/appearance-tabs';
import { CollapsibleReveal } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import {
    extractSeedsFromImageFile,
    getTonalPalettes,
    SCHEME_VARIANTS,
    type ThemeContrast,
    WALLPAPER_PRESETS,
} from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import { Check, ChevronDown, Contrast, ImagePlus, RotateCcw, Sparkles, SunMoon } from 'lucide-react';
import { type ChangeEvent, useMemo, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance',
        href: '/settings/appearance',
    },
];

const CONTRAST_OPTIONS: { value: ThemeContrast; label: string }[] = [
    { value: 0, label: 'Standard' },
    { value: 0.5, label: 'Medium' },
    { value: 1, label: 'High' },
];

const PREVIEW_SEGMENTS = 6;
const PREVIEW_ACTIVE_SEGMENTS = 4;

export default function Appearance() {
    const { isDark, theme, updateTheme, resetTheme } = useAppearance();
    const [uploadedSeeds, setUploadedSeeds] = useState<string[]>([]);
    const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);

    const palettes = useMemo(() => getTonalPalettes(theme.seed, theme.variant, isDark), [theme.seed, theme.variant, isDark]);

    const handleWallpaperUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            const { seeds, previewUrl } = await extractSeedsFromImageFile(file);
            setUploadedPreview(previewUrl);
            setUploadedSeeds(seeds);
            if (seeds[0]) {
                updateTheme({ seed: seeds[0], presetId: null });
            }
        } catch {
            // Keep current theme if file fails to decode
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Appearance" />

            <SettingsLayout>
                <div className="space-y-5">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                            <div className="min-w-0">
                                <p className="eyebrow-mono text-muted-foreground">Display</p>
                                <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Theme &amp; readability</CardTitle>
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="pressable h-8 shrink-0 rounded-full px-3 text-xs"
                                onClick={resetTheme}
                            >
                                <RotateCcw className="size-3.5" />
                                Reset
                            </Button>
                        </CardHeader>
                        <CardContent className="divide-y divide-border/45">
                            <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'var(--md-primary-container)',
                                            color: 'var(--md-on-primary-container)',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <SunMoon className="size-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold leading-tight tracking-[-0.01em]">Color mode</p>
                                        <p className="text-muted-foreground mt-0.5 text-xs [overflow-wrap:anywhere]">
                                            Match system appearance or lock light/dark
                                        </p>
                                    </div>
                                </div>
                                <AppearanceTabs className="max-w-full flex-wrap sm:shrink-0" />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'var(--md-secondary-container)',
                                            color: 'var(--md-on-secondary-container)',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <Contrast className="size-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p id="contrast-label" className="text-sm font-semibold leading-tight tracking-[-0.01em]">
                                            Contrast
                                        </p>
                                        <p className="text-muted-foreground mt-0.5 text-xs [overflow-wrap:anywhere]">
                                            Boost edge and text separation
                                        </p>
                                    </div>
                                </div>
                                <div
                                    role="radiogroup"
                                    aria-labelledby="contrast-label"
                                    className="surface-track grid w-full grid-cols-3 gap-1 rounded-full p-1 sm:inline-flex sm:w-auto sm:shrink-0"
                                >
                                    {CONTRAST_OPTIONS.map((option) => {
                                        const active = theme.contrast === option.value;
                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                role="radio"
                                                aria-checked={active}
                                                onClick={() => updateTheme({ contrast: option.value })}
                                                className={cn(
                                                    'pressable min-w-0 justify-center rounded-full px-2 py-1 text-center text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3',
                                                    active
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {option.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                        style={{
                                            backgroundColor: 'var(--md-tertiary-container)',
                                            color: 'var(--md-on-tertiary-container)',
                                        }}
                                        aria-hidden="true"
                                    >
                                        <Sparkles className="size-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p id="harmonize-label" className="text-sm font-semibold leading-tight tracking-[-0.01em]">
                                            Harmonize subject colors
                                        </p>
                                        <p className="text-muted-foreground mt-0.5 text-xs [overflow-wrap:anywhere]">
                                            Gently shift subject accents toward your active seed
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={theme.harmonize}
                                    aria-labelledby="harmonize-label"
                                    onClick={() => updateTheme({ harmonize: !theme.harmonize })}
                                    className={cn(
                                        'pressable relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-[background-color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                                        theme.harmonize ? 'bg-primary' : 'surface-track',
                                    )}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'pointer-events-none block size-5 rounded-full shadow-xs transition-transform duration-150 ease-[var(--ease-out)]',
                                            theme.harmonize
                                                ? 'translate-x-5 bg-primary-foreground'
                                                : 'translate-x-0 bg-foreground/75',
                                        )}
                                    />
                                </button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="eyebrow-mono text-muted-foreground">Material You</p>
                                    <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">
                                        Wallpaper &amp; seed color
                                    </CardTitle>
                                </div>
                                <span
                                    className="eyebrow-mono tabular-num shrink-0 rounded-full px-2.5 py-1 font-semibold"
                                    style={{
                                        backgroundColor: 'var(--md-primary-container)',
                                        color: 'var(--md-on-primary-container)',
                                    }}
                                >
                                    {theme.seed.toUpperCase()} · {theme.variant}
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="hero-material rounded-2xl p-4">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="eyebrow-mono opacity-75">Live preview</p>
                                        <p className="mt-0.5 text-lg font-semibold leading-tight tracking-[-0.02em]">Good morning</p>
                                    </div>
                                    <span className="tabular-num shrink-0 rounded-full bg-current/15 px-2.5 py-0.5 text-[11px] font-semibold">
                                        +{(45).toLocaleString()} XP
                                    </span>
                                </div>
                                <div className="mt-3.5 grid grid-cols-6 gap-1.5" aria-hidden="true">
                                    {Array.from({ length: PREVIEW_SEGMENTS }).map((_, index) => (
                                        <span
                                            key={index}
                                            className={cn(
                                                'h-1.5 rounded-full transition-[background-color,opacity] duration-150 ease-[var(--ease-out)]',
                                                index < PREVIEW_ACTIVE_SEGMENTS ? 'bg-current' : 'bg-current/20',
                                            )}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                                {WALLPAPER_PRESETS.map((preset) => {
                                    const active = theme.presetId === preset.id;
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => updateTheme({ seed: preset.seed, presetId: preset.id })}
                                            className={cn(
                                                'pressable relative h-18 overflow-hidden rounded-2xl border-2 text-left transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                                                active ? 'border-primary ring-2 ring-primary/30' : 'border-transparent',
                                            )}
                                            style={{ background: preset.gradient }}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-0"
                                                style={{
                                                    background:
                                                        'linear-gradient(to top, rgba(0,0,0,0.52), rgba(0,0,0,0.08) 55%, transparent)',
                                                }}
                                            />
                                            {active && (
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-white text-black shadow-xs"
                                                >
                                                    <Check className="size-3 stroke-[2.75]" />
                                                </span>
                                            )}
                                            <span
                                                title={preset.name}
                                                className="absolute right-2.5 bottom-2 left-2.5 truncate text-xs font-semibold text-white"
                                            >
                                                {preset.name}
                                            </span>
                                        </button>
                                    );
                                })}

                                <label
                                    className={cn(
                                        'pressable relative flex h-18 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-2 border-dashed text-xs font-medium transition-[transform,border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
                                        uploadedPreview && theme.presetId === null ? 'border-primary' : 'border-border text-muted-foreground',
                                    )}
                                >
                                    {uploadedPreview ? (
                                        <>
                                            <img src={uploadedPreview} alt="Uploaded wallpaper" className="absolute inset-0 size-full object-cover" />
                                            <span className="relative z-10 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                                                Uploaded
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <ImagePlus className="size-4" />
                                            <span>Upload image</span>
                                        </>
                                    )}
                                    <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="sr-only" />
                                </label>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <label className="surface-tile pressable inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                                    <span className="size-4 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: theme.seed }} />
                                    <span>Custom seed</span>
                                    <input
                                        type="color"
                                        value={theme.seed}
                                        onChange={(e) => updateTheme({ seed: e.target.value, presetId: null })}
                                        className="sr-only"
                                    />
                                </label>

                                {uploadedSeeds.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-muted-foreground text-xs">Extracted:</span>
                                        {uploadedSeeds.map((seed) => (
                                            <button
                                                key={seed}
                                                type="button"
                                                title={seed.toUpperCase()}
                                                onClick={() => updateTheme({ seed, presetId: null })}
                                                aria-label={`Use extracted seed ${seed}`}
                                                className={cn(
                                                    'pressable size-7 shrink-0 rounded-full border-2 transition-[transform,border-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                                                    theme.seed.toLowerCase() === seed.toLowerCase()
                                                        ? 'border-foreground scale-105'
                                                        : 'border-transparent',
                                                )}
                                                style={{ backgroundColor: seed }}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <p className="eyebrow-mono text-muted-foreground">Scheme variant</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {SCHEME_VARIANTS.map((variant) => {
                                        const active = theme.variant === variant.id;
                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => updateTheme({ variant: variant.id })}
                                                className={cn(
                                                    'pressable rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                    active
                                                        ? 'bg-primary text-primary-foreground'
                                                        : 'surface-tile text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {variant.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <button
                            type="button"
                            aria-expanded={paletteOpen}
                            aria-controls="hct-tonal-palettes"
                            onClick={() => setPaletteOpen((open) => !open)}
                            className="flex w-full items-center justify-between gap-3 rounded-[24px] p-5 text-left transition-[background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:p-6"
                        >
                            <div className="min-w-0">
                                <p className="eyebrow-mono text-muted-foreground">HCT system</p>
                                <p className="mt-0.5 text-[15px] font-semibold leading-snug tracking-[-0.015em]">
                                    Generated tonal palettes
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                                <span className="hidden items-center gap-1 min-[360px]:flex" aria-hidden="true">
                                    {palettes.slice(0, 5).map((row) => {
                                        const middle = row.tones[Math.floor(row.tones.length / 2)] ?? row.tones[0];
                                        return (
                                            <span
                                                key={row.name}
                                                title={middle ? `${row.name} ${middle.tone}: ${middle.hex}` : row.name}
                                                className="size-3 rounded-full ring-1 ring-border/50 ring-inset"
                                                style={{ backgroundColor: middle?.hex }}
                                            />
                                        );
                                    })}
                                </span>
                                <ChevronDown
                                    className={cn(
                                        'text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-[var(--ease-out)]',
                                        paletteOpen && 'rotate-180',
                                    )}
                                    aria-hidden="true"
                                />
                            </div>
                        </button>
                        <CollapsibleReveal open={paletteOpen}>
                            <CardContent id="hct-tonal-palettes" className="pt-0">
                                <div className="overflow-x-auto pb-1">
                                    <div className="min-w-[380px] space-y-2.5 sm:space-y-2">
                                        {palettes.map((row) => (
                                            <div
                                                key={row.name}
                                                className="grid grid-cols-[96px_1fr] items-center gap-2"
                                            >
                                                <span title={row.name} className="truncate text-xs font-semibold">
                                                    {row.name}
                                                </span>
                                                <div className="grid grid-cols-13 gap-1">
                                                    {row.tones.map(({ tone, hex }) => (
                                                        <span
                                                            key={tone}
                                                            title={`${row.name} ${tone}: ${hex}`}
                                                            className="flex h-6 items-center justify-center rounded-[6px] font-mono text-[9px] tabular-num"
                                                            style={{
                                                                backgroundColor: hex,
                                                                color: tone < 50 ? '#ffffff' : '#000000',
                                                                boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--border) 45%, transparent)',
                                                            }}
                                                        >
                                                            {tone}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </CardContent>
                        </CollapsibleReveal>
                    </Card>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
