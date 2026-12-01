import { Link } from '@inertiajs/react';

import {
    SidebarGroup,
    SidebarMenuBadge,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';

import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({ items }: { items: NavItem[] }) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <SidebarGroup className="px-1 py-2">
            <SidebarMenu className="gap-3">
                {items.map((item) => {
                    const isActive =
                        item.isActive ?? isCurrentOrParentUrl(item.href);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={isActive}
                                className="flex h-[72px] w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs leading-tight font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white data-[active=true]:bg-gradient-to-br data-[active=true]:from-white/25 data-[active=true]:to-white/5 data-[active=true]:text-white"
                            >
                                <Link
                                    href={item.href}
                                    prefetch
                                    aria-current={isActive ? 'page' : undefined}
                                >
                                    {item.icon && (
                                        <span
                                            className={`flex size-11 items-center justify-center rounded-xl ${
                                                isActive
                                                    ? 'bg-white/20 text-white'
                                                    : 'text-white/80'
                                            }`}
                                        >
                                            <item.icon className="size-6 shrink-0" />
                                        </span>
                                    )}
                                    <span className="w-full truncate text-center text-[10px] leading-tight tracking-tight">
                                        {item.title}
                                    </span>
                                </Link>
                            </SidebarMenuButton>
                            {item.badge !== undefined && item.badge > 0 && (
                                <SidebarMenuBadge className="bg-destructive text-white">
                                    {item.badge > 99 ? '99+' : item.badge}
                                </SidebarMenuBadge>
                            )}
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
