import { Appearance, useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { LucideIcon, Monitor, Moon, Sun } from 'lucide-react';
import { HTMLAttributes } from 'react';

export default function AppearanceToggleTab({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
    const { appearance, updateAppearance } = useAppearance();

    const tabs: { value: Appearance; icon: LucideIcon; label: string }[] = [
        { value: 'light', icon: Sun, label: 'Light' },
        { value: 'dark', icon: Moon, label: 'Dark' },
        { value: 'system', icon: Monitor, label: 'System' },
    ];

    return (
        <div
            role="radiogroup"
            aria-label="Color mode"
            className={cn('surface-track grid w-full grid-cols-3 gap-1 rounded-full p-1 sm:inline-flex sm:w-auto', className)}
            {...props}
        >
            {tabs.map(({ value, icon: Icon, label }) => {
                const active = appearance === value;
                return (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={label}
                        onClick={() => updateAppearance(value)}
                        className={cn(
                            'pressable flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] sm:px-3.5',
                            active
                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                    </button>
                );
            })}
        </div>
    );
}
