import { Link } from '@inertiajs/react';

import {
    SidebarGroup,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';

import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({ items }: { items: NavItem[] }) {
    const { isCurrentUrl } = useCurrentUrl();

    return (
        <SidebarGroup className="px-1 py-2">
            <SidebarMenu className="gap-3">
                {items.map((item) => {
                    const isActive = item.isActive ?? isCurrentUrl(item.href);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={isActive}
                                className="flex h-[72px] w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs leading-tight font-medium text-green-700 transition-colors hover:bg-green-100 data-[active=true]:bg-green-100 data-[active=true]:text-green-800 dark:text-green-300 dark:hover:bg-zinc-800 dark:data-[active=true]:bg-green-950 dark:data-[active=true]:text-green-200"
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
                                                    ? 'bg-green-200/70 text-green-800 dark:bg-green-900 dark:text-green-200'
                                                    : 'text-green-700 dark:text-green-300'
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
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
