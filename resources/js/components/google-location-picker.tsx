import { useEffect, useRef, useState } from 'react';

export type GoogleLocation = {
    address: string;
    latitude: number;
    longitude: number;
    placeId: string | null;
};

type GoogleMapsApi = {
    maps: {
        importLibrary: (libraryName: 'places') => Promise<unknown>;
        Map: new (
            element: HTMLElement,
            options: {
                center: { lat: number; lng: number };
                zoom: number;
                disableDefaultUI?: boolean;
            },
        ) => unknown;
        Marker: new (options: {
            map: unknown;
            position: { lat: number; lng: number };
        }) => { setMap: (map: unknown | null) => void };
    };
};

type PlaceAutocompleteElement = HTMLElement & {
    placeholder: string;
    value: string;
    addEventListener: (
        eventName: 'gmp-select',
        callback: (event: {
            placePrediction: {
                toPlace: () => {
                    fetchFields: (options: { fields: string[] }) => Promise<void>;
                    formattedAddress?: string;
                    id?: string;
                    location?: {
                        lat: () => number;
                        lng: () => number;
                    };
                };
            };
        }) => void,
    ) => void;
    removeEventListener: (
        eventName: 'gmp-select',
        callback: (event: {
            placePrediction: {
                toPlace: () => unknown;
            };
        }) => void,
    ) => void;
};

type PlaceSelectHandler = Parameters<
    PlaceAutocompleteElement['addEventListener']
>[1];

type GooglePlacesLibrary = {
    PlaceAutocompleteElement: new () => PlaceAutocompleteElement;
};

declare global {
    interface Window {
        google?: GoogleMapsApi;
    }
}

let googleMapsPromise: Promise<GoogleMapsApi | null> | null = null;

function loadGoogleMaps(): Promise<GoogleMapsApi | null> {
    if (typeof window === 'undefined') {
        return Promise.resolve(null);
    }

    if (window.google?.maps.importLibrary) {
        return Promise.resolve(window.google);
    }

    if (googleMapsPromise) {
        return googleMapsPromise;
    }

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
        return Promise.resolve(null);
    }

    googleMapsPromise = new Promise((resolve) => {
        const existingScript = document.querySelector<HTMLScriptElement>(
            'script[data-google-maps-api="true"]',
        );

        if (existingScript) {
            existingScript.addEventListener('load', () =>
                resolve(window.google ?? null),
            );
            existingScript.addEventListener('error', () => resolve(null));

            return;
        }

        const script = document.createElement('script');
        script.dataset.googleMapsApi = 'true';
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&loading=async`;
        script.async = true;
        script.defer = true;
        script.addEventListener('load', () =>
            resolve(window.google ?? null),
        );
        script.addEventListener('error', () => resolve(null));
        document.head.appendChild(script);
    });

    return googleMapsPromise;
}

export function GoogleLocationPicker({
    id,
    value,
    onChange,
    onSelect,
    placeholder = 'Search for a location',
    initialLocation,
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
    const autocompleteRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<HTMLDivElement>(null);
    const [api, setApi] = useState<GoogleMapsApi | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [apiError, setApiError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        loadGoogleMaps().then((loadedApi) => {
            if (!mounted) {
                return;
            }

            setApi(loadedApi);
            setLoadFailed(loadedApi === null);
        });

        return () => {
            mounted = false;
        };
    }, []);

    useEffect(() => {
        if (!api || !autocompleteRef.current) {
            return;
        }

        let autocomplete: PlaceAutocompleteElement | null = null;
        let handleSelect: PlaceSelectHandler | null = null;

        api.maps.importLibrary('places').then((library) => {
            if (!autocompleteRef.current) {
                return;
            }

            const { PlaceAutocompleteElement } = library as GooglePlacesLibrary;
            autocomplete = new PlaceAutocompleteElement();
            autocomplete.id = id;
            autocomplete.placeholder = placeholder;
            autocomplete.value = value;
            autocomplete.className = 'w-full';
            autocomplete.style.colorScheme = 'light';

            handleSelect = async ({ placePrediction }) => {
                const place = placePrediction.toPlace();
                await place.fetchFields({
                    fields: ['formattedAddress', 'location', 'id'],
                });

                if (!place.location || !place.formattedAddress) {
                    return;
                }

                onChange(place.formattedAddress);
                onSelect({
                    address: place.formattedAddress,
                    latitude: place.location.lat(),
                    longitude: place.location.lng(),
                    placeId: place.id ?? null,
                });
            };

            const handleError = () => {
                setApiError(
                    'Location suggestions are temporarily unavailable because the Google Maps daily quota has been reached.',
                );
            };

            (
                autocomplete.addEventListener as unknown as (
                    eventName: 'gmp-select',
                    callback: PlaceSelectHandler,
                ) => void
            )('gmp-select', handleSelect);
            (
                autocomplete.addEventListener as unknown as (
                    eventName: 'gmp-error',
                    callback: () => void,
                ) => void
            )('gmp-error', handleError);
            autocompleteRef.current.replaceChildren(autocomplete);
        }).catch(() => {
            setLoadFailed(true);
        });

        return () => {
            if (autocomplete && handleSelect) {
                (
                    autocomplete.removeEventListener as unknown as (
                        eventName: 'gmp-select',
                        callback: PlaceSelectHandler,
                    ) => void
                )('gmp-select', handleSelect);
            }
            autocompleteRef.current?.replaceChildren();
        };
    }, [api, id, onChange, onSelect, placeholder, value]);

    const latitude = initialLocation?.latitude;
    const longitude = initialLocation?.longitude;
    const hasCoordinates =
        typeof latitude === 'number' && typeof longitude === 'number';

    useEffect(() => {
        if (!api || !mapRef.current || !hasCoordinates) {
            return;
        }

        const center = { lat: latitude, lng: longitude };
        const map = new api.maps.Map(mapRef.current, {
            center,
            zoom: 16,
            disableDefaultUI: true,
        });
        const marker = new api.maps.Marker({ map, position: center });

        return () => marker.setMap(null);
    }, [api, hasCoordinates, latitude, longitude]);

    return (
        <div className="grid gap-2">
            <div className="relative">
                <div
                    ref={autocompleteRef}
                    className="min-h-10 w-full overflow-hidden rounded-md border border-input bg-background text-sm shadow-xs"
                    aria-label={placeholder}
                    style={{ colorScheme: 'light' }}
                />
            </div>
            {hasCoordinates && api && (
                <div
                    ref={mapRef}
                    className="h-48 w-full overflow-hidden rounded-lg border bg-muted"
                    aria-label="Selected location map"
                />
            )}
            {!import.meta.env.VITE_GOOGLE_MAPS_API_KEY || loadFailed ? (
                <p className="text-xs text-muted-foreground">
                    Add a Google Maps API key to enable location suggestions.
                </p>
            ) : apiError ? (
                <p className="text-xs text-destructive">{apiError}</p>
            ) : (
                <p className="text-xs text-muted-foreground">
                    Choose a suggested location to pin it on the map.
                </p>
            )}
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
    const mapRef = useRef<HTMLDivElement>(null);
    const [api, setApi] = useState<GoogleMapsApi | null>(null);

    useEffect(() => {
        let mounted = true;

        loadGoogleMaps().then((loadedApi) => {
            if (mounted) {
                setApi(loadedApi);
            }
        });

        return () => {
            mounted = false;
        };
    }, []);

    useEffect(() => {
        if (!api || !mapRef.current) {
            return;
        }

        const center = { lat: latitude, lng: longitude };
        const map = new api.maps.Map(mapRef.current, {
            center,
            zoom: 16,
            disableDefaultUI: true,
        });
        const marker = new api.maps.Marker({ map, position: center });

        return () => marker.setMap(null);
    }, [api, latitude, longitude]);

    if (!api) {
        return (
            <a
                href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
                target="_blank"
                rel="noreferrer"
                className="flex h-48 items-center justify-center rounded-lg border bg-muted px-4 text-center text-sm text-muted-foreground hover:text-foreground"
            >
                Open this location in Google Maps
            </a>
        );
    }

    return (
        <div
            ref={mapRef}
            className="h-48 w-full overflow-hidden rounded-lg border bg-muted"
            aria-label={label}
        />
    );
}
