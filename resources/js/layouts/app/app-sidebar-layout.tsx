import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="min-w-0 overflow-x-clip bg-green-50/70 py-2 pr-2 pl-0 dark:bg-zinc-950"
            >
                <div className="flex min-h-[calc(100svh-1rem)] min-w-0 flex-col rounded-2xl border bg-background shadow-sm">
                    <AppSidebarHeader breadcrumbs={breadcrumbs} />
                    <div className="min-w-0 flex-1">{children}</div>
                </div>
            </AppContent>
        </AppShell>
    );
}
