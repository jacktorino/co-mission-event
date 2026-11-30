import { type FormEvent } from 'react';
import { Form, Head, useForm } from '@inertiajs/react';
import OrganizationVenueController from '@/actions/App/Http/Controllers/OrganizationVenueController';
import { OrganizationShell } from '@/components/organization-shell';
import {
    GoogleLocationPicker,
    type GoogleLocation,
} from '@/components/google-location-picker';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { FileDropzone } from '@/components/file-dropzone';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type VenueType = 'physical' | 'online' | 'hybrid';

type Venue = {
    id: number;
    name: string;
    type: VenueType;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    place_id: string | null;
    meeting_url: string | null;
    capacity: number | null;
    seating_arrangement: string | null;
    facilities: string[];
    map_url: string | null;
    map_image_url: string | null;
    events_count: number;
    sessions_count: number;
};

type VenueFormData = {
    name: string;
    type: VenueType;
    address: string;
    latitude: number | null;
    longitude: number | null;
    place_id: string;
    meeting_url: string;
    capacity: string;
    seating_arrangement: string;
    facilities: string[];
    map_url: string;
    map_image: File | null;
    remove_map_image: boolean;
    _method?: 'put';
};

function VenueForm({ venue }: { venue?: Venue }) {
    const form = useForm<VenueFormData>({
        name: venue?.name ?? '',
        type: venue?.type ?? 'physical',
        address: venue?.address ?? '',
        latitude: venue?.latitude ?? null,
        longitude: venue?.longitude ?? null,
        place_id: venue?.place_id ?? '',
        meeting_url: venue?.meeting_url ?? '',
        capacity: venue?.capacity?.toString() ?? '',
        seating_arrangement: venue?.seating_arrangement ?? '',
        facilities: venue?.facilities ?? [],
        map_url: venue?.map_url ?? '',
        map_image: null,
        remove_map_image: false,
        ...(venue ? { _method: 'put' as const } : {}),
    });

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        form.post(
            venue
                ? OrganizationVenueController.update.url(venue.id)
                : OrganizationVenueController.store.url(),
            { forceFormData: true },
        );
    }

    function updateFacility(index: number, value: string): void {
        form.setData(
            'facilities',
            form.data.facilities.map((facility, facilityIndex) =>
                facilityIndex === index ? value : facility,
            ),
        );
    }

    function removeFacility(index: number): void {
        form.setData(
            'facilities',
            form.data.facilities.filter(
                (_, facilityIndex) => facilityIndex !== index,
            ),
        );
    }

    function selectVenueLocation(location: GoogleLocation | null): void {
        form.setData('latitude', location?.latitude ?? null);
        form.setData('longitude', location?.longitude ?? null);
        form.setData('place_id', location?.placeId ?? '');

        if (location) {
            form.setData(
                'map_url',
                `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`,
            );
        }
    }

    const idPrefix = venue ? `venue-${venue.id}` : 'new-venue';

    return (
        <form
            onSubmit={submit}
            encType="multipart/form-data"
            className="grid gap-4 sm:grid-cols-2"
        >
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-name`}>Venue name</Label>
                <Input
                    id={`${idPrefix}-name`}
                    value={form.data.name}
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                    maxLength={200}
                    required
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-type`}>Venue type</Label>
                <Select
                    value={form.data.type}
                    onValueChange={(value) => {
                        if (
                            value === 'physical' ||
                            value === 'online' ||
                            value === 'hybrid'
                        ) {
                            form.setData('type', value);
                        }
                    }}
                >
                    <SelectTrigger id={`${idPrefix}-type`} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="physical">Physical</SelectItem>
                        <SelectItem value="online">Online</SelectItem>
                        <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                </Select>
                <InputError message={form.errors.type} />
            </div>
            {(form.data.type === 'physical' || form.data.type === 'hybrid') && (
                <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor={`${idPrefix}-address`}>Address</Label>
                    <GoogleLocationPicker
                        id={`${idPrefix}-address`}
                        value={form.data.address}
                        onChange={(value) =>
                            form.setData('address', value)
                        }
                        onSelect={selectVenueLocation}
                        placeholder="Search for the venue location"
                        initialLocation={
                            form.data.latitude !== null &&
                            form.data.longitude !== null
                                ? {
                                      latitude: form.data.latitude,
                                      longitude: form.data.longitude,
                                  }
                                : undefined
                        }
                    />
                    <InputError message={form.errors.address} />
                </div>
            )}
            {(form.data.type === 'online' || form.data.type === 'hybrid') && (
                <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor={`${idPrefix}-meeting-url`}>
                        Meeting link
                    </Label>
                    <Input
                        id={`${idPrefix}-meeting-url`}
                        type="url"
                        value={form.data.meeting_url}
                        onChange={(event) =>
                            form.setData('meeting_url', event.target.value)
                        }
                        maxLength={2048}
                        required
                        placeholder="https://..."
                    />
                    <InputError message={form.errors.meeting_url} />
                    <p className="text-xs text-muted-foreground">
                        This link is only shown to confirmed attendees.
                    </p>
                </div>
            )}
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-capacity`}>Venue capacity</Label>
                <Input
                    id={`${idPrefix}-capacity`}
                    type="number"
                    min={1}
                    value={form.data.capacity}
                    onChange={(event) =>
                        form.setData('capacity', event.target.value)
                    }
                    placeholder="No limit"
                />
                <InputError message={form.errors.capacity} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-seating`}>
                    Seating arrangement
                </Label>
                <Input
                    id={`${idPrefix}-seating`}
                    value={form.data.seating_arrangement}
                    onChange={(event) =>
                        form.setData('seating_arrangement', event.target.value)
                    }
                    maxLength={2000}
                    placeholder="Theater, classroom, banquet..."
                />
                <InputError message={form.errors.seating_arrangement} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
                <div className="flex items-center justify-between gap-3">
                    <Label>Facilities</Label>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            form.setData('facilities', [
                                ...form.data.facilities,
                                '',
                            ])
                        }
                    >
                        Add facility
                    </Button>
                </div>
                {form.data.facilities.map((facility, index) => (
                    <div
                        key={`${idPrefix}-facility-${index}`}
                        className="flex gap-2"
                    >
                        <Input
                            aria-label={`Facility ${index + 1}`}
                            value={facility}
                            onChange={(event) =>
                                updateFacility(index, event.target.value)
                            }
                            maxLength={100}
                            placeholder="e.g. Wi-Fi"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => removeFacility(index)}
                        >
                            Remove
                        </Button>
                    </div>
                ))}
                <InputError message={form.errors.facilities} />
                {form.data.facilities.map((_, index) => (
                    <InputError
                        key={`${idPrefix}-facility-error-${index}`}
                        message={form.errors[`facilities.${index}`]}
                    />
                ))}
            </div>
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-map-url`}>Map link</Label>
                <Input
                    id={`${idPrefix}-map-url`}
                    type="url"
                    value={form.data.map_url}
                    onChange={(event) =>
                        form.setData('map_url', event.target.value)
                    }
                    maxLength={2048}
                    placeholder="https://maps.example/..."
                />
                <InputError message={form.errors.map_url} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor={`${idPrefix}-map-image`}>Map image</Label>
                <FileDropzone
                    id={`${idPrefix}-map-image`}
                    accept="image/jpeg,image/png,image/webp"
                    fileName={form.data.map_image?.name}
                    onFileChange={(file) => form.setData('map_image', file)}
                    description="Upload a JPG, PNG, or WebP map image"
                />
                <InputError message={form.errors.map_image} />
                {venue?.map_image_url && (
                    <>
                        <img
                            src={venue.map_image_url}
                            alt={`${venue.name} map`}
                            className="max-h-56 rounded-lg border object-contain"
                        />
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                            <input
                                type="checkbox"
                                checked={form.data.remove_map_image}
                                onChange={(event) =>
                                    form.setData(
                                        'remove_map_image',
                                        event.target.checked,
                                    )
                                }
                            />
                            Remove current map image
                        </label>
                    </>
                )}
            </div>
            <div className="sm:col-span-2">
                <Button type="submit" disabled={form.processing}>
                    {form.processing
                        ? 'Saving…'
                        : venue
                          ? 'Save venue'
                          : 'Add venue'}
                </Button>
            </div>
        </form>
    );
}

export default function OrganizationVenues({
    venues,
    permissions,
}: {
    venues: Venue[];
    permissions: {
        manageStaff: boolean;
        manageDepartments: boolean;
        manageEventFeatures: boolean;
        viewAnalytics: boolean;
    };
}) {
    return (
        <>
            <Head title="Venues" />
            <OrganizationShell active="venues" permissions={permissions}>
                <div className="space-y-8">
                    <Heading
                        title="Venue management"
                        description="Create reusable physical, online, and hybrid venues for your events and sessions."
                    />

                    <section className="max-w-4xl space-y-4 rounded-xl border p-5">
                        <h2 className="font-semibold">Add a venue</h2>
                        <VenueForm />
                    </section>

                    {venues.length === 0 ? (
                        <div className="max-w-4xl rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            No venues yet. Add one above to assign it to events
                            and agenda sessions.
                        </div>
                    ) : (
                        <div className="grid max-w-4xl gap-5">
                            {venues.map((venue) => (
                                <article
                                    key={venue.id}
                                    className="space-y-5 rounded-xl border p-5"
                                >
                                    <header className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="font-semibold">
                                                {venue.name}
                                            </h2>
                                            <p className="text-sm text-muted-foreground capitalize">
                                                {venue.type} ·{' '}
                                                {venue.events_count} event
                                                {venue.events_count === 1
                                                    ? ''
                                                    : 's'}{' '}
                                                · {venue.sessions_count} session
                                                {venue.sessions_count === 1
                                                    ? ''
                                                    : 's'}
                                            </p>
                                        </div>
                                        <Form
                                            {...OrganizationVenueController.destroy.form(
                                                venue.id,
                                            )}
                                        >
                                            {({ errors, processing }) => (
                                                <div className="grid justify-items-end gap-2">
                                                    <InputError
                                                        message={errors.venue}
                                                    />
                                                    <Button
                                                        type="submit"
                                                        variant="destructive"
                                                        disabled={
                                                            processing ||
                                                            venue.events_count >
                                                                0 ||
                                                            venue.sessions_count >
                                                                0
                                                        }
                                                    >
                                                        Delete venue
                                                    </Button>
                                                </div>
                                            )}
                                        </Form>
                                    </header>
                                    <VenueForm venue={venue} />
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            </OrganizationShell>
        </>
    );
}
