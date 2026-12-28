import {
    argbFromHex,
    Blend,
    Hct,
    hexFromArgb,
    MaterialDynamicColors,
    QuantizerCelebi,
    SchemeContent,
    SchemeExpressive,
    SchemeFidelity,
    SchemeFruitSalad,
    SchemeMonochrome,
    SchemeNeutral,
    SchemeRainbow,
    SchemeTonalSpot,
    SchemeVibrant,
    Score,
    TonalPalette,
} from '@material/material-color-utilities';

export type SchemeVariant = 'tonal-spot' | 'vibrant' | 'expressive' | 'content' | 'fidelity' | 'fruit-salad' | 'rainbow' | 'neutral' | 'monochrome';

export type ThemeContrast = 0 | 0.5 | 1;

export interface MaterialThemeSettings {
    seed: string;
    variant: SchemeVariant;
    contrast: ThemeContrast;
    harmonize: boolean;
    presetId: string | null;
}

export interface WallpaperPreset {
    id: string;
    name: string;
    seed: string;
    gradient: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
    {
        id: 'strawberry-jam',
        name: 'Strawberry Jam',
        seed: '#D65A6A',
        gradient:
            'radial-gradient(circle at 25% 75%, #D65A6A, transparent 60%), radial-gradient(circle at 78% 20%, #FFDF8C, transparent 55%), linear-gradient(135deg, #FFF6E6, #F2A7B0)',
    },
    {
        id: 'peach-marmalade',
        name: 'Peach Marmalade',
        seed: '#D97852',
        gradient:
            'radial-gradient(circle at 25% 75%, #D97852, transparent 60%), radial-gradient(circle at 78% 20%, #FFE4A3, transparent 55%), linear-gradient(135deg, #FFF6EB, #F5B89E)',
    },
    {
        id: 'maple-butter',
        name: 'Maple Butter',
        seed: '#C7923E',
        gradient:
            'radial-gradient(circle at 25% 75%, #C7923E, transparent 60%), radial-gradient(circle at 78% 20%, #FFF0B3, transparent 55%), linear-gradient(135deg, #FFF8EC, #ECC98F)',
    },
    {
        id: 'matcha-latte',
        name: 'Matcha Latte',
        seed: '#5F8D5B',
        gradient:
            'radial-gradient(circle at 25% 75%, #5F8D5B, transparent 60%), radial-gradient(circle at 78% 20%, #E7F0C3, transparent 55%), linear-gradient(135deg, #F7FAF0, #B8D6AE)',
    },
    {
        id: 'mint-gelato',
        name: 'Mint Gelato',
        seed: '#4F9894',
        gradient:
            'radial-gradient(circle at 25% 75%, #4F9894, transparent 60%), radial-gradient(circle at 78% 20%, #D9F5EC, transparent 55%), linear-gradient(135deg, #F2FAF8, #A5DAD4)',
    },
    {
        id: 'blueberry-compote',
        name: 'Blueberry Compote',
        seed: '#5B73B8',
        gradient:
            'radial-gradient(circle at 25% 75%, #5B73B8, transparent 60%), radial-gradient(circle at 78% 20%, #E3D9FF, transparent 55%), linear-gradient(135deg, #F4F5FC, #B2C0EB)',
    },
    {
        id: 'taro-milk',
        name: 'Taro Milk',
        seed: '#8D68A8',
        gradient:
            'radial-gradient(circle at 25% 75%, #8D68A8, transparent 60%), radial-gradient(circle at 78% 20%, #F7DCEB, transparent 55%), linear-gradient(135deg, #FAF4FB, #CFB6E0)',
    },
];

export const SCHEME_VARIANTS: { id: SchemeVariant; label: string }[] = [
    { id: 'tonal-spot', label: 'Tonal spot' },
    { id: 'vibrant', label: 'Vibrant' },
    { id: 'expressive', label: 'Expressive' },
    { id: 'content', label: 'Content' },
    { id: 'fidelity', label: 'Fidelity' },
    { id: 'fruit-salad', label: 'Fruit salad' },
    { id: 'rainbow', label: 'Rainbow' },
    { id: 'neutral', label: 'Neutral' },
    { id: 'monochrome', label: 'Monochrome' },
];

export const DEFAULT_THEME_SETTINGS: MaterialThemeSettings = {
    seed: '#D65A6A',
    variant: 'tonal-spot',
    contrast: 0,
    harmonize: true,
    presetId: 'strawberry-jam',
};

const VARIANT_MAP = {
    'tonal-spot': SchemeTonalSpot,
    vibrant: SchemeVibrant,
    expressive: SchemeExpressive,
    content: SchemeContent,
    fidelity: SchemeFidelity,
    'fruit-salad': SchemeFruitSalad,
    rainbow: SchemeRainbow,
    neutral: SchemeNeutral,
    monochrome: SchemeMonochrome,
} as const;

function sanitizeHex(hex: string, fallback = DEFAULT_THEME_SETTINGS.seed): string {
    const clean = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
    if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
        return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
    return fallback;
}

function createScheme(seedHex: string, variant: SchemeVariant, isDark: boolean, contrast: ThemeContrast) {
    const SchemeClass = VARIANT_MAP[variant] ?? SchemeTonalSpot;
    return new SchemeClass(Hct.fromInt(argbFromHex(sanitizeHex(seedHex))), isDark, contrast);
}

export interface HarmonizedColorGroup {
    color: string;
    onColor: string;
    container: string;
    onContainer: string;
}

export function harmonizeSubjectColor(hex: string, seedHex: string, isDark: boolean, harmonize = true): HarmonizedColorGroup {
    const value = argbFromHex(sanitizeHex(hex, '#6366F1'));
    const seed = argbFromHex(sanitizeHex(seedHex));
    const blended = harmonize ? Blend.harmonize(value, seed) : value;
    const palette = TonalPalette.fromInt(blended);

    return isDark
        ? {
              color: hexFromArgb(palette.tone(80)),
              onColor: hexFromArgb(palette.tone(20)),
              container: hexFromArgb(palette.tone(30)),
              onContainer: hexFromArgb(palette.tone(90)),
          }
        : {
              color: hexFromArgb(palette.tone(40)),
              onColor: hexFromArgb(palette.tone(100)),
              container: hexFromArgb(palette.tone(90)),
              onContainer: hexFromArgb(palette.tone(10)),
          };
}

export function buildMaterialTokens(settings: MaterialThemeSettings, isDark: boolean): Record<string, string> {
    const seedHex = sanitizeHex(settings.seed);
    const s = createScheme(seedHex, settings.variant, isDark, settings.contrast);
    const get = (role: (typeof MaterialDynamicColors)[keyof typeof MaterialDynamicColors]) => {
        if (typeof role === 'object' && role !== null && 'getArgb' in role) {
            return hexFromArgb(role.getArgb(s));
        }
        return '#000000';
    };

    const primary = get(MaterialDynamicColors.primary);
    const onPrimary = get(MaterialDynamicColors.onPrimary);
    const primaryContainer = get(MaterialDynamicColors.primaryContainer);
    const onPrimaryContainer = get(MaterialDynamicColors.onPrimaryContainer);
    const secondary = get(MaterialDynamicColors.secondary);
    const onSecondary = get(MaterialDynamicColors.onSecondary);
    const secondaryContainer = get(MaterialDynamicColors.secondaryContainer);
    const onSecondaryContainer = get(MaterialDynamicColors.onSecondaryContainer);
    const tertiary = get(MaterialDynamicColors.tertiary);
    const onTertiary = get(MaterialDynamicColors.onTertiary);
    const tertiaryContainer = get(MaterialDynamicColors.tertiaryContainer);
    const onTertiaryContainer = get(MaterialDynamicColors.onTertiaryContainer);
    const error = get(MaterialDynamicColors.error);
    const onError = get(MaterialDynamicColors.onError);
    const errorContainer = get(MaterialDynamicColors.errorContainer);
    const onErrorContainer = get(MaterialDynamicColors.onErrorContainer);
    const surface = get(MaterialDynamicColors.surface);
    const surfaceLowest = get(MaterialDynamicColors.surfaceContainerLowest);
    const surfaceLow = get(MaterialDynamicColors.surfaceContainerLow);
    const surfaceContainer = get(MaterialDynamicColors.surfaceContainer);
    const surfaceHigh = get(MaterialDynamicColors.surfaceContainerHigh);
    const surfaceHighest = get(MaterialDynamicColors.surfaceContainerHighest);
    const onSurface = get(MaterialDynamicColors.onSurface);
    const onSurfaceVariant = get(MaterialDynamicColors.onSurfaceVariant);
    const outline = get(MaterialDynamicColors.outline);
    const outlineVariant = get(MaterialDynamicColors.outlineVariant);
    const inverseSurface = get(MaterialDynamicColors.inverseSurface);
    const inverseOnSurface = get(MaterialDynamicColors.inverseOnSurface);

    const primaryFixed = hexFromArgb(s.primaryPalette.tone(90));
    const primaryFixedDim = hexFromArgb(s.primaryPalette.tone(80));
    const onPrimaryFixed = hexFromArgb(s.primaryPalette.tone(10));
    const tertiaryFixedDim = hexFromArgb(s.tertiaryPalette.tone(80));

    // 60-30-10 color balance:
    // - 60% dominant: calm, low-chroma tinted neutral backdrop (lets eyes rest; never pure white or harsh black)
    // - 30% secondary: crisp cards, structured sidebar, nested tiles, soft secondary containers, and refined hero wash
    // - 10% accent: Material primary CTAs, active dots, focus rings (recalibrated to luminous pastel in dark mode)
    const calmNeutral = TonalPalette.fromHueAndChroma(
        s.neutralPalette.hue,
        Math.min(s.neutralPalette.chroma, isDark ? 4 : 3.5),
    );

    const balancedSecondaryContainer =
        settings.contrast === 0 ? hexFromArgb(s.secondaryPalette.tone(isDark ? 26 : 92)) : secondaryContainer;

    // Analogous directional studio lighting for .hero-material (OKLCH layered blooms, zero muddy tertiary olive/brown)
    const baseHue = s.primaryPalette.hue;
    const analogousHue = (baseHue + 18) % 360;
    const isMono = s.primaryPalette.chroma < 4;
    const heroBasePalette = TonalPalette.fromHueAndChroma(baseHue, isMono ? 0 : isDark ? 12 : 10);
    const heroGlowPrimary = TonalPalette.fromHueAndChroma(baseHue, isMono ? 0 : 34);
    const heroGlowAnalogous = TonalPalette.fromHueAndChroma(analogousHue, isMono ? 0 : 26);

    const heroA = isDark ? hexFromArgb(heroBasePalette.tone(17)) : hexFromArgb(calmNeutral.tone(99));
    const heroB = isDark ? hexFromArgb(calmNeutral.tone(11)) : hexFromArgb(heroBasePalette.tone(93));
    const heroC = isDark ? hexFromArgb(heroGlowPrimary.tone(54)) : hexFromArgb(heroGlowPrimary.tone(86));
    const heroD = isDark ? hexFromArgb(heroGlowAnalogous.tone(48)) : hexFromArgb(heroGlowAnalogous.tone(88));

    const warn = harmonizeSubjectColor('#FF7A2F', seedHex, isDark, settings.harmonize);
    const warnDim = harmonizeSubjectColor('#FF7A2F', seedHex, true, settings.harmonize);
    const ok = harmonizeSubjectColor('#34C759', seedHex, isDark, settings.harmonize);

    // Layered surfaces (60% calm canvas -> 30% cards, sidebar, tiles, tracks -> 10% primary accent)
    const canvas = isDark ? hexFromArgb(calmNeutral.tone(7)) : hexFromArgb(calmNeutral.tone(96));
    const side = isDark ? hexFromArgb(calmNeutral.tone(10)) : hexFromArgb(calmNeutral.tone(98));
    const card = isDark ? hexFromArgb(calmNeutral.tone(12)) : surfaceLowest;
    const tile = isDark ? hexFromArgb(calmNeutral.tone(16)) : hexFromArgb(calmNeutral.tone(95));
    const track = isDark ? hexFromArgb(calmNeutral.tone(21)) : hexFromArgb(calmNeutral.tone(91));
    const emph = isDark ? hexFromArgb(calmNeutral.tone(21)) : inverseSurface;
    const emphOn = isDark ? onSurface : inverseOnSurface;
    const acc = isDark ? primary : primaryFixedDim;
    const onAcc = isDark ? onPrimary : onPrimaryFixed;

    return {
        // Material 3 roles
        '--md-primary': primary,
        '--md-on-primary': onPrimary,
        '--md-primary-container': primaryContainer,
        '--md-on-primary-container': onPrimaryContainer,
        '--md-secondary': secondary,
        '--md-on-secondary': onSecondary,
        '--md-secondary-container': balancedSecondaryContainer,
        '--md-on-secondary-container': onSecondaryContainer,
        '--md-tertiary': tertiary,
        '--md-on-tertiary': onTertiary,
        '--md-tertiary-container': tertiaryContainer,
        '--md-on-tertiary-container': onTertiaryContainer,
        '--md-error': error,
        '--md-on-error': onError,
        '--md-error-container': errorContainer,
        '--md-on-error-container': onErrorContainer,
        '--md-surface': surface,
        '--md-surface-container-lowest': surfaceLowest,
        '--md-surface-container-low': surfaceLow,
        '--md-surface-container': surfaceContainer,
        '--md-surface-container-high': surfaceHigh,
        '--md-surface-container-highest': surfaceHighest,
        '--md-on-surface': onSurface,
        '--md-on-surface-variant': onSurfaceVariant,
        '--md-outline': outline,
        '--md-outline-variant': outlineVariant,
        '--md-inverse-surface': inverseSurface,
        '--md-inverse-on-surface': inverseOnSurface,
        '--md-primary-fixed': primaryFixed,
        '--md-primary-fixed-dim': primaryFixedDim,
        '--md-on-primary-fixed': onPrimaryFixed,
        '--md-tertiary-fixed-dim': tertiaryFixedDim,

        // Layered Pancake roles
        '--md-canvas': canvas,
        '--md-side': side,
        '--md-card': card,
        '--md-tile': tile,
        '--md-track': track,
        '--md-emph': emph,
        '--md-emph-on': emphOn,
        '--md-acc': acc,
        '--md-on-acc': onAcc,

        // Hero material gradient stops
        '--hero-a': heroA,
        '--hero-b': heroB,
        '--hero-c': heroC,
        '--hero-d': heroD,

        // Harmonized status roles
        '--c-warn': warn.color,
        '--on-c-warn': warn.onColor,
        '--c-warn-ctr': warn.container,
        '--on-c-warn-ctr': warn.onContainer,
        '--c-warn-dim': warnDim.color,
        '--c-ok': ok.color,
        '--on-c-ok': ok.onColor,
        '--c-ok-ctr': ok.container,
        '--on-c-ok-ctr': ok.onContainer,

        // Tailwind / shadcn semantic bridge
        '--background': canvas,
        '--foreground': onSurface,
        '--card': card,
        '--card-foreground': onSurface,
        '--popover': isDark ? tile : surfaceLowest,
        '--popover-foreground': onSurface,
        '--primary': primary,
        '--primary-foreground': onPrimary,
        '--secondary': balancedSecondaryContainer,
        '--secondary-foreground': onSecondaryContainer,
        '--muted': tile,
        '--muted-foreground': onSurfaceVariant,
        '--accent': balancedSecondaryContainer,
        '--accent-foreground': onSecondaryContainer,
        '--destructive': error,
        '--destructive-foreground': onError,
        '--border': outlineVariant,
        '--input': outlineVariant,
        '--ring': primary,

        // Charts
        '--chart-1': primary,
        '--chart-2': tertiary,
        '--chart-3': warn.color,
        '--chart-4': secondary,
        '--chart-5': ok.color,

        // Sidebar bridge
        '--sidebar-background': side,
        '--sidebar-foreground': onSurfaceVariant,
        '--sidebar-primary': primary,
        '--sidebar-primary-foreground': onPrimary,
        '--sidebar-accent': balancedSecondaryContainer,
        '--sidebar-accent-foreground': onSecondaryContainer,
        '--sidebar-border': outlineVariant,
        '--sidebar-ring': primary,
    };
}

export function applyMaterialThemeToDocument(settings: MaterialThemeSettings, isDark: boolean): void {
    if (typeof document === 'undefined') return;
    const tokens = buildMaterialTokens(settings, isDark);
    const root = document.documentElement;
    root.style.colorScheme = isDark ? 'dark' : 'light';
    for (const [key, value] of Object.entries(tokens)) {
        root.style.setProperty(key, value);
    }

    const brandScope = typeof document !== 'undefined' && Boolean(document.querySelector('.brand-scope'));
    const themeColor = brandScope ? (isDark ? '#1e120b' : '#fbf3e4') : tokens['--md-canvas'] || (isDark ? '#1e120b' : '#fbf3e4');
    document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => {
        tag.setAttribute('content', themeColor);
    });
}

export interface PaletteRow {
    name: string;
    tones: { tone: number; hex: string }[];
}

const DISPLAY_TONES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100];

export function getTonalPalettes(seedHex: string, variant: SchemeVariant, isDark: boolean): PaletteRow[] {
    const s = createScheme(seedHex, variant, isDark, 0);
    const groups: [string, TonalPalette][] = [
        ['Primary', s.primaryPalette],
        ['Secondary', s.secondaryPalette],
        ['Tertiary', s.tertiaryPalette],
        ['Neutral', s.neutralPalette],
        ['Neutral variant', s.neutralVariantPalette],
    ];

    return groups.map(([name, palette]) => ({
        name,
        tones: DISPLAY_TONES.map((tone) => ({
            tone,
            hex: hexFromArgb(palette.tone(tone)),
        })),
    }));
}

export function extractSeedsFromImageData(data: Uint8ClampedArray): string[] {
    const pixels: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 255) continue;
        pixels.push((255 << 24) | (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    }
    const quantized = QuantizerCelebi.quantize(pixels, 128);
    const ranked = Score.score(quantized, {
        desired: 4,
        fallbackColorARGB: argbFromHex(DEFAULT_THEME_SETTINGS.seed),
        filter: true,
    });
    return ranked.map(hexFromArgb);
}

export function extractSeedsFromImageFile(file: File): Promise<{ seeds: string[]; previewUrl: string }> {
    return new Promise((resolve, reject) => {
        const previewUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const scale = 128 / Math.max(img.width, img.height, 1);
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve({ seeds: [DEFAULT_THEME_SETTINGS.seed], previewUrl });
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                resolve({ seeds: extractSeedsFromImageData(imageData), previewUrl });
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = (err) => reject(err);
        img.src = previewUrl;
    });
}
