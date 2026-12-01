import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Home, ShieldAlert } from 'lucide-react';
import { dashboard } from '@/routes';
import { Button } from '@/components/ui/button';

type ForbiddenPageProps = {
    message?: string;
};

export default function Forbidden({ message }: ForbiddenPageProps) {
    return (
        <>
            <Head title="Access restricted" />
            <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#24104f] px-6 py-12 text-white">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(168,85,247,0.75),transparent_34%),radial-gradient(circle_at_86%_82%,rgba(124,58,237,0.65),transparent_38%),linear-gradient(135deg,#3b147f_0%,#24104f_55%,#160b34_100%)]" />
                <div className="pointer-events-none absolute -top-32 right-[-8rem] size-96 rounded-full bg-fuchsia-400/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-40 left-[-8rem] size-[28rem] rounded-full bg-indigo-400/20 blur-3xl" />

                <section className="relative w-full max-w-lg rounded-3xl border border-white/20 bg-white/10 p-8 text-center shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-12">
                    <div className="mx-auto mb-7 flex size-20 items-center justify-center rounded-2xl bg-white text-purple-700 shadow-lg shadow-black/20">
                        <ShieldAlert className="size-10" strokeWidth={1.8} />
                    </div>
                    <p className="mb-3 text-sm font-semibold tracking-[0.22em] text-purple-200 uppercase">
                        Access restricted
                    </p>
                    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                        This area is not available yet
                    </h1>
                    <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-purple-100/80 sm:text-base">
                        {message ??
                            'You do not have permission to view this page.'}{' '}
                        Ask the event organizer to update your access if you
                        think this is a mistake.
                    </p>
                    <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                        <Button
                            type="button"
                            variant="ghost"
                            className="border border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                            onClick={() => window.history.back()}
                        >
                            <ArrowLeft className="size-4" />
                            Go back
                        </Button>
                        <Button asChild className="bg-white text-purple-800 hover:bg-purple-50">
                            <Link href={dashboard.url()}>
                                <Home className="size-4" />
                                Go to dashboard
                                <ArrowRight className="size-4" />
                            </Link>
                        </Button>
                    </div>
                </section>
            </main>
        </>
    );
}
