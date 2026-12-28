import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { dispatchQuickTour, QuickTour, resolveTourRoute } from '@/components/quick-tour';
import { GlobalSearch } from '@/components/global-search';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { NotificationBell } from '@/components/notification-bell';
import { type BreadcrumbItem } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { HelpCircle, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function AppSidebarLayout({ children }: { children: React.ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    const page = usePage();
    const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
    const [failedNavOffline, setFailedNavOffline] = useState(false);

    const hasPageTour = resolveTourRoute(page.url) !== null;

    useEffect(() => {
        let reconnectTimer: number | null = null;
        let failedTimer: number | null = null;

        const handleOffline = () => {
            if (reconnectTimer !== null) {
                window.clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }
            setIsOffline(true);
        };

        const handleOnline = () => {
            setIsOffline(false);
            setFailedNavOffline(false);
            router.flushAll();
            reconnectTimer = window.setTimeout(() => {
                router.reload();
            }, 600);
        };

        const removeBeforeListener = router.on('before', (event) => {
            if (event.detail.visit.prefetch && typeof navigator !== 'undefined' && !navigator.onLine) {
                return false;
            }
        });

        const removeSuccessListener = router.on('success', () => {
            setIsOffline(false);
            setFailedNavOffline(false);
        });

        const removeExceptionListener = router.on('exception', () => {
            // Do NOT call event.preventDefault(): Inertia 2.3+ skips onPrefetchError cleanup if prevented.
            router.flushAll();
            setIsOffline(true);
            setFailedNavOffline(true);
            if (failedTimer !== null) window.clearTimeout(failedTimer);
            failedTimer = window.setTimeout(() => setFailedNavOffline(false), 3000);
        });

        window.addEventListener('offline', handleOffline);
        window.addEventListener('online', handleOnline);

        return () => {
            if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
            if (failedTimer !== null) window.clearTimeout(failedTimer);
            removeBeforeListener();
            removeSuccessListener();
            removeExceptionListener();
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('online', handleOnline);
        };
    }, []);

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="min-h-dvh pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pr-[env(safe-area-inset-right,0px)] pb-[calc(env(safe-area-inset-bottom,0px)+6.5rem)] pl-[env(safe-area-inset-left,0px)] md:pt-4 md:pr-0 md:pb-8 md:pl-0"
            >
                <div className="flex items-center justify-end gap-2 px-4 pb-1 md:px-0">
                    {isOffline && (
                        <span
                            role="status"
                            aria-live="polite"
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-transform duration-150"
                            style={{
                                backgroundColor: failedNavOffline ? 'var(--c-warn)' : 'var(--c-warn-ctr)',
                                color: failedNavOffline ? 'var(--on-c-warn)' : 'var(--on-c-warn-ctr)',
                            }}
                        >
                            <WifiOff className="size-3.5 shrink-0" />
                            {failedNavOffline ? "Offline — can't open this page yet" : 'Offline — changes need a connection'}
                        </span>
                    )}
                    <GlobalSearch />
                    {hasPageTour && (
                        <button
                            type="button"
                            onClick={dispatchQuickTour}
                            aria-label="Quick tour"
                            title="Quick tour"
                            className="pressable text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-9 items-center justify-center rounded-full transition-colors duration-150"
                        >
                            <HelpCircle className="size-[18px]" />
                        </button>
                    )}
                    <NotificationBell />
                </div>
                {children}
            </AppContent>
            <MobileBottomNav />
            <QuickTour />
        </AppShell>
    );
}
