import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type RosterAttendee = {
    id: number;
    name: string;
    qr_token: string;
    checked_in_at: string | null;
};

type PendingCheckin = {
    client_id: string;
    registration_id: number;
    qr_token: string;
    method: 'qr' | 'manual';
    scanned_at: string;
    name: string;
};

type CheckinResult = {
    client_id: string;
    registration_id?: number;
    status: 'checked_in' | 'already_checked_in' | 'not_eligible' | 'invalid';
    message: string;
    checked_in_at?: string | null;
};

type AttendanceReport = {
    eligible: number;
    checked_in: number;
    remaining: number;
    by_entry_point: Array<{ entry_point: string; count: number }>;
    recent: Array<{
        name: string;
        scanned_at: string;
        entry_point: string;
        method: string;
        scanner: string;
    }>;
};

function isRosterAttendee(value: unknown): value is RosterAttendee {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const attendee = value as Record<string, unknown>;

    return (
        typeof attendee.id === 'number' &&
        typeof attendee.name === 'string' &&
        typeof attendee.qr_token === 'string' &&
        /^[A-Za-z0-9]{48}$/.test(attendee.qr_token) &&
        (typeof attendee.checked_in_at === 'string' ||
            attendee.checked_in_at === null)
    );
}

function isPendingCheckin(value: unknown): value is PendingCheckin {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const checkin = value as Record<string, unknown>;

    return (
        typeof checkin.client_id === 'string' &&
        typeof checkin.registration_id === 'number' &&
        typeof checkin.qr_token === 'string' &&
        /^[A-Za-z0-9]{48}$/.test(checkin.qr_token) &&
        (checkin.method === 'qr' || checkin.method === 'manual') &&
        typeof checkin.scanned_at === 'string' &&
        typeof checkin.name === 'string'
    );
}

function formatDate(value: string | null): string {
    if (value === null) {
        return '—';
    }

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function csrfToken(): string | null {
    const cookie = document.cookie
        .split('; ')
        .find((value) => value.startsWith('XSRF-TOKEN='));

    if (cookie) {
        return decodeURIComponent(cookie.slice('XSRF-TOKEN='.length));
    }

    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? null
    );
}

function QrCamera({ onDetected }: { onDetected: (value: string) => void }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const controlsRef = useRef<{ stop: () => void } | null>(null);
    const activeRef = useRef(false);
    const onDetectedRef = useRef(onDetected);
    const [active, setActive] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        onDetectedRef.current = onDetected;
    }, [onDetected]);

    useEffect(
        () => () => {
            activeRef.current = false;
            controlsRef.current?.stop();
            controlsRef.current = null;
        },
        [],
    );

    function stopCamera() {
        activeRef.current = false;
        setActive(false);
        controlsRef.current?.stop();
        controlsRef.current = null;
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    }

    async function startCamera() {
        setError(null);

        if (!navigator.mediaDevices?.getUserMedia) {
            setError(
                'Camera access is unavailable. Open this page over HTTPS (or localhost) and allow camera access.',
            );
            return;
        }

        activeRef.current = true;
        setActive(true);

        try {
            const video = videoRef.current;

            if (!video) {
                activeRef.current = false;
                return;
            }

            const { BrowserQRCodeReader } = await import('@zxing/browser');
            if (!activeRef.current) {
                return;
            }

            const reader = new BrowserQRCodeReader();
            const controls = await reader.decodeFromConstraints(
                {
                    audio: false,
                    video: { facingMode: { ideal: 'environment' } },
                },
                video,
                (result, _scanError, scannerControls) => {
                    const token = result?.getText();

                    if (token && activeRef.current) {
                        activeRef.current = false;
                        scannerControls.stop();
                        controlsRef.current = null;
                        setActive(false);
                        onDetectedRef.current(token);
                    }
                },
            );

            if (!activeRef.current) {
                controls.stop();
                return;
            }

            controlsRef.current = controls;
            setActive(true);
        } catch (caught) {
            activeRef.current = false;
            controlsRef.current?.stop();
            controlsRef.current = null;
            setActive(false);
            setError(
                caught instanceof Error && caught.name === 'NotAllowedError'
                    ? 'Camera access was denied. Allow camera access in your browser settings and try again.'
                    : 'Unable to start the camera. Check that a camera is connected and use a secure HTTPS connection.',
            );
        }
    }

    return (
        <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-sm text-muted-foreground">
                        Place the QR code inside the frame. It will scan
                        automatically.
                    </p>
                </div>
                <Button
                    type="button"
                    variant={active ? 'outline' : 'default'}
                    onClick={active ? stopCamera : startCamera}
                >
                    {active ? 'Stop camera' : 'Start camera'}
                </Button>
            </div>
            <div className="flex justify-center">
                <div className="relative size-[min(65svh,80vw,40rem)] max-w-full overflow-hidden rounded-xl bg-zinc-950">
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        aria-label="Camera QR scanner"
                        className={`absolute inset-0 size-full object-cover ${active ? 'opacity-100' : 'opacity-0'}`}
                    />
                    {!active && (
                        <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-zinc-300">
                            Start the camera to scan a ticket
                        </div>
                    )}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[12%] rounded-2xl border border-white/40"
                    >
                        <span className="absolute -top-px -left-px size-10 rounded-tl-2xl border-t-4 border-l-4 border-emerald-400" />
                        <span className="absolute -top-px -right-px size-10 rounded-tr-2xl border-t-4 border-r-4 border-emerald-400" />
                        <span className="absolute -bottom-px -left-px size-10 rounded-bl-2xl border-b-4 border-l-4 border-emerald-400" />
                        <span className="absolute -right-px -bottom-px size-10 rounded-br-2xl border-r-4 border-b-4 border-emerald-400" />
                    </div>
                </div>
            </div>
            {error && (
                <p role="status" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}

export default function EventCheckin({
    event,
    attendeesUrl,
    rosterUrl,
    syncUrl,
    report,
}: {
    event: { id: number; title: string };
    attendeesUrl: string;
    rosterUrl: string;
    syncUrl: string;
    report: AttendanceReport;
}) {
    const rosterKey = `event-checkin:${event.id}:roster:v1`;
    const queueKey = `event-checkin:${event.id}:queue:v1`;
    const rosterSyncedKey = `event-checkin:${event.id}:roster-synced-at:v1`;
    const [roster, setRoster] = useState<RosterAttendee[]>([]);
    const [queue, setQueue] = useState<PendingCheckin[]>([]);
    const [entryPoint, setEntryPoint] = useState('Main entrance');
    const [search, setSearch] = useState('');
    const [manualToken, setManualToken] = useState('');
    const [scannerOpen, setScannerOpen] = useState(false);
    const [online, setOnline] = useState(true);
    const [busy, setBusy] = useState(false);
    const [lastRosterSync, setLastRosterSync] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        function updateConnection() {
            setOnline(navigator.onLine);
        }

        updateConnection();
        window.addEventListener('online', updateConnection);
        window.addEventListener('offline', updateConnection);

        return () => {
            window.removeEventListener('online', updateConnection);
            window.removeEventListener('offline', updateConnection);
        };
    }, []);

    useEffect(() => {
        try {
            const storedRoster = window.localStorage.getItem(rosterKey);
            const storedQueue = window.localStorage.getItem(queueKey);
            const storedSyncTime = window.localStorage.getItem(rosterSyncedKey);

            if (storedRoster !== null) {
                const parsed: unknown = JSON.parse(storedRoster);

                if (!Array.isArray(parsed) || !parsed.every(isRosterAttendee)) {
                    throw new Error('The saved attendee roster is not valid.');
                }

                setRoster(parsed);
            }

            if (storedQueue !== null) {
                const parsed: unknown = JSON.parse(storedQueue);

                if (!Array.isArray(parsed) || !parsed.every(isPendingCheckin)) {
                    throw new Error('The saved check-in queue is not valid.');
                }

                setQueue(parsed);
            }

            setLastRosterSync(storedSyncTime);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'Unable to read the offline check-in data.',
            );
        }
    }, [queueKey, rosterKey, rosterSyncedKey]);

    function saveQueue(value: PendingCheckin[]): boolean {
        try {
            window.localStorage.setItem(queueKey, JSON.stringify(value));
            setError(null);
            return true;
        } catch {
            setError(
                'Unable to save check-ins on this device. Free storage space and try again.',
            );
            return false;
        }
    }

    function saveRoster(value: RosterAttendee[], syncedAt: string): boolean {
        try {
            window.localStorage.setItem(rosterKey, JSON.stringify(value));
            window.localStorage.setItem(rosterSyncedKey, syncedAt);
            setError(null);
            return true;
        } catch {
            setError(
                'Unable to cache the roster on this device. Free storage space and try again.',
            );
            return false;
        }
    }

    function saveSyncState(
        nextQueue: PendingCheckin[],
        nextRoster: RosterAttendee[],
        syncedAt: string,
    ): boolean {
        try {
            window.localStorage.setItem(queueKey, JSON.stringify(nextQueue));
            window.localStorage.setItem(rosterKey, JSON.stringify(nextRoster));
            window.localStorage.setItem(rosterSyncedKey, syncedAt);
            setError(null);
            return true;
        } catch {
            setError(
                'The server processed check-ins, but this device could not save the updated offline data. Refresh the roster when online.',
            );
            return false;
        }
    }

    async function downloadRoster() {
        setBusy(true);
        setError(null);
        setFeedback(null);

        try {
            const attendees: RosterAttendee[] = [];
            let nextPageUrl: string | null = rosterUrl;

            while (nextPageUrl !== null) {
                const response = await fetch(nextPageUrl, {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                });

                if (!response.ok) {
                    throw new Error(
                        `Roster download failed with status ${response.status}.`,
                    );
                }

                const payload: unknown = await response.json();

                if (
                    typeof payload !== 'object' ||
                    payload === null ||
                    !('data' in payload) ||
                    !Array.isArray(payload.data) ||
                    !payload.data.every(isRosterAttendee) ||
                    !('next_page_url' in payload) ||
                    (typeof payload.next_page_url !== 'string' &&
                        payload.next_page_url !== null)
                ) {
                    throw new Error('The server returned an invalid roster.');
                }

                attendees.push(...payload.data);
                nextPageUrl = payload.next_page_url;
            }

            const syncedAt = new Date().toISOString();

            if (!saveRoster(attendees, syncedAt)) {
                return;
            }

            setRoster(attendees);
            setLastRosterSync(syncedAt);
            setFeedback(
                `Cached ${attendees.length} eligible attendees for offline check-in.`,
            );
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'Unable to download the attendee roster.',
            );
        } finally {
            setBusy(false);
        }
    }

    function enqueueToken(rawToken: string, method: 'qr' | 'manual') {
        const token = rawToken.trim();

        if (!/^[A-Za-z0-9]{48}$/.test(token)) {
            setFeedback(null);
            setError('Enter or scan a valid ticket QR code.');
            return;
        }

        const attendee = roster.find((person) => person.qr_token === token);

        if (!attendee) {
            setFeedback(null);
            setError(
                online
                    ? 'This ticket is not eligible for check-in yet. The registration must be confirmed and any required payment verified. Refresh the roster if it was just approved.'
                    : 'This ticket is not in the cached roster. Connect to the internet and refresh the roster before scanning it offline.',
            );
            return;
        }

        if (attendee.checked_in_at !== null) {
            setError(null);
            setFeedback(`${attendee.name} has already checked in.`);
            return;
        }

        if (queue.some((checkin) => checkin.registration_id === attendee.id)) {
            setError(null);
            setFeedback(`${attendee.name} is already waiting to sync.`);
            return;
        }

        const checkin: PendingCheckin = {
            client_id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            registration_id: attendee.id,
            qr_token: token,
            method,
            scanned_at: new Date().toISOString(),
            name: attendee.name,
        };
        const updatedQueue = [...queue, checkin];

        if (saveQueue(updatedQueue)) {
            setQueue(updatedQueue);
            setError(null);
            setFeedback(
                `${attendee.name} saved on this device${online ? ' and ready to sync' : ' for later sync'}.`,
            );
        }
    }

    function submitManualToken(submission: FormEvent<HTMLFormElement>) {
        submission.preventDefault();
        enqueueToken(manualToken, 'manual');
        setManualToken('');
    }

    async function openScanner() {
        if (online) {
            await downloadRoster();
        }

        setScannerOpen(true);
    }

    function clearCachedRoster() {
        if (queue.length > 0) {
            setError(
                'Sync or resolve pending check-ins before clearing the roster.',
            );
            return;
        }

        try {
            window.localStorage.removeItem(rosterKey);
            window.localStorage.removeItem(rosterSyncedKey);
            setRoster([]);
            setLastRosterSync(null);
            setFeedback(
                'The cached attendee roster was removed from this device.',
            );
            setError(null);
        } catch {
            setError('Unable to remove the cached roster from this device.');
        }
    }

    async function syncCheckins() {
        if (!online || queue.length === 0) {
            return;
        }

        setBusy(true);
        setError(null);
        setFeedback(null);
        let remaining = [...queue];
        let currentRoster = [...roster];
        let checkedInCount = 0;
        let alreadyCheckedInCount = 0;
        let rejectedCount = 0;
        const rejectedDetails: string[] = [];

        try {
            while (remaining.length > 0) {
                const batch = remaining.slice(0, 250);
                const csrf = csrfToken();
                const response = await fetch(syncUrl, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        ...(csrf === null ? {} : { 'X-XSRF-TOKEN': csrf }),
                    },
                    body: JSON.stringify({
                        entry_point: entryPoint.trim(),
                        checkins: batch.map(
                            ({ client_id, qr_token, method, scanned_at }) => ({
                                client_id,
                                qr_token,
                                method,
                                scanned_at,
                            }),
                        ),
                    }),
                });

                if (!response.ok) {
                    throw new Error(
                        `Check-in sync failed with status ${response.status}.`,
                    );
                }

                const payload: unknown = await response.json();

                if (
                    typeof payload !== 'object' ||
                    payload === null ||
                    !('results' in payload) ||
                    !Array.isArray(payload.results) ||
                    payload.results.length !== batch.length ||
                    !payload.results.every(
                        (result: unknown): result is CheckinResult =>
                            typeof result === 'object' &&
                            result !== null &&
                            'client_id' in result &&
                            typeof result.client_id === 'string' &&
                            'status' in result &&
                            typeof result.status === 'string' &&
                            [
                                'checked_in',
                                'already_checked_in',
                                'not_eligible',
                                'invalid',
                            ].includes(result.status) &&
                            'message' in result &&
                            typeof result.message === 'string' &&
                            (!('registration_id' in result) ||
                                typeof result.registration_id === 'number') &&
                            (!('checked_in_at' in result) ||
                                typeof result.checked_in_at === 'string' ||
                                result.checked_in_at === null),
                    )
                ) {
                    throw new Error(
                        'The server returned invalid sync results.',
                    );
                }

                const results = payload.results;
                const batchClientIds = new Set(
                    batch.map((checkin) => checkin.client_id),
                );
                const resolvedIds = new Set(
                    results.map((result) => result.client_id),
                );

                if (
                    resolvedIds.size !== batch.length ||
                    results.some(
                        (result) => !batchClientIds.has(result.client_id),
                    )
                ) {
                    throw new Error(
                        'The server returned mismatched check-in results.',
                    );
                }

                const resultByRegistration = new Map(
                    results
                        .filter(
                            (result) =>
                                result.registration_id !== undefined &&
                                (result.status === 'checked_in' ||
                                    result.status === 'already_checked_in'),
                        )
                        .map((result) => [result.registration_id, result]),
                );
                const updatedRoster = currentRoster.map((attendee) => {
                    const result = resultByRegistration.get(attendee.id);

                    return result
                        ? {
                              ...attendee,
                              checked_in_at:
                                  result.checked_in_at ??
                                  attendee.checked_in_at ??
                                  new Date().toISOString(),
                          }
                        : attendee;
                });

                for (const result of results) {
                    if (result.status === 'checked_in') {
                        checkedInCount++;
                    } else if (result.status === 'already_checked_in') {
                        alreadyCheckedInCount++;
                    } else {
                        rejectedCount++;
                        const attendee = batch.find(
                            (checkin) => checkin.client_id === result.client_id,
                        );

                        if (attendee && rejectedCount <= 3) {
                            rejectedDetails.push(
                                `${attendee.name}: ${result.message}`,
                            );
                        }
                    }
                }

                remaining = remaining.filter(
                    (checkin) => !resolvedIds.has(checkin.client_id),
                );
                const syncedAt = new Date().toISOString();
                const stateSaved = saveSyncState(
                    remaining,
                    updatedRoster,
                    syncedAt,
                );
                currentRoster = updatedRoster;
                setLastRosterSync(syncedAt);
                setRoster(updatedRoster);
                setQueue(remaining);

                if (!stateSaved) {
                    throw new Error(
                        'The server processed check-ins, but this device could not save the updated offline data. Refresh the roster when online.',
                    );
                }
            }

            setFeedback(
                `Sync complete: ${checkedInCount} checked in, ${alreadyCheckedInCount} already checked in, ${rejectedCount} not eligible.${rejectedDetails.length > 0 ? ` ${rejectedDetails.join(' ')}` : ''}`,
            );
            router.reload({ only: ['report'] });
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'Unable to sync check-ins. They remain saved on this device.',
            );
        } finally {
            setBusy(false);
        }
    }

    const queuedRegistrationIds = new Set(
        queue.map((checkin) => checkin.registration_id),
    );
    const matchingAttendees = roster
        .filter((attendee) =>
            attendee.name
                .toLocaleLowerCase()
                .includes(search.toLocaleLowerCase()),
        )
        .slice(0, 8);

    return (
        <>
            <Head title={`QR Check-in - ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-10">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-2">
                        <Link
                            href={attendeesUrl}
                            className="text-sm text-muted-foreground hover:text-foreground"
                        >
                            Back to attendees
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">
                                QR check-in
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {event.title}
                            </p>
                        </div>
                    </div>
                    <span
                        role="status"
                        className={`rounded-full border px-3 py-1 text-sm ${online ? 'text-foreground' : 'text-destructive'}`}
                    >
                        {online ? 'Online' : 'Offline'}
                    </span>
                </header>

                <section className="grid gap-4 rounded-xl border p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="space-y-1">
                        <h2 className="font-semibold">Offline-ready roster</h2>
                        <p className="text-sm text-muted-foreground">
                            Download while online. Keep this page open to scan
                            tickets and queue check-ins while disconnected; tap
                            Sync check-ins once you reconnect. Camera access
                            requires HTTPS. Cached attendee names and QR tokens
                            stay on this device.
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {roster.length} cached attendees
                            {lastRosterSync
                                ? ` · Updated ${formatDate(lastRosterSync)}`
                                : ' · No offline roster yet'}
                            {queue.length > 0
                                ? ` · ${queue.length} pending sync`
                                : ''}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            onClick={downloadRoster}
                            disabled={!online || busy}
                            variant="outline"
                        >
                            {busy ? 'Working…' : 'Download latest roster'}
                        </Button>
                        <Button
                            type="button"
                            onClick={clearCachedRoster}
                            disabled={
                                busy || queue.length > 0 || roster.length === 0
                            }
                            variant="ghost"
                        >
                            Clear cached roster
                        </Button>
                    </div>
                </section>

                <section className="grid gap-6 lg:grid-cols-2">
                    <article className="space-y-5 rounded-xl border p-5">
                        <div className="grid gap-2">
                            <label
                                htmlFor="entry-point"
                                className="text-sm font-medium"
                            >
                                Entry point
                            </label>
                            <Input
                                id="entry-point"
                                value={entryPoint}
                                onChange={(submission) =>
                                    setEntryPoint(submission.target.value)
                                }
                                maxLength={100}
                                placeholder="Main entrance, Gate B..."
                            />
                            <p className="text-xs text-muted-foreground">
                                Use a different label at each gate to report
                                attendance by entry point.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
                            <div className="space-y-1">
                                <h2 className="font-semibold">
                                    Scan a ticket QR
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Open the camera scanner in your browser to
                                    scan an attendee’s digital ticket.
                                </p>
                            </div>
                            <Button
                                type="button"
                                onClick={openScanner}
                                disabled={busy}
                            >
                                <QrCode aria-hidden="true" />
                                {busy
                                    ? 'Loading eligible tickets…'
                                    : 'Open QR scanner'}
                            </Button>
                        </div>

                        <Dialog
                            open={scannerOpen}
                            onOpenChange={setScannerOpen}
                        >
                            <DialogContent className="w-[calc(100vw-2rem)] max-w-none sm:max-w-6xl">
                                <DialogHeader>
                                    <DialogTitle>QR ticket scanner</DialogTitle>
                                    <DialogDescription>
                                        Allow camera access, point the camera at
                                        the attendee’s ticket, and the check-in
                                        will be added automatically.
                                    </DialogDescription>
                                </DialogHeader>
                                <QrCamera
                                    onDetected={(value) => {
                                        setScannerOpen(false);
                                        enqueueToken(value, 'qr');
                                    }}
                                />
                            </DialogContent>
                        </Dialog>

                        <form
                            onSubmit={submitManualToken}
                            className="grid gap-2 border-t pt-4"
                        >
                            <label
                                htmlFor="manual-token"
                                className="text-sm font-medium"
                            >
                                Manual QR token
                            </label>
                            <div className="flex gap-2">
                                <Input
                                    id="manual-token"
                                    value={manualToken}
                                    onChange={(submission) =>
                                        setManualToken(submission.target.value)
                                    }
                                    placeholder="Type or scan a 48-character ticket code"
                                    autoComplete="off"
                                />
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={manualToken.trim() === ''}
                                >
                                    Add
                                </Button>
                            </div>
                        </form>

                        <div className="grid gap-2 border-t pt-4">
                            <label
                                htmlFor="attendee-search"
                                className="text-sm font-medium"
                            >
                                Manual attendee check-in
                            </label>
                            <Input
                                id="attendee-search"
                                value={search}
                                onChange={(submission) =>
                                    setSearch(submission.target.value)
                                }
                                placeholder="Search cached attendee names"
                            />
                            {search.trim() !== '' && (
                                <ul className="divide-y rounded-lg border">
                                    {matchingAttendees.length === 0 ? (
                                        <li className="p-3 text-sm text-muted-foreground">
                                            No cached attendee matches.
                                        </li>
                                    ) : (
                                        matchingAttendees.map((attendee) => {
                                            const alreadyCheckedIn =
                                                attendee.checked_in_at !== null;
                                            const pending =
                                                queuedRegistrationIds.has(
                                                    attendee.id,
                                                );

                                            return (
                                                <li
                                                    key={attendee.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 p-3"
                                                >
                                                    <div>
                                                        <p className="text-sm font-medium">
                                                            {attendee.name}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {alreadyCheckedIn
                                                                ? `Checked in ${formatDate(attendee.checked_in_at)}`
                                                                : pending
                                                                  ? 'Waiting to sync'
                                                                  : 'Not checked in'}
                                                        </p>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={
                                                            alreadyCheckedIn ||
                                                            pending
                                                        }
                                                        onClick={() =>
                                                            enqueueToken(
                                                                attendee.qr_token,
                                                                'manual',
                                                            )
                                                        }
                                                    >
                                                        Check in
                                                    </Button>
                                                </li>
                                            );
                                        })
                                    )}
                                </ul>
                            )}
                        </div>
                    </article>

                    <article className="space-y-4 rounded-xl border p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">
                                    Pending check-ins ({queue.length})
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Saved locally until the server confirms
                                    them.
                                </p>
                            </div>
                            <Button
                                type="button"
                                onClick={syncCheckins}
                                disabled={!online || busy || queue.length === 0}
                            >
                                {busy ? 'Syncing…' : 'Sync check-ins'}
                            </Button>
                        </div>

                        {error && (
                            <p
                                role="alert"
                                className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                        {feedback && (
                            <p
                                role="status"
                                className="rounded-lg bg-muted p-3 text-sm"
                            >
                                {feedback}
                            </p>
                        )}

                        {queue.length === 0 ? (
                            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                                No check-ins are waiting to sync.
                            </p>
                        ) : (
                            <ul className="divide-y rounded-lg border">
                                {queue
                                    .slice(-20)
                                    .reverse()
                                    .map((checkin) => (
                                        <li
                                            key={checkin.client_id}
                                            className="flex flex-wrap items-center justify-between gap-2 p-3"
                                        >
                                            <div>
                                                <p className="text-sm font-medium">
                                                    {checkin.name}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {checkin.method === 'qr'
                                                        ? 'QR scan'
                                                        : 'Manual'}{' '}
                                                    ·{' '}
                                                    {formatDate(
                                                        checkin.scanned_at,
                                                    )}
                                                </p>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {online
                                                    ? 'Ready to sync'
                                                    : 'Saved offline'}
                                            </span>
                                        </li>
                                    ))}
                            </ul>
                        )}
                    </article>
                </section>

                <section className="space-y-4 rounded-xl border p-5">
                    <div>
                        <h2 className="font-semibold">Attendance report</h2>
                        <p className="text-sm text-muted-foreground">
                            Confirmed and paid attendees only.
                        </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[
                            ['Eligible attendees', report.eligible],
                            ['Checked in', report.checked_in],
                            ['Remaining', report.remaining],
                        ].map(([label, count]) => (
                            <div
                                key={label}
                                className="rounded-lg bg-muted/50 p-4"
                            >
                                <p className="text-sm text-muted-foreground">
                                    {label}
                                </p>
                                <p className="text-2xl font-semibold">
                                    {count}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <div className="space-y-2">
                            <h3 className="text-sm font-medium">
                                Check-ins by entry point
                            </h3>
                            {report.by_entry_point.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No check-ins recorded yet.
                                </p>
                            ) : (
                                <ul className="divide-y rounded-lg border">
                                    {report.by_entry_point.map((entry) => (
                                        <li
                                            key={entry.entry_point}
                                            className="flex justify-between gap-3 p-3 text-sm"
                                        >
                                            <span>{entry.entry_point}</span>
                                            <span className="font-medium">
                                                {entry.count}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-sm font-medium">
                                Recent check-ins
                            </h3>
                            {report.recent.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Recent attendance will appear here.
                                </p>
                            ) : (
                                <ul className="divide-y rounded-lg border">
                                    {report.recent.map((checkin, index) => (
                                        <li
                                            key={`${checkin.name}-${checkin.scanned_at}-${index}`}
                                            className="grid gap-1 p-3 text-sm"
                                        >
                                            <div className="flex flex-wrap justify-between gap-2">
                                                <span className="font-medium">
                                                    {checkin.name}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {formatDate(
                                                        checkin.scanned_at,
                                                    )}
                                                </span>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {checkin.entry_point} ·{' '}
                                                {checkin.method} ·{' '}
                                                {checkin.scanner}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
