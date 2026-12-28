const rtf = new Intl.RelativeTimeFormat(undefined, {
    numeric: 'auto',
    style: 'narrow',
});

export function formatRelativeTime(
    iso: string | null | undefined,
    nowMs: number = Date.now(),
): string {
    if (!iso) return '';

    const date = new Date(iso);
    const time = date.getTime();
    if (Number.isNaN(time)) return '';

    const diffSec = Math.round((time - nowMs) / 1000);
    if (Math.abs(diffSec) < 45) return 'Just now';

    const diffMin = Math.round(diffSec / 60);
    if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');

    const diffHr = Math.round(diffSec / 3600);
    if (Math.abs(diffHr) < 24) return rtf.format(diffHr, 'hour');

    const diffDays = Math.round(diffSec / 86400);
    if (Math.abs(diffDays) < 7) return rtf.format(diffDays, 'day');

    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        ...(date.getFullYear() !== new Date(nowMs).getFullYear()
            ? { year: 'numeric' }
            : {}),
    }).format(date);
}
