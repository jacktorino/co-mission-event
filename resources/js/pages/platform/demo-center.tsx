import { Head, router } from '@inertiajs/react';
import { Clapperboard, Database, LogOut, RotateCcw, Sparkles, UserRound } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import demoCenter, { initialize as initializeDemo, reset as resetDemo } from '@/routes/platform/demo-center';

type Props = {
    dataset: {
        id: number;
        name: string;
        status: string;
        initialized_at: string | null;
        reset_at: string | null;
    } | null;
    stats: {
        events: number;
        registrations: number;
        sessions: number;
        programs: number;
        faqs: number;
    };
    roles: Array<{ key: string; label: string; user_id: number | null }>;
    demoMode: { active: boolean; role: string | null; user: { id: number; name: string; email: string } | null };
};

const statLabels: Array<[keyof Props['stats'], string]> = [
    ['events', 'Demo events'],
    ['registrations', 'Registrations'],
    ['sessions', 'Schedule sessions'],
    ['programs', 'Program designs'],
    ['faqs', 'Approved FAQs'],
];

export default function DemoCenter({ dataset, stats, roles, demoMode }: Props) {
    const [busy, setBusy] = useState(false);

    function submit(url: string): void {
        setBusy(true);
        router.post(url, {}, { onFinish: () => setBusy(false), preserveScroll: true });
    }

    function switchRole(role: string): void {
        setBusy(true);
        router.post(demoCenter.role.switch.url(), { role }, { onFinish: () => setBusy(false), preserveScroll: true });
    }

    return (
        <>
            <Head title="Hackathon Demo Center" />
            <div className="flex flex-col gap-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-primary/10 p-3 text-primary"><Clapperboard className="size-6" /></div>
                        <Heading title="Hackathon Demo Center" description="Prepare a realistic, interconnected product demonstration for judges and presenters." />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button disabled={busy} onClick={() => submit(initializeDemo.url())}>
                            <Sparkles className="mr-2 size-4" />
                            {dataset?.status === 'ready' ? 'Reload Demo Data' : 'Initialize Demo'}
                        </Button>
                        <Button variant="outline" disabled={busy || !dataset} onClick={() => {
                            if (window.confirm('Reset only the tracked hackathon demo records?')) submit(resetDemo.url());
                        }}>
                            <RotateCcw className="mr-2 size-4" /> Reset Demo Data
                        </Button>
                    </div>
                </div>

                <Card className="border-primary/20 bg-gradient-to-br from-primary/10 via-background to-violet-500/10">
                    <CardHeader><CardTitle>Demo environment status</CardTitle></CardHeader>
                    <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
                        <span className="inline-flex items-center gap-2"><span className={`size-2 rounded-full ${dataset?.status === 'ready' ? 'bg-emerald-500' : 'bg-amber-500'}`} />{dataset?.status === 'ready' ? 'Ready to present' : 'Not initialized'}</span>
                        <span>{dataset?.initialized_at ? `Last initialized ${new Date(dataset.initialized_at).toLocaleString()}` : 'No demo dataset has been initialized.'}</span>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><UserRound className="size-5 text-primary" /> Presentation role</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">Preview the product as a predefined demo account. Your real Super Admin session remains in control and server permissions are unchanged.</p>
                        <div className="flex flex-wrap gap-2">
                            {roles.map((role) => (
                                <Button key={role.key} variant={demoMode.role === role.key || (!demoMode.role && role.key === 'super_admin') ? 'default' : 'outline'} disabled={busy || (role.key !== 'super_admin' && role.user_id === null)} onClick={() => switchRole(role.key)}>
                                    {role.label}
                                </Button>
                            ))}
                            {demoMode.active && <Button variant="ghost" disabled={busy} onClick={() => submit(demoCenter.role.exit.url())}><LogOut className="mr-2 size-4" /> Exit role</Button>}
                        </div>
                        {demoMode.active && demoMode.user && <p className="text-xs text-muted-foreground">Viewing presentation context as {demoMode.user.name} ({demoMode.user.email}).</p>}
                    </CardContent>
                </Card>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {statLabels.map(([key, label]) => (
                        <Card key={key}><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle></CardHeader><CardContent className="flex items-center gap-3"><Database className="size-5 text-primary" /><span className="text-3xl font-semibold">{stats[key]}</span></CardContent></Card>
                    ))}
                </div>

                <Card>
                    <CardHeader><CardTitle>Presentation workflow</CardTitle></CardHeader>
                    <CardContent className="grid gap-3 text-sm text-muted-foreground md:grid-cols-3">
                        <div><strong className="text-foreground">1. Initialize</strong><p>Create tracked organization, users, events, schedule, programs, registrations, and FAQ content.</p></div>
                        <div><strong className="text-foreground">2. Explore</strong><p>Use the existing event navigation to demonstrate the real modules and records.</p></div>
                        <div><strong className="text-foreground">3. Reset safely</strong><p>Reset removes only records tracked by this demo dataset and preserves unrelated data.</p></div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
