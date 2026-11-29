import { usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { ThemeModeToggle } from '@/components/theme-mode-toggle';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { organizationName } = usePage().props;

    return (
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-sidebar-border/50 px-6 md:px-4">
            <div className="flex min-w-0 items-center gap-3">
                {organizationName && (
                    <span className="max-w-[50vw] truncate text-sm font-semibold text-foreground sm:max-w-xs">
                        {organizationName}
                    </span>
                )}
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <div className="ml-auto shrink-0">
                <ThemeModeToggle />
            </div>
        </header>
    );
}
