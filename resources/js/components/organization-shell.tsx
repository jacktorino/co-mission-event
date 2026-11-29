import type { ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import {
    BarChart3,
    BellRing,
    Building2,
    MapPin,
    Mic2,
    Users,
    Workflow,
} from 'lucide-react';
import {
    index as organizationIndex,
    analytics as organizationAnalytics,
} from '@/routes/organization';
import departments from '@/routes/organization/departments';
import speakers from '@/routes/organization/speakers';
import staff from '@/routes/organization/staff';
import venues from '@/routes/organization/venues';
import OrganizationNotificationTemplateController from '@/actions/App/Http/Controllers/OrganizationNotificationTemplateController';
import { cn } from '@/lib/utils';

type OrganizationSection =
    | 'profile'
    | 'staff'
    | 'departments'
    | 'speakers'
    | 'venues'
    | 'notifications'
    | 'analytics';

type OrganizationShellProps = {
    active: OrganizationSection;
    children: ReactNode;
    permissions: {
        manageStaff?: boolean;
        manageDepartments?: boolean;
        manageEvents?: boolean;
        viewAnalytics?: boolean;
    };
};

const navigation = [
    {
        key: 'profile',
        label: 'Profile & branding',
        icon: Building2,
        href: organizationIndex(),
    },
    { key: 'staff', label: 'Staff', icon: Users, href: staff.index() },
    {
        key: 'departments',
        label: 'Departments',
        icon: Workflow,
        href: departments.index(),
    },
    {
        key: 'speakers',
        label: 'Speakers',
        icon: Mic2,
        href: speakers.index(),
    },
    {
        key: 'venues',
        label: 'Venues',
        icon: MapPin,
        href: venues.index(),
    },
    {
        key: 'notifications',
        label: 'Notifications',
        icon: BellRing,
        href: OrganizationNotificationTemplateController.index.url(),
    },
    {
        key: 'analytics',
        label: 'Analytics',
        icon: BarChart3,
        href: organizationAnalytics(),
    },
] as const;

export function OrganizationShell({
    active,
    children,
    permissions,
}: OrganizationShellProps) {
    return (
        <div className="flex min-h-[calc(100svh-5rem)] w-full flex-col md:flex-row">
            <aside className="w-full shrink-0 border-b border-green-100 bg-green-50/40 px-4 py-6 md:w-56 md:border-r md:border-b-0 md:py-8 dark:border-zinc-800 dark:bg-zinc-950/40">
                <h2 className="mb-3 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Organization
                </h2>
                <nav
                    aria-label="Organization management"
                    className="flex gap-1 overflow-x-auto md:flex-col"
                >
                    {navigation.map((item) => {
                        if (
                            (item.key === 'staff' &&
                                !permissions.manageStaff) ||
                            (item.key === 'departments' &&
                                !permissions.manageDepartments) ||
                            (item.key === 'speakers' &&
                                !permissions.manageEvents) ||
                            (item.key === 'venues' &&
                                !permissions.manageEvents) ||
                            (item.key === 'notifications' &&
                                !permissions.manageEvents) ||
                            (item.key === 'analytics' &&
                                !permissions.viewAnalytics)
                        ) {
                            return null;
                        }

                        const isActive = item.key === active;
                        const Icon = item.icon;

                        return (
                            <Link
                                key={item.key}
                                href={item.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-green-100/70 hover:text-foreground dark:hover:bg-zinc-800',
                                    isActive &&
                                        'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100',
                                )}
                            >
                                <Icon className="size-4 shrink-0" />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>
            </aside>
            <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-12">
                {children}
            </main>
        </div>
    );
}
