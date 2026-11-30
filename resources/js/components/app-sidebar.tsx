import { Link, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Building2,
    CalendarDays,
    CalendarRange,
    House,
    Users,
} from 'lucide-react';

import AppLogoIcon from '@/components/app-logo-icon';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { useCurrentUrl } from '@/hooks/use-current-url';

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';

import { dashboard, eventCalendar } from '@/routes';
import {
    analytics as organizationAnalytics,
    index as organizationIndex,
} from '@/routes/organization';
import { index as platformUsersIndex } from '@/routes/platform/users';
import type { NavItem } from '@/types';

const organizationNavItems: NavItem[] = [
    {
        title: 'Home',
        href: dashboard(),
        icon: House,
    },
    {
        title: 'Events',
        href: '/my-events',
        icon: CalendarDays,
    },
    {
        title: 'Calendar',
        href: eventCalendar(),
        icon: CalendarRange,
    },
    {
        title: 'Organization',
        href: organizationIndex(),
        icon: Building2,
    },
    {
        title: 'Analytics',
        href: organizationAnalytics(),
        icon: BarChart3,
    },
];

export function AppSidebar() {
    const { auth } = usePage().props;
    const { currentUrl } = useCurrentUrl();
    const hasOrganization = auth.user.organization_id !== null;
    const isPlatformAdmin = auth.user.is_platform_admin;
    const isAnalyticsRoute = currentUrl.startsWith('/organization/analytics');
    const mainNavItems: NavItem[] = [
        ...(hasOrganization
            ? organizationNavItems.map((item) =>
                  item.title === 'Events' && currentUrl.startsWith('/events/')
                      ? { ...item, isActive: true }
                      : item.title === 'Organization'
                        ? { ...item, isActive: currentUrl.startsWith('/organization') && !isAnalyticsRoute }
                        : item.title === 'Analytics'
                          ? { ...item, isActive: isAnalyticsRoute }
                          : item,
              )
            : []),
        ...(isPlatformAdmin
            ? [
                  {
                      title: 'Users',
                      href: platformUsersIndex(),
                      icon: Users,
                  },
              ]
            : []),
    ];
    const homeHref =
        isPlatformAdmin && !hasOrganization
            ? platformUsersIndex()
            : dashboard();

    return (
        <Sidebar
            collapsible="none"
            className="h-svh shrink-0 bg-gradient-to-b from-[#4b2391] via-[#32165f] to-[#21143f] text-white md:w-[88px] [&>[data-sidebar=sidebar]]:bg-transparent"
        >
            <SidebarHeader className="items-center px-2 py-5">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="default"
                            asChild
                            className="mx-auto h-11 w-11 flex-none justify-center rounded-xl text-white hover:bg-white/10 hover:text-white"
                        >
                            <Link
                                href={homeHref}
                                prefetch
                                aria-label={
                                    isPlatformAdmin && !hasOrganization
                                        ? 'Platform users'
                                        : 'Home'
                                }
                            >
                                <AppLogoIcon className="size-11 fill-current" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            {/* Main Navigation */}
            <SidebarContent className="px-1 pt-3">
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="mt-auto items-center px-2 pb-5">
                <NavUser compact />
            </SidebarFooter>
        </Sidebar>
    );
}
