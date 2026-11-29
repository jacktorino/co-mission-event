import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';

type CertificateDetails = {
    identifier: string;
    issued_at: string;
    event_title: string;
    event_date: string;
    recipient_name: string;
    template: 'classic' | 'modern' | 'minimal';
    title: string;
    message: string;
    signer_name: string | null;
    signer_title: string | null;
    accent_color: string;
    verification_url: string;
};

export default function CertificateShow({
    certificate,
}: {
    certificate: CertificateDetails;
}) {
    return (
        <>
            <Head
                title={`${certificate.title} · ${certificate.recipient_name}`}
            />
            <main className="mx-auto grid min-h-screen w-full max-w-5xl content-center gap-6 px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <div>
                        <p className="font-semibold">Verified certificate</p>
                        <p className="text-sm text-muted-foreground">
                            ID: {certificate.identifier}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" asChild>
                            <a href={certificate.verification_url}>
                                Verification link
                            </a>
                        </Button>
                        <Button onClick={() => window.print()}>
                            Print certificate
                        </Button>
                    </div>
                </div>
                <article
                    className={`relative grid min-h-[32rem] place-content-center justify-items-center gap-5 overflow-hidden border-4 bg-white px-8 py-12 text-center text-zinc-900 shadow-lg print:min-h-0 print:shadow-none ${certificate.template === 'minimal' ? 'border-transparent' : ''}`}
                    style={{
                        borderColor:
                            certificate.template === 'minimal'
                                ? 'transparent'
                                : certificate.accent_color,
                    }}
                >
                    {certificate.template === 'modern' && (
                        <div
                            className="absolute inset-x-0 top-0 h-4"
                            style={{
                                backgroundColor: certificate.accent_color,
                            }}
                        />
                    )}
                    <p className="text-xs font-semibold tracking-[0.3em] text-zinc-500 uppercase">
                        {certificate.event_title}
                    </p>
                    <h1
                        className="text-3xl font-bold sm:text-4xl"
                        style={{ color: certificate.accent_color }}
                    >
                        {certificate.title}
                    </h1>
                    <p className="text-sm text-zinc-600">
                        This certificate is presented to
                    </p>
                    <p className="font-serif text-4xl font-semibold sm:text-5xl">
                        {certificate.recipient_name}
                    </p>
                    <p className="max-w-2xl text-base leading-relaxed text-zinc-700">
                        {certificate.message}{' '}
                        <span className="font-semibold">
                            {certificate.event_title}
                        </span>{' '}
                        on{' '}
                        {new Intl.DateTimeFormat(undefined, {
                            dateStyle: 'long',
                            timeZone: 'UTC',
                        }).format(
                            new Date(`${certificate.event_date}T00:00:00Z`),
                        )}
                        .
                    </p>
                    <div className="mt-4 min-w-56 border-t border-zinc-400 pt-3">
                        <p className="font-semibold">
                            {certificate.signer_name || 'Event Organizer'}
                        </p>
                        <p className="text-sm text-zinc-600">
                            {certificate.signer_title || 'Organizer'}
                        </p>
                    </div>
                    <footer className="absolute inset-x-0 bottom-3 flex flex-wrap justify-center gap-x-5 text-xs text-zinc-500">
                        <span>Certificate ID: {certificate.identifier}</span>
                        <span>
                            Issued{' '}
                            {new Intl.DateTimeFormat(undefined, {
                                dateStyle: 'medium',
                            }).format(new Date(certificate.issued_at))}
                        </span>
                    </footer>
                </article>
                <p className="text-center text-sm text-muted-foreground print:hidden">
                    This certificate ID is valid. Share this page to verify its
                    authenticity.
                </p>
                <Link
                    href="/"
                    className="text-center text-sm text-primary hover:underline print:hidden"
                >
                    Return to events
                </Link>
            </main>
            <style>
                {
                    '@media print { @page { size: landscape; margin: 12mm; } body { background: white !important; } }'
                }
            </style>
        </>
    );
}
