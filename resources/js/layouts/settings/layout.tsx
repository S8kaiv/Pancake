import { UserInfo } from '@/components/user-info';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { type LucideIcon, Palette, ShieldCheck, User } from 'lucide-react';

interface SettingsNavItem {
    title: string;
    description: string;
    url: string;
    icon: LucideIcon;
}

const settingsNavItems: SettingsNavItem[] = [
    {
        title: 'Profile',
        description: 'Account',
        url: '/settings/profile',
        icon: User,
    },
    {
        title: 'Password',
        description: 'Security',
        url: '/settings/password',
        icon: ShieldCheck,
    },
    {
        title: 'Appearance',
        description: 'Theme',
        url: '/settings/appearance',
        icon: Palette,
    },
];

const legalLinks = [
    { label: 'Privacy', routeName: 'legal.privacy' },
    { label: 'Terms', routeName: 'legal.terms' },
    { label: 'Support', routeName: 'legal.support' },
] as const;

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const page = usePage<SharedData>();
    const { auth } = page.props;
    const currentPath = page.url.split('?')[0].replace(/\/+$/, '') || '/';

    return (
        <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
            <header>
                <p className="eyebrow-mono text-muted-foreground">Account</p>
                <h1 className="mt-0.5 pb-0.5 text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[32px]">Settings</h1>
                <p className="text-muted-foreground mt-1 text-xs sm:text-sm">Manage your profile, security, and theme preferences.</p>
            </header>

            {/* Mobile identity strip */}
            <div className="surface-tile flex items-center gap-3 rounded-2xl px-3.5 py-2.5 lg:hidden">
                <UserInfo user={auth.user} showEmail />
            </div>

            {/* Mobile segmented pill switcher */}
            <nav className="surface-track grid grid-cols-3 gap-1 rounded-full p-1 lg:hidden" aria-label="Settings sections">
                {settingsNavItems.map((item) => {
                    const active = currentPath === item.url;
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.url}
                            href={item.url}
                            prefetch
                            aria-current={active ? 'page' : undefined}
                            title={item.title}
                            className={cn(
                                'pressable flex min-w-0 items-center justify-center gap-1.5 rounded-full px-1.5 py-2 text-center text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)]',
                                active
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Icon className="hidden size-3.5 shrink-0 min-[360px]:block" aria-hidden="true" />
                            <span className="truncate">{item.title}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="grid items-start gap-6 lg:grid-cols-12">
                <aside className="hidden lg:sticky lg:top-6 lg:col-span-3 lg:block">
                    <div className="bg-card border-border/60 flex items-center gap-3 rounded-[22px] border p-3.5">
                        <UserInfo user={auth.user} showEmail />
                    </div>

                    <nav className="mt-3 flex flex-col gap-1" aria-label="Settings sections">
                        {settingsNavItems.map((item) => {
                            const active = currentPath === item.url;
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.url}
                                    href={item.url}
                                    prefetch
                                    aria-current={active ? 'page' : undefined}
                                    title={`${item.title} — ${item.description}`}
                                    className={cn(
                                        'pressable flex h-10 min-w-0 items-center gap-2.5 rounded-full px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)]',
                                        active
                                            ? 'bg-[var(--md-secondary-container)] font-semibold text-[var(--md-on-secondary-container)]'
                                            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                                    )}
                                >
                                    <Icon className="size-[17px] shrink-0" aria-hidden="true" />
                                    <span className="min-w-0 truncate">{item.title}</span>
                                    <span className="ml-auto hidden shrink-0 text-[11px] font-normal opacity-65 xl:inline">
                                        {item.description}
                                    </span>
                                </Link>
                            );
                        })}
                    </nav>

                    <footer className="border-border/45 mt-4 border-t px-3 pt-3">
                        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                            {legalLinks.map((link) => (
                                <Link
                                    key={link.routeName}
                                    href={route(link.routeName)}
                                    className="hover:text-foreground transition-[color] duration-150 ease-[var(--ease-out)]"
                                >
                                    {link.label}
                                </Link>
                            ))}
                        </div>
                    </footer>
                </aside>

                <div className="min-w-0 lg:col-span-9">
                    <section className="max-w-2xl space-y-6">{children}</section>
                </div>
            </div>
        </div>
    );
}
