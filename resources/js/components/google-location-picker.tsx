export type GoogleLocation = {
    address: string;
    latitude: number;
    longitude: number;
    placeId: string | null;
};

export function GoogleLocationPicker({
    id,
    value,
    onChange,
    onSelect,
    placeholder = 'Enter a location',
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onSelect: (location: GoogleLocation | null) => void;
    placeholder?: string;
    initialLocation?: Omit<GoogleLocation, 'address' | 'placeId'> & {
        address?: string;
        placeId?: string | null;
    };
}) {
    return (
        <div className="grid gap-2">
            <input
                id={id}
                value={value}
                onChange={(event) => {
                    onChange(event.target.value);
                    onSelect(null);
                }}
                placeholder={placeholder}
                aria-label={placeholder}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
            />
            <p className="text-xs text-muted-foreground">
                Enter the event location. Map suggestions can be enabled later.
            </p>
        </div>
    );
}

export function GoogleLocationMap({
    latitude,
    longitude,
    label = 'Selected location map',
}: {
    latitude: number;
    longitude: number;
    label?: string;
}) {
    return (
        <a
            href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
            target="_blank"
            rel="noreferrer"
            aria-label={label}
            className="flex h-48 items-center justify-center rounded-lg border bg-muted px-4 text-center text-sm text-muted-foreground transition hover:text-foreground"
        >
            Open this location in Google Maps
        </a>
    );
}
