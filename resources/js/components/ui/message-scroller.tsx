import { MessageScroller as PrimitiveMessageScroller } from '@shadcn/react/message-scroller';
import * as React from 'react';

import { cn } from '@/lib/utils';

const MessageScrollerProvider = PrimitiveMessageScroller.Provider;

const MessageScroller = ({ className, ...props }: React.ComponentProps<typeof PrimitiveMessageScroller.Root>) => (
    <PrimitiveMessageScroller.Root
        className={cn('relative flex min-h-0 flex-1 flex-col', className)}
        {...props}
    />
);

const MessageScrollerViewport = React.forwardRef<
    HTMLDivElement,
    React.ComponentProps<typeof PrimitiveMessageScroller.Viewport>
>(({ className, ...props }, ref) => (
    <PrimitiveMessageScroller.Viewport
        ref={ref}
        className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', className)}
        {...props}
    />
));
MessageScrollerViewport.displayName = 'MessageScrollerViewport';

const MessageScrollerContent = React.forwardRef<
    HTMLDivElement,
    React.ComponentProps<typeof PrimitiveMessageScroller.Content>
>(({ className, ...props }, ref) => (
    <PrimitiveMessageScroller.Content ref={ref} className={cn('space-y-3 p-4', className)} {...props} />
));
MessageScrollerContent.displayName = 'MessageScrollerContent';

const MessageScrollerItem = React.forwardRef<
    HTMLDivElement,
    React.ComponentProps<typeof PrimitiveMessageScroller.Item>
>(({ className, ...props }, ref) => (
    <PrimitiveMessageScroller.Item ref={ref} className={cn('flex', className)} {...props} />
));
MessageScrollerItem.displayName = 'MessageScrollerItem';

const MessageScrollerButton = ({ className, ...props }: React.ComponentProps<typeof PrimitiveMessageScroller.Button>) => (
    <PrimitiveMessageScroller.Button
        className={cn(
            'absolute bottom-3 right-3 rounded-full border bg-background px-3 py-1.5 text-xs font-medium shadow-sm transition hover:bg-accent',
            className,
        )}
        {...props}
    />
);

export {
    MessageScroller,
    MessageScrollerButton,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerProvider,
    MessageScrollerViewport,
};

export {
    useMessageScroller,
    useMessageScrollerScrollable,
    useMessageScrollerVisibility,
} from '@shadcn/react/message-scroller';
