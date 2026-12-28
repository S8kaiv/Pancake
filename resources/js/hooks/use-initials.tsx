const graphemeSegmenter =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;

const HAS_ALNUM = /[\p{L}\p{N}]/u;
const GENERATIONAL_SUFFIX = /^(jr|sr|ii|iii|iv|v)\.?$/i;

function firstGrapheme(value: string): string {
    if (graphemeSegmenter) {
        const first = graphemeSegmenter.segment(value)[Symbol.iterator]().next();
        return first.done ? '' : first.value.segment;
    }

    return [...value][0] ?? '';
}

export function useInitials() {
    const getInitials = (fullName: string): string => {
        const rawTokens = fullName.trim().split(/\s+/).filter(Boolean);
        if (rawTokens.length === 0) return '';

        const names = rawTokens.filter((token) => HAS_ALNUM.test(token));
        while (names.length > 1 && GENERATIONAL_SUFFIX.test(names[names.length - 1])) {
            names.pop();
        }

        if (names.length === 0) return firstGrapheme(rawTokens[0]).toUpperCase();
        if (names.length === 1) return firstGrapheme(names[0]).toUpperCase();

        return `${firstGrapheme(names[0])}${firstGrapheme(names[names.length - 1])}`.toUpperCase();
    };

    return getInitials;
}
