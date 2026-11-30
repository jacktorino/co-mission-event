interface EventBannerPlaceholderProps {
    className?: string;
}

export function EventBannerPlaceholder({
    className = '',
}: EventBannerPlaceholderProps) {
    return (
        <div
            aria-hidden="true"
            className={`absolute inset-0 overflow-hidden bg-gradient-to-br from-primary/25 via-violet-100/80 to-primary/15 ${className}`}
        >
            <div className="absolute -top-1/2 right-[12%] h-[220%] w-28 rotate-[28deg] bg-gradient-to-r from-transparent via-white/45 to-transparent blur-2xl" />
            <div className="absolute -top-1/2 right-[16%] h-[220%] w-5 rotate-[28deg] bg-white/55 blur-md" />
            <div className="absolute -bottom-24 -left-16 size-72 rounded-full bg-primary/20 blur-3xl" />
            <div className="absolute -right-20 -top-24 size-80 rounded-full bg-violet-300/25 blur-3xl" />
        </div>
    );
}
