import {
    type CSSProperties,
    type DragEvent,
    type FormEvent,
    type MouseEvent as ReactMouseEvent,
    type PointerEvent,
    type ReactElement,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Head, router } from '@inertiajs/react';
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    ArrowDown,
    ArrowUp,
    Bold,
    CalendarDays,
    ChevronDown,
    ChevronRight,
    Copy,
    Download,
    Eye,
    FilePlus2,
    Image as ImageIcon,
    Layers3,
    Minus,
    MousePointer2,
    PanelRight,
    PanelsTopLeft,
    Paintbrush,
    Plus,
    Redo2,
    Save,
    Shapes,
    Sparkles,
    Trash2,
    Type,
    Undo2,
    Upload,
} from 'lucide-react';
import { publish as publishProgramDesign, restore as restoreProgramVersion, unpublish as unpublishProgramDesign, update as updateProgramDesign } from '@/actions/App/Http/Controllers/EventProgramDesignerController';
import EventManagementSidebar from '@/components/event-management-sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type ElementType =
    | 'text'
    | 'shape'
    | 'circle'
    | 'line'
    | 'divider'
    | 'icon'
    | 'sticker'
    | 'table'
    | 'timeline'
    | 'image'
    | 'schedule';
type PageSize = 'a4' | 'letter' | 'custom';
type Orientation = 'portrait' | 'landscape';
type Tab = 'templates' | 'text' | 'elements' | 'images' | 'uploads' | 'schedule' | 'pages';
type DynamicKind = 'event_title' | 'event_date' | 'event_venue' | 'activity_title' | 'activity_description' | 'activity_time' | 'speaker_name' | 'presenter_information' | 'schedule_table' | 'session_list' | 'morning_session' | 'afternoon_session' | 'selected_event_day' | 'selected_session' | 'selected_track';
type SyncMode = 'automatic' | 'manual';
type DynamicBinding = { kind: DynamicKind; sessionId: number | null; dayDate?: string | null; track?: string | null; syncMode: SyncMode };
type ElementContent = Record<string, string | number | null | string[][] | DynamicBinding>;

type ProgramElement = {
    id: string;
    type: ElementType;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    content: ElementContent;
    style: Record<string, string | number>;
};

type ProgramPage = {
    id: string;
    name: string;
    width: number;
    height: number;
    background: string;
    elements: ProgramElement[];
};

type ProgramDocument = {
    active_page_id: string;
    pages: ProgramPage[];
    schedule_fingerprint?: string;
};

type ScheduleItem = {
    id: number;
    title: string;
    description: string | null;
    day_date: string;
    starts_at: string;
    ends_at: string;
    category: string | null;
    track: string | null;
    presenters: string[];
    venue: string | null;
};

type EventDetails = { title: string; venue: string | null };
type ScheduleDay = { id: number; date: string; title: string; description: string | null };

type DesignPayload = {
    id: number;
    name: string;
    page_size: PageSize;
    orientation: Orientation;
    document: ProgramDocument;
    published_version_id: number | null;
} | null;

type InertiaErrors = Record<string, string | string[]>;

type ProgramVersion = {
    id: number;
    version_number: number;
    name: string;
    page_size: PageSize;
    orientation: Orientation;
    published_at: string;
    published_by: string | null;
    document: ProgramDocument;
};

type SelectionMarquee = {
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    additive: boolean;
};

function resolveDynamicBinding(binding: DynamicBinding, event: EventDetails, schedule: ScheduleItem[], scheduleDays: ScheduleDay[] = []): { title: string; schedule: string; details: string; missing: boolean } {
    const scopedSchedule = schedule.filter((item) => (binding.dayDate ? item.day_date === binding.dayDate : true) && (binding.track ? item.track === binding.track : true));
    const session = binding.sessionId === null ? null : scopedSchedule.find((item) => item.id === binding.sessionId);
    const missing = binding.sessionId !== null && !session;
    const sessions = session ? [session] : scopedSchedule;
    const date = session?.day_date ?? scopedSchedule[0]?.day_date;
    const venue = session?.venue ?? event.venue;
    const sessionLines = sessions.map((item) => `${formatScheduleTime(item.starts_at)} - ${formatScheduleTime(item.ends_at)} · ${item.title}`);
    const titles = sessions.map((item) => item.title).join('\n');
    const morning = sessions.filter((item) => item.category?.toLowerCase().includes('morning') || Number(item.starts_at.slice(0, 2)) < 12);
    const afternoon = sessions.filter((item) => item.category?.toLowerCase().includes('afternoon') || Number(item.starts_at.slice(0, 2)) >= 12);
    switch (binding.kind) {
        case 'event_title': return { title: event.title, schedule: '', details: '', missing: false };
        case 'event_date': return { title: date ? formatScheduleDate(date) : 'Event date to be announced', schedule: '', details: '', missing: !date };
        case 'event_venue': return { title: venue ?? 'Venue to be announced', schedule: '', details: '', missing: !venue };
        case 'activity_title': return { title: session?.title ?? 'Activity unavailable', schedule: '', details: '', missing };
        case 'activity_description': return { title: session?.description ?? 'Description unavailable', schedule: '', details: '', missing };
        case 'activity_time': return { title: session ? `${formatScheduleTime(session.starts_at)} - ${formatScheduleTime(session.ends_at)}` : 'Time unavailable', schedule: '', details: '', missing };
        case 'speaker_name': return { title: session?.presenters[0] ?? 'Presenter to be announced', schedule: '', details: '', missing };
        case 'presenter_information': return { title: session?.presenters.join(', ') || 'Presenter information unavailable', schedule: '', details: '', missing };
        case 'schedule_table': return { title: 'Complete schedule', schedule: sessionLines.join('\n'), details: '', missing: schedule.length === 0 };
        case 'session_list': return { title: 'Session list', schedule: titles || 'No sessions scheduled', details: '', missing: schedule.length === 0 };
        case 'morning_session': return { title: 'Morning session', schedule: morning.map((item) => `${formatScheduleTime(item.starts_at)} · ${item.title}`).join('\n') || 'No morning sessions', details: '', missing: morning.length === 0 };
        case 'afternoon_session': return { title: 'Afternoon session', schedule: afternoon.map((item) => `${formatScheduleTime(item.starts_at)} · ${item.title}`).join('\n') || 'No afternoon sessions', details: '', missing: afternoon.length === 0 };
        case 'selected_event_day': { const day = scheduleDays.find((item) => item.date === binding.dayDate); return { title: day?.title ?? binding.dayDate ?? 'Event day to be announced', schedule: day?.description ?? '', details: '', missing: !day && !binding.dayDate }; }
        case 'selected_session': return { title: session?.title ?? 'Session unavailable', schedule: session ? `${formatScheduleTime(session.starts_at)} - ${formatScheduleTime(session.ends_at)}` : '', details: session?.description ?? '', missing };
        case 'selected_track': return { title: binding.track ?? 'Track to be announced', schedule: sessions.map((item) => item.title).join('\n'), details: '', missing: !binding.track || sessions.length === 0 };
    }
}

function syncDynamicDocument(document: ProgramDocument, event: EventDetails, schedule: ScheduleItem[], fingerprint: string, includeManual = false, scheduleDays: ScheduleDay[] = []): ProgramDocument {
    return {
        ...document,
        schedule_fingerprint: fingerprint,
        pages: document.pages.map((page) => ({
            ...page,
            elements: page.elements.map((element) => {
                const binding = element.content.binding as DynamicBinding | undefined;
                if (!binding || (!includeManual && binding.syncMode === 'manual')) return element;
                const resolved = resolveDynamicBinding(binding, event, schedule, scheduleDays);
                return { ...element, content: { ...element.content, title: resolved.title, schedule: resolved.schedule, details: resolved.details, text: resolved.title } };
            }),
        })),
    };
}

function documentHasManualBindings(document: ProgramDocument): boolean {
    return document.pages.some((page) => page.elements.some((element) => (element.content.binding as DynamicBinding | undefined)?.syncMode === 'manual'));
}

const PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number }> = {
    a4: { width: 794, height: 1123 },
    letter: { width: 816, height: 1056 },
    custom: { width: 900, height: 1200 },
};

const sidebarTabs: Array<{ id: Tab; label: string; icon: typeof Type }> = [
    { id: 'templates', label: 'Templates', icon: PanelsTopLeft },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'elements', label: 'Elements', icon: Shapes },
    { id: 'images', label: 'Images', icon: ImageIcon },
    { id: 'uploads', label: 'Uploads', icon: Upload },
    { id: 'schedule', label: 'Schedule', icon: CalendarDays },
    { id: 'pages', label: 'Pages', icon: Layers3 },
];

function createId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function createPage(
    pageSize: PageSize,
    orientation: Orientation,
    name = 'Page 1',
): ProgramPage {
    const dimensions = PAGE_DIMENSIONS[pageSize];
    const isLandscape = orientation === 'landscape';

    return {
        id: createId('page'),
        name,
        width: isLandscape ? dimensions.height : dimensions.width,
        height: isLandscape ? dimensions.width : dimensions.height,
        background: '#ffffff',
        elements: [],
    };
}

function createDocument(
    pageSize: PageSize,
    orientation: Orientation,
): ProgramDocument {
    const page = createPage(pageSize, orientation);

    return { active_page_id: page.id, pages: [page] };
}

function createElement(
    type: ElementType,
    x: number,
    y: number,
    content: ElementContent = {},
): ProgramElement {
    const defaults: Record<ElementType, Pick<ProgramElement, 'width' | 'height' | 'style'>> = {
        text: {
            width: 360,
            height: 72,
            style: {
                color: '#202124',
                fontSize: 32,
                fontFamily: 'Inter, sans-serif',
                fontWeight: 700,
                textAlign: 'left',
                backgroundColor: 'transparent',
                borderColor: 'transparent',
                borderWidth: 0,
                opacity: 1,
            },
        },
        shape: {
            width: 300,
            height: 160,
            style: {
                backgroundColor: '#8b5cf6',
                borderColor: '#7c3aed',
                borderWidth: 0,
                borderRadius: 20,
                opacity: 1,
            },
        },
        circle: {
            width: 180,
            height: 180,
            style: { backgroundColor: '#f59e0b', borderColor: '#d97706', borderWidth: 0, borderRadius: 999, opacity: 1 },
        },
        line: {
            width: 320,
            height: 10,
            style: { backgroundColor: '#8b5cf6', borderColor: '#8b5cf6', borderWidth: 0, opacity: 1 },
        },
        divider: {
            width: 420,
            height: 10,
            style: { backgroundColor: '#c4b5fd', borderColor: '#c4b5fd', borderWidth: 0, opacity: 1 },
        },
        icon: {
            width: 96,
            height: 96,
            style: { color: '#7c3aed', fontSize: 52, backgroundColor: 'transparent', borderColor: 'transparent', borderWidth: 0, opacity: 1 },
        },
        sticker: {
            width: 180,
            height: 80,
            style: { color: '#ffffff', fontSize: 20, fontWeight: 700, backgroundColor: '#ec4899', borderColor: '#be185d', borderWidth: 0, borderRadius: 999, opacity: 1 },
        },
        table: {
            width: 480,
            height: 180,
            style: { color: '#202124', fontSize: 16, backgroundColor: '#ffffff', borderColor: '#c4b5fd', borderWidth: 1, borderRadius: 8, opacity: 1 },
        },
        timeline: {
            width: 480,
            height: 180,
            style: { color: '#202124', fontSize: 16, backgroundColor: '#f5f3ff', borderColor: '#8b5cf6', borderWidth: 1, borderRadius: 12, opacity: 1 },
        },
        image: {
            width: 360,
            height: 220,
            style: {
                backgroundColor: '#e5e7eb',
                borderColor: '#d1d5db',
                borderWidth: 1,
                borderRadius: 14,
                opacity: 1,
            },
        },
        schedule: {
            width: 480,
            height: 150,
            style: {
                color: '#202124',
                fontSize: 20,
                fontFamily: 'Inter, sans-serif',
                fontWeight: 500,
                backgroundColor: '#f5f3ff',
                borderColor: '#c4b5fd',
                borderWidth: 1,
                borderRadius: 16,
                opacity: 1,
            },
        },
    };
    const preset = defaults[type];

    const defaultContent: Record<ElementType, ElementContent> = {
        text: { text: 'New text' },
        shape: {}, circle: {}, line: {}, divider: {}, icon: { icon: '✦' },
        sticker: { text: 'Sticker' },
        table: { rows: [['Time', 'Activity'], ['9:00 AM', 'Opening']] },
        timeline: { title: 'Program timeline', details: 'Add schedule milestones' },
        image: { alt: 'Program image' }, schedule: { title: 'Schedule activity', schedule: '', details: '' },
    };
    const elementContent = { ...defaultContent[type], ...content };

    return {
        id: createId('element'),
        type,
        x,
        y,
        width: preset.width,
        height: preset.height,
        rotation: 0,
        content: {
            ...elementContent,
            field: typeof elementContent.field === 'string' && elementContent.field.trim() !== '' ? elementContent.field : type,
        },
        style: preset.style,
    };
}

function elementText(element: ProgramElement): string {
    return String(element.content[element.type === 'schedule' ? 'title' : 'text'] ?? 'Text element');
}

function withPage(document: ProgramDocument, pageId: string, callback: (page: ProgramPage) => ProgramPage): ProgramDocument {
    return {
        ...document,
        pages: document.pages.map((page) => (page.id === pageId ? callback(page) : page)),
    };
}

function formatScheduleDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(`${value}T12:00:00Z`),
    );
}

function formatScheduleTime(value: string): string {
    const [hour, minute] = value.split(':').map(Number);
    return new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}

function escapeHtml(value: string): string {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function firstInertiaError(errors: InertiaErrors): string | null {
    const firstError = Object.values(errors)[0];

    if (Array.isArray(firstError)) {
        return firstError[0] ?? null;
    }

    return firstError ?? null;
}

function exportElementHtml(element: ProgramElement): string {
    const style = `position:absolute;left:${element.x}px;top:${element.y}px;width:${element.width}px;height:${element.height}px;transform:rotate(${element.rotation}deg);box-sizing:border-box;padding:${element.type === 'line' || element.type === 'divider' ? 0 : 12}px;color:${String(element.style.color ?? '#202124')};font-size:${Number(element.style.fontSize ?? 18)}px;font-family:${String(element.style.fontFamily ?? 'Inter, sans-serif')};font-weight:${Number(element.style.fontWeight ?? 400)};font-style:${String(element.style.fontStyle ?? 'normal')};text-decoration:${String(element.style.textDecoration ?? 'none')};letter-spacing:${Number(element.style.letterSpacing ?? 0)}px;line-height:${Number(element.style.lineHeight ?? 1.3)};text-align:${String(element.style.textAlign ?? 'left')};background:${String(element.style.backgroundColor ?? 'transparent')};border:${Number(element.style.borderWidth ?? 0)}px solid ${String(element.style.borderColor ?? 'transparent')};border-radius:${Number(element.style.borderRadius ?? 0)}px;opacity:${Number(element.style.opacity ?? 1)};overflow:hidden;white-space:pre-wrap;word-break:break-word;`;
    const content = element.content;
    const title = escapeHtml(String(content.title ?? content.text ?? content.icon ?? ''));
    const schedule = escapeHtml(String(content.schedule ?? ''));
    const details = escapeHtml(String(content.details ?? ''));
    if (element.type === 'image' && content.url) return `<div style="${style}"><img src="${escapeHtml(String(content.url))}" alt="${escapeHtml(String(content.alt ?? ''))}" style="width:100%;height:100%;object-fit:${String(element.style.objectFit ?? 'cover')};object-position:${Number(element.style.cropX ?? 50)}% ${Number(element.style.cropY ?? 50)}%;" /></div>`;
    if (['shape', 'circle', 'line', 'divider'].includes(element.type)) return `<div style="${style}"></div>`;
    if (element.type === 'table') {
        const rows = (content.rows as string[][] | undefined) ?? [];
        return `<div style="${style};display:grid;grid-template-columns:repeat(${rows[0]?.length ?? 1},minmax(0,1fr));padding:0;">${rows.flatMap((row) => row.map((cell) => `<div style="border:1px solid currentColor;padding:6px;font-size:12px;">${escapeHtml(cell)}</div>`)).join('')}</div>`;
    }
    return `<div style="${style}"><strong>${title}</strong>${schedule ? `<div style="font-size:.85em;opacity:.8;">${schedule}</div>` : ''}${details ? `<div style="font-size:.75em;opacity:.7;">${details}</div>` : ''}</div>`;
}

function exportPageHtml(page: ProgramPage): string {
    return `<section class="program-page" style="position:relative;width:${page.width}px;height:${page.height}px;background:${page.background};overflow:hidden;">${page.elements.map(exportElementHtml).join('')}</section>`;
}

function templateDocument(
    template: string,
    pageSize: PageSize,
    orientation: Orientation,
    eventTitle: string,
    schedule: ScheduleItem[],
): ProgramDocument {
    const document = createDocument(pageSize, orientation);
    const page = document.pages[0];

    if (template === 'blank') {
        return document;
    }

    const themes: Record<string, { background: string; header: string; accent: string; title: string; subtitle: string; card: string; cardBorder: string; label: string; eyebrow: string; radius: number; scheduleX: number; scheduleY: number; scheduleWidth: number; scheduleGap: number }> = {
        academic: { background: '#f8fafc', header: '#12355b', accent: '#f2b134', title: '#ffffff', subtitle: '#dbeafe', card: '#ffffff', cardBorder: '#bfdbfe', label: '#12355b', eyebrow: 'ACADEMIC CONVOCATION', radius: 14, scheduleX: 72, scheduleY: 350, scheduleWidth: page.width - 144, scheduleGap: 96 },
        seminar: { background: '#fffaf0', header: '#7c2d12', accent: '#f59e0b', title: '#fff7ed', subtitle: '#fed7aa', card: '#ffffff', cardBorder: '#fed7aa', label: '#9a3412', eyebrow: 'LEARNING SESSION', radius: 8, scheduleX: 96, scheduleY: 340, scheduleWidth: page.width - 192, scheduleGap: 92 },
        conference: { background: '#f0fdfa', header: '#115e59', accent: '#2dd4bf', title: '#f0fdfa', subtitle: '#ccfbf1', card: '#ffffff', cardBorder: '#99f6e4', label: '#115e59', eyebrow: 'ANNUAL CONFERENCE', radius: 18, scheduleX: 72, scheduleY: 350, scheduleWidth: page.width - 144, scheduleGap: 96 },
        hackathon: { background: '#111827', header: '#111827', accent: '#22d3ee', title: '#f9fafb', subtitle: '#a5f3fc', card: '#1f2937', cardBorder: '#155e75', label: '#67e8f9', eyebrow: 'BUILD · SHIP · DEMO', radius: 12, scheduleX: 72, scheduleY: 350, scheduleWidth: page.width - 144, scheduleGap: 96 },
        awarding: { background: '#fffbeb', header: '#713f12', accent: '#fbbf24', title: '#fffbeb', subtitle: '#fde68a', card: '#ffffff', cardBorder: '#fcd34d', label: '#92400e', eyebrow: 'RECOGNITION CEREMONY', radius: 22, scheduleX: 84, scheduleY: 350, scheduleWidth: page.width - 168, scheduleGap: 100 },
        workshop: { background: '#f0fdf4', header: '#14532d', accent: '#4ade80', title: '#f0fdf4', subtitle: '#bbf7d0', card: '#ffffff', cardBorder: '#86efac', label: '#166534', eyebrow: 'PRACTICAL WORKSHOP', radius: 16, scheduleX: 72, scheduleY: 350, scheduleWidth: page.width - 144, scheduleGap: 94 },
        traditional: { background: '#fff7ed', header: '#881337', accent: '#fb7185', title: '#fff1f2', subtitle: '#fecdd3', card: '#fffaf5', cardBorder: '#fda4af', label: '#9f1239', eyebrow: 'CEREMONIAL PROGRAM', radius: 4, scheduleX: 84, scheduleY: 350, scheduleWidth: page.width - 168, scheduleGap: 100 },
    };
    const theme = themes[template] ?? themes.academic;
    page.background = theme.background;

    const header = createElement('shape', 0, 0, {});
    header.width = page.width;
    header.height = 286;
    header.style = { ...header.style, backgroundColor: theme.header, borderColor: theme.header, borderRadius: 0 };
    const accent = createElement('shape', 0, 0, {});
    accent.width = Math.max(18, page.width * 0.12);
    accent.height = 286;
    accent.style = { ...accent.style, backgroundColor: theme.accent, borderColor: theme.accent, borderRadius: 0 };
    const eyebrow = createElement('text', 72, 48, { text: theme.eyebrow });
    eyebrow.width = page.width - 144;
    eyebrow.height = 30;
    eyebrow.style = { ...eyebrow.style, color: theme.accent, fontSize: 16, fontWeight: 700, letterSpacing: 2 };
    const title = createElement('text', 72, 92, { text: eventTitle });
    title.width = page.width - 144;
    title.height = 72;
    title.style = { ...title.style, color: theme.title, fontSize: template === 'hackathon' ? 48 : 44, fontWeight: 700 };
    const subtitle = createElement('text', 72, 184, { text: template === 'academic' ? 'Program of activities' : `${template.charAt(0).toUpperCase()}${template.slice(1)} program flow` });
    subtitle.width = page.width - 144;
    subtitle.height = 48;
    subtitle.style = { ...subtitle.style, color: theme.subtitle, fontSize: 22, fontWeight: 500 };
    const rule = createElement('divider', 72, 272, {});
    rule.width = page.width - 144;
    rule.height = 10;
    rule.style = { ...rule.style, backgroundColor: theme.accent, borderColor: theme.accent };
    const meta = createElement('text', 72, 300, {
        text: `${schedule[0]?.day_date ?? 'Date to be announced'}  ·  ${schedule.length || 'No'} scheduled session${schedule.length === 1 ? '' : 's'}`,
    });
    meta.width = page.width - 144;
    meta.height = 32;
    meta.style = { ...meta.style, color: theme.label, fontSize: 15, fontWeight: 600 };
    const footer = createElement('shape', 0, page.height - 72, {});
    footer.width = page.width;
    footer.height = 72;
    footer.style = { ...footer.style, backgroundColor: theme.header, borderColor: theme.header, borderRadius: 0 };
    const footerText = createElement('text', 72, page.height - 56, { text: 'Event program  ·  Keep this page close' });
    footerText.width = page.width - 144;
    footerText.height = 32;
    footerText.style = { ...footerText.style, color: theme.subtitle, fontSize: 14, fontWeight: 500 };
    const emblem = createElement('circle', page.width - 142, 64, {});
    emblem.width = 72;
    emblem.height = 72;
    emblem.style = { ...emblem.style, backgroundColor: 'transparent', borderColor: theme.accent, borderWidth: 3, borderRadius: 999 };
    page.elements.push(header, accent, eyebrow, title, subtitle, rule, meta, footer, footerText, emblem);

    schedule.slice(0, 6).forEach((item, index) => {
        const scheduleElement = createElement('schedule', theme.scheduleX, theme.scheduleY + index * theme.scheduleGap, {
            title: item.title,
            schedule: `${formatScheduleTime(item.starts_at)} - ${formatScheduleTime(item.ends_at)}`,
            details: [item.category, item.venue, item.presenters.join(', ')].filter(Boolean).join(' · '),
        });
        scheduleElement.width = theme.scheduleWidth;
        scheduleElement.height = 76;
        scheduleElement.style = {
            ...scheduleElement.style,
            backgroundColor: theme.card,
            borderColor: theme.cardBorder,
            borderRadius: theme.radius,
            color: theme.label,
            fontSize: 18,
        };
        page.elements.push(scheduleElement);
    });

    return document;
}

export default function EventProgramDesigner({
    event,
    eventNavigation,
    design,
    schedule,
    scheduleDays,
    scheduleFingerprint,
    scheduleChanged,
    versionHistory,
    unpublishedChanges,
}: {
    event: { id: number; title: string; timezone: string; venue: string | null };
    eventNavigation: {
        id: number;
        title: string;
        status: 'draft' | 'published' | 'archived';
        can_edit: boolean;
        can_manage_registrations: boolean;
        can_manage_attendees: boolean;
        can_manage_schedule: boolean;
        can_manage_tickets: boolean;
        can_check_in: boolean;
        pending_payments?: number;
        pending_registrations?: number;
    };
    design: DesignPayload;
    schedule: ScheduleItem[];
    scheduleDays: ScheduleDay[];
    scheduleFingerprint: string;
    scheduleChanged: boolean;
    versionHistory: ProgramVersion[];
    unpublishedChanges: boolean;
}) {
    const initialPageSize = design?.page_size ?? 'a4';
    const initialOrientation = design?.orientation ?? 'portrait';
    const [name, setName] = useState(design?.name ?? `${event.title} program`);
    const [pageSize, setPageSize] = useState<PageSize>(initialPageSize);
    const [orientation, setOrientation] = useState<Orientation>(initialOrientation);
    const [document, setDocument] = useState<ProgramDocument>(() => {
        const source = design?.document ?? createDocument(initialPageSize, initialOrientation);
        const synced = syncDynamicDocument(source, event, schedule, scheduleFingerprint, false, scheduleDays);
        return scheduleChanged && documentHasManualBindings(source) ? { ...synced, schedule_fingerprint: source.schedule_fingerprint } : synced;
    });
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [activeTab, setActiveTab] = useState<Tab>('templates');
    const [zoom, setZoom] = useState(0.65);
    const [snapToGrid, setSnapToGrid] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState(design ? 'Saved' : 'Not saved yet');
    const [past, setPast] = useState<ProgramDocument[]>([]);
    const [future, setFuture] = useState<ProgramDocument[]>([]);
    const [urlInput, setUrlInput] = useState('');
    const [manualSyncPending, setManualSyncPending] = useState(scheduleChanged);
    const [scheduleSyncMode, setScheduleSyncMode] = useState<SyncMode>('automatic');
    const [selectedScheduleId, setSelectedScheduleId] = useState(String(schedule[0]?.id ?? ''));
    const [selectedDayDate, setSelectedDayDate] = useState(scheduleDays[0]?.date ?? schedule[0]?.day_date ?? '');
    const [selectedTrack, setSelectedTrack] = useState(schedule.find((item) => item.track)?.track ?? '');
    const [previewDocument, setPreviewDocument] = useState<ProgramDocument | null>(null);
    const [templatePreview, setTemplatePreview] = useState<{ name: string; document: ProgramDocument } | null>(null);
    const [showPublishedHistory, setShowPublishedHistory] = useState(false);
    const [canvasContextMenu, setCanvasContextMenu] = useState<{ x: number; y: number } | null>(null);
    const [selectionMarquee, setSelectionMarquee] = useState<SelectionMarquee | null>(null);
    const canvasRef = useRef<HTMLDivElement>(null);
    const documentRef = useRef(document);
    const initialSaveRef = useRef(true);
    const copiedElementRef = useRef<ProgramElement | null>(null);
    const interactionRef = useRef<{
        mode: 'move' | 'resize';
        id: string;
        startX: number;
        startY: number;
        original: ProgramDocument;
        originalElement: ProgramElement;
    } | null>(null);

    function snap(value: number): number {
        return snapToGrid ? Math.round(value / 8) * 8 : value;
    }

    useEffect(() => {
        documentRef.current = document;
    }, [document]);

    const visibleDocument = previewDocument ?? document;
    const activePage = useMemo(
        () => visibleDocument.pages.find((page) => page.id === visibleDocument.active_page_id) ?? visibleDocument.pages[0],
        [visibleDocument],
    );
    const selectedId = selectedIds[0] ?? null;
    const selectedElement = activePage?.elements.find((element) => element.id === selectedId) ?? null;
    const selectedElements = activePage?.elements.filter((element) => selectedIds.includes(element.id)) ?? [];

    function commit(next: ProgramDocument): void {
        setPast((items) => [...items, documentRef.current].slice(-50));
        setFuture([]);
        setDocument(next);
    }

    function updateActivePage(callback: (page: ProgramPage) => ProgramPage): void {
        commit(withPage(documentRef.current, documentRef.current.active_page_id, callback));
    }

    function updateSelectedElement(patch: Partial<ProgramElement>): void {
        if (!selectedElement) {
            return;
        }

        updateActivePage((page) => ({
            ...page,
            elements: page.elements.map((element) =>
                element.id === selectedElement.id ? { ...element, ...patch } : element,
            ),
        }));
    }

    function updateSelectedContent(key: string, value: string | number | string[][] | DynamicBinding): void {
        if (!selectedElement) {
            return;
        }

        updateSelectedElement({
            content: { ...selectedElement.content, [key]: value },
        });
    }

    function tableRows(): string[][] {
        return (selectedElement?.content.rows as string[][] | undefined) ?? [['Time', 'Activity'], ['9:00 AM', 'Opening']];
    }

    function updateTableRows(rows: string[][]): void {
        updateSelectedContent('rows', rows);
        updateSelectedElement({ height: Math.max(80, rows.length * 42) });
    }

    function addTableRow(): void {
        const rows = tableRows();
        updateTableRows([...rows, rows[0].map(() => '')]);
    }

    function addTableColumn(): void {
        updateTableRows(tableRows().map((row) => [...row, '']));
    }

    function deleteTableRow(): void {
        const rows = tableRows();
        if (rows.length > 1) updateTableRows(rows.slice(0, -1));
    }

    function deleteTableColumn(): void {
        const rows = tableRows();
        if ((rows[0]?.length ?? 0) > 1) updateTableRows(rows.map((row) => row.slice(0, -1)));
    }

    function updateSelectedStyle(key: string, value: string | number): void {
        if (!selectedElement) {
            return;
        }

        updateSelectedElement({
            style: { ...selectedElement.style, [key]: value },
        });
    }

    function addElement(type: ElementType, content: ElementContent = {}): void {
        const element = createElement(type, 72 + activePage.elements.length * 12, 72 + activePage.elements.length * 12, content);
        updateActivePage((page) => ({ ...page, elements: [...page.elements, element] }));
        setSelectedIds([element.id]);
    }

    function handlePaletteDragStart(event: DragEvent<HTMLButtonElement>, type: ElementType, binding?: DynamicBinding): void {
        if (binding) {
            event.dataTransfer.setData('application/x-program-dynamic', JSON.stringify(binding));
        } else {
            event.dataTransfer.setData('application/x-program-element', type);
        }
        event.dataTransfer.effectAllowed = 'copy';
    }

    function addDynamicElement(kind: DynamicKind, sessionId: number | null = null, dayDate: string | null = null, track: string | null = null): void {
        const binding: DynamicBinding = { kind, sessionId, dayDate, track, syncMode: scheduleSyncMode };
        const resolved = resolveDynamicBinding(binding, event, schedule, scheduleDays);
        addElement('schedule', { binding, title: resolved.title, schedule: resolved.schedule, details: resolved.details });
    }

    function syncDynamicElements(): void {
        const next = syncDynamicDocument(documentRef.current, event, schedule, scheduleFingerprint, true, scheduleDays);
        commit(next);
        setManualSyncPending(false);
    }

    function unlinkDynamicElement(): void {
        if (!selectedElement) return;
        const binding = selectedElement.content.binding as DynamicBinding | undefined;
        if (!binding) return;
        const resolved = resolveDynamicBinding(binding, event, schedule, scheduleDays);
        updateSelectedElement({ type: 'text', content: { text: [resolved.title, resolved.schedule, resolved.details].filter(Boolean).join('\n') } });
    }

    function handleCanvasDrop(dropEvent: DragEvent<HTMLDivElement>): void {
        dropEvent.preventDefault();
        const dynamicData = dropEvent.dataTransfer.getData('application/x-program-dynamic');
        const type = dropEvent.dataTransfer.getData('application/x-program-element') as ElementType;
        if ((!type && !dynamicData) || !canvasRef.current) {
            return;
        }
        const bounds = canvasRef.current.getBoundingClientRect();
        const x = Math.max(0, (dropEvent.clientX - bounds.left) / zoom);
        const y = Math.max(0, (dropEvent.clientY - bounds.top) / zoom);
        if (dynamicData) {
            const binding = JSON.parse(dynamicData) as DynamicBinding;
            const resolved = resolveDynamicBinding(binding, event, schedule, scheduleDays);
            const element = createElement('schedule', x, y, { binding, title: resolved.title, schedule: resolved.schedule, details: resolved.details });
            commit(withPage(documentRef.current, documentRef.current.active_page_id, (page) => ({ ...page, elements: [...page.elements, element] })));
            setSelectedIds([element.id]);
            return;
        }
        const element = createElement(type, x, y, type === 'text' ? { text: 'New text' } : {});
        commit(withPage(documentRef.current, documentRef.current.active_page_id, (page) => ({
            ...page,
            elements: [...page.elements, element],
        })));
        setSelectedIds([element.id]);
    }

    function handlePointerDown(event: PointerEvent<HTMLElement>, element: ProgramElement, mode: 'move' | 'resize' = 'move'): void {
        event.stopPropagation();
        if (event.button !== 0) {
            return;
        }
        setSelectedIds(event.ctrlKey || event.metaKey
            ? selectedIds.includes(element.id)
                ? selectedIds.filter((id) => id !== element.id)
                : [...selectedIds, element.id]
            : [element.id]);
        interactionRef.current = {
            mode,
            id: element.id,
            startX: event.clientX,
            startY: event.clientY,
            original: documentRef.current,
            originalElement: element,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function canvasPoint(event: PointerEvent<HTMLDivElement>): { x: number; y: number } | null {
        if (!canvasRef.current) {
            return null;
        }

        const bounds = canvasRef.current.getBoundingClientRect();

        return {
            x: Math.max(0, Math.min(activePage.width, (event.clientX - bounds.left) / zoom)),
            y: Math.max(0, Math.min(activePage.height, (event.clientY - bounds.top) / zoom)),
        };
    }

    function handleCanvasPointerDown(event: PointerEvent<HTMLDivElement>): void {
        if (previewDocument || event.button !== 0 || event.target !== event.currentTarget) {
            return;
        }

        const point = canvasPoint(event);
        if (!point) {
            return;
        }

        const additive = event.ctrlKey || event.metaKey || event.shiftKey;
        setSelectionMarquee({ startX: point.x, startY: point.y, currentX: point.x, currentY: point.y, additive });
        if (!additive) {
            setSelectedIds([]);
        }
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handleCanvasPointerUp(event: PointerEvent<HTMLDivElement>): void {
        if (!selectionMarquee) {
            handlePointerUp();
            return;
        }

        const point = canvasPoint(event) ?? {
            x: selectionMarquee.currentX,
            y: selectionMarquee.currentY,
        };
        const left = Math.min(selectionMarquee.startX, point.x);
        const right = Math.max(selectionMarquee.startX, point.x);
        const top = Math.min(selectionMarquee.startY, point.y);
        const bottom = Math.max(selectionMarquee.startY, point.y);
        const intersects = activePage.elements
            .filter((element) => element.x < right && element.x + element.width > left && element.y < bottom && element.y + element.height > top)
            .map((element) => element.id);

        setSelectedIds((current) => selectionMarquee.additive
            ? [...new Set([...current, ...intersects])]
            : intersects);
        setSelectionMarquee(null);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
        if (selectionMarquee) {
            const point = canvasPoint(event);
            if (point) {
                setSelectionMarquee((current) => current ? { ...current, currentX: point.x, currentY: point.y } : null);
            }
            return;
        }

        const interaction = interactionRef.current;
        if (!interaction || !canvasRef.current) {
            return;
        }
        const deltaX = (event.clientX - interaction.startX) / zoom;
        const deltaY = (event.clientY - interaction.startY) / zoom;
        setDocument((current) => withPage(current, current.active_page_id, (page) => ({
            ...page,
            elements: page.elements.map((element) => {
                if (interaction.mode !== 'move' && element.id !== interaction.id) {
                    return element;
                }
                const originalElement = interaction.original.pages
                    .find((item) => item.id === page.id)
                    ?.elements.find((item) => item.id === element.id) ?? interaction.originalElement;
                return interaction.mode === 'move'
                    ? (selectedIds.includes(element.id) || element.id === interaction.id)
                        ? { ...element, x: Math.max(0, snap(originalElement.x + deltaX)), y: Math.max(0, snap(originalElement.y + deltaY)) }
                        : element
                    : { ...element, width: Math.max(20, snap(interaction.originalElement.width + deltaX)), height: Math.max(20, snap(interaction.originalElement.height + deltaY)) };
            }),
        })));
    }

    function handlePointerUp(): void {
        const interaction = interactionRef.current;
        interactionRef.current = null;
        if (!interaction) {
            return;
        }
        setPast((items) => [...items, interaction.original].slice(-50));
        setFuture([]);
    }

    function updateInlineText(elementId: string, value: string, width?: number, height?: number): void {
        setDocument((current) => withPage(current, current.active_page_id, (page) => ({
            ...page,
            elements: page.elements.map((element) => element.id === elementId
                ? {
                    ...element,
                    ...(width !== undefined ? { width } : {}),
                    ...(height !== undefined ? { height } : {}),
                    content: { ...element.content, text: value },
                }
                : element),
        })));
    }

    function undo(): void {
        const previous = past.at(-1);
        if (!previous) {
            return;
        }
        setFuture((items) => [documentRef.current, ...items]);
        setPast((items) => items.slice(0, -1));
        setDocument(previous);
    }

    function redo(): void {
        const next = future[0];
        if (!next) {
            return;
        }
        setPast((items) => [...items, documentRef.current]);
        setFuture((items) => items.slice(1));
        setDocument(next);
    }

    function deleteSelected(): void {
        if (selectedIds.length === 0) {
            return;
        }
        updateActivePage((page) => ({ ...page, elements: page.elements.filter((element) => !selectedIds.includes(element.id)) }));
        setSelectedIds([]);
    }

    function duplicateSelected(): void {
        if (!selectedElement) {
            return;
        }
        const duplicate = { ...selectedElement, id: createId('element'), x: selectedElement.x + 24, y: selectedElement.y + 24 };
        updateActivePage((page) => ({ ...page, elements: [...page.elements, duplicate] }));
        setSelectedIds([duplicate.id]);
    }

    function copySelected(): void {
        if (selectedElement) {
            copiedElementRef.current = selectedElement;
        }
        setCanvasContextMenu(null);
    }

    function pasteCopied(): void {
        if (!copiedElementRef.current) {
            return;
        }
        const duplicate = { ...copiedElementRef.current, id: createId('element'), x: copiedElementRef.current.x + 28, y: copiedElementRef.current.y + 28 };
        updateActivePage((page) => ({ ...page, elements: [...page.elements, duplicate] }));
        setSelectedIds([duplicate.id]);
        setCanvasContextMenu(null);
    }

    function handleCanvasContextMenu(event: ReactMouseEvent<HTMLDivElement>): void {
        if (previewDocument) {
            return;
        }
        event.preventDefault();
        setCanvasContextMenu({
            x: Math.min(event.clientX, window.innerWidth - 224),
            y: Math.min(event.clientY, window.innerHeight - 300),
        });
    }

    function groupSelected(): void {
        if (selectedIds.length < 2) {
            return;
        }
        const groupId = createId('group');
        updateActivePage((page) => ({
            ...page,
            elements: page.elements.map((element) => selectedIds.includes(element.id)
                ? { ...element, content: { ...element.content, groupId } }
                : element),
        }));
    }

    function ungroupSelected(): void {
        if (selectedIds.length === 0) {
            return;
        }
        updateActivePage((page) => ({
            ...page,
            elements: page.elements.map((element) => {
                if (!selectedIds.includes(element.id)) {
                    return element;
                }
                const content = { ...element.content };
                delete content.groupId;
                return { ...element, content };
            }),
        }));
    }

    function alignSelected(alignment: 'left' | 'center' | 'right'): void {
        if (selectedElements.length < 2) {
            return;
        }
        const left = Math.min(...selectedElements.map((element) => element.x));
        const right = Math.max(...selectedElements.map((element) => element.x + element.width));
        const center = (left + right) / 2;
        updateActivePage((page) => ({
            ...page,
            elements: page.elements.map((element) => selectedIds.includes(element.id)
                ? { ...element, x: alignment === 'left' ? left : alignment === 'right' ? right - element.width : center - element.width / 2 }
                : element),
        }));
    }

    function addPage(): void {
        const page = createPage(pageSize, orientation, `Page ${document.pages.length + 1}`);
        commit({ ...document, active_page_id: page.id, pages: [...document.pages, page] });
        setSelectedIds([]);
    }

    function duplicatePage(): void {
        const duplicate = { ...activePage, id: createId('page'), name: `${activePage.name} copy`, elements: activePage.elements.map((element) => ({ ...element, id: createId('element') })) };
        commit({ ...document, active_page_id: duplicate.id, pages: [...document.pages, duplicate] });
        setSelectedIds([]);
    }

    function deletePage(): void {
        if (document.pages.length === 1) {
            return;
        }
        const remaining = document.pages.filter((page) => page.id !== activePage.id);
        commit({ ...document, active_page_id: remaining[0].id, pages: remaining });
        setSelectedIds([]);
    }

    function movePage(index: number, direction: -1 | 1): void {
        const target = index + direction;
        if (target < 0 || target >= document.pages.length) {
            return;
        }
        const pages = [...document.pages];
        [pages[index], pages[target]] = [pages[target], pages[index]];
        commit({ ...document, pages });
    }

    function changePageSize(value: PageSize): void {
        const dimensions = PAGE_DIMENSIONS[value];
        setPageSize(value);
        updateActivePage((page) => ({
            ...page,
            width: orientation === 'landscape' ? dimensions.height : dimensions.width,
            height: orientation === 'landscape' ? dimensions.width : dimensions.height,
        }));
    }

    function changeOrientation(value: Orientation): void {
        setOrientation(value);
        updateActivePage((page) => ({ ...page, width: page.height, height: page.width }));
    }

    function applyTemplate(template: string): void {
        const next = {
            ...templateDocument(template, pageSize, orientation, event.title, schedule),
            schedule_fingerprint: scheduleFingerprint,
        };
        commit(next);
        setSelectedIds([]);
    }

    function saveDesign(snapshot = documentRef.current, afterSave?: () => void): void {
        setIsSaving(true);
        const saveDocument: ProgramDocument = {
            ...snapshot,
            schedule_fingerprint: snapshot.schedule_fingerprint ?? scheduleFingerprint,
            pages: snapshot.pages.map((page) => ({
                ...page,
                elements: page.elements.map((element) => ({
                    ...element,
                    width: Math.max(10, element.width),
                    height: Math.max(10, element.height),
                    content: {
                        ...element.content,
                        field: typeof element.content.field === 'string' && element.content.field.trim() !== ''
                            ? element.content.field
                            : element.type,
                    },
                })),
            })),
        };
        router.put(updateProgramDesign.url(event.id), {
            name,
            page_size: pageSize,
            orientation,
            document: saveDocument,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setLastSaved('Saved just now');
                setIsSaving(false);
                afterSave?.();
            },
            onError: (errors) => {
                setLastSaved(firstInertiaError(errors as InertiaErrors) ?? 'Save failed');
                setIsSaving(false);
            },
        });
    }

    function openPrintPreview(snapshot: ProgramDocument): void {
        const printWindow = window.open('', '_blank', 'noopener,noreferrer');
        if (!printWindow) {
            window.alert('Allow pop-ups to export the program.');
            return;
        }
        const pages = snapshot.pages.map(exportPageHtml).join('');
        printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(name)}</title><style>@page{size:auto;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff;font-family:Inter,Arial,sans-serif}.program-page{break-after:page;page-break-after:always}.program-page:last-child{break-after:auto;page-break-after:auto}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body>${pages}</body></html>`);
        printWindow.document.close();
        printWindow.focus();
        printWindow.addEventListener('load', () => printWindow.print(), { once: true });
    }

    function downloadPng(page: ProgramPage): void {
        const pageHtml = exportPageHtml(page);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}"><foreignObject width="100%" height="100%" requiredExtensions="http://www.w3.org/1999/xhtml"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${page.width}px;height:${page.height}px;font-family:Inter,Arial,sans-serif;">${pageHtml.replace(/^<section[^>]*>|<\/section>$/g, '')}</div></foreignObject></svg>`;
        const image = new Image();
        image.onload = () => {
            const canvas = window.document.createElement('canvas');
            canvas.width = page.width;
            canvas.height = page.height;
            const context = canvas.getContext('2d');
            if (!context) return;
            context.drawImage(image, 0, 0);
            canvas.toBlob((blob) => {
                if (!blob) return;
                const link = window.document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-page-${visibleDocument.pages.indexOf(page) + 1}.png`;
                link.click();
                URL.revokeObjectURL(link.href);
            }, 'image/png');
        };
        image.onerror = () => window.alert('The page could not be rendered as PNG. Check that image URLs allow browser access.');
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }

    function publishDesign(): void {
        if (!design || !window.confirm('Publish this working version to the public event page?')) return;
        saveDesign(documentRef.current, () => {
            router.post(publishProgramDesign.url(event.id), {}, { preserveScroll: true });
        });
    }

    function unpublishDesign(): void {
        if (!window.confirm('Hide the published program from the public event page?')) return;
        router.post(unpublishProgramDesign.url(event.id), {}, { preserveScroll: true });
    }

    function previewWorkingProgram(): void {
        setPreviewDocument(documentRef.current);
    }

    function previewPublishedProgram(): void {
        const version = versionHistory.find((item) => item.id === design?.published_version_id);
        if (version) setPreviewDocument(version.document);
    }

    function restoreVersion(version: ProgramVersion): void {
        router.post(restoreProgramVersion.url([event.id, version.id]), {}, { preserveScroll: true });
    }

    useEffect(() => {
        if (initialSaveRef.current) {
            initialSaveRef.current = false;
            return;
        }
        const timeout = window.setTimeout(() => saveDesign(documentRef.current), 900);
        setLastSaved('Unsaved changes');
        return () => window.clearTimeout(timeout);
    }, [document, name, pageSize, orientation]);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent): void {
            const target = event.target as HTMLElement;
            if (target.matches('input, textarea, select') || target.isContentEditable) {
                return;
            }
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
                event.preventDefault();
                event.shiftKey ? redo() : undo();
            }
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') {
                event.preventDefault();
                redo();
            }
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c' && selectedElement) {
                copiedElementRef.current = selectedElement;
            }
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v' && copiedElementRef.current) {
                event.preventDefault();
                const duplicate = { ...copiedElementRef.current, id: createId('element'), x: copiedElementRef.current.x + 28, y: copiedElementRef.current.y + 28 };
                updateActivePage((page) => ({ ...page, elements: [...page.elements, duplicate] }));
                setSelectedIds([duplicate.id]);
            }
            if (event.key === 'Delete' || event.key === 'Backspace') {
                deleteSelected();
            }
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedElement, selectedId]);

    function handleImageUrlSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (!urlInput.trim()) {
            return;
        }
        addElement('image', { url: urlInput.trim(), alt: 'Program image' });
        setUrlInput('');
    }

    function renderElement(element: ProgramElement): ReactElement {
        const style: CSSProperties = {
            left: element.x,
            top: element.y,
            width: element.width,
            height: element.height,
            transform: `rotate(${element.rotation}deg)`,
            color: String(element.style.color ?? '#202124'),
            fontSize: Number(element.style.fontSize ?? 18),
            fontFamily: String(element.style.fontFamily ?? 'Inter, sans-serif'),
            fontWeight: Number(element.style.fontWeight ?? 400) as CSSProperties['fontWeight'],
            fontStyle: String(element.style.fontStyle ?? 'normal') as CSSProperties['fontStyle'],
            textDecoration: String(element.style.textDecoration ?? 'none'),
            letterSpacing: `${Number(element.style.letterSpacing ?? 0)}px`,
            lineHeight: Number(element.style.lineHeight ?? 1.3),
            textAlign: String(element.style.textAlign ?? 'left') as CSSProperties['textAlign'],
            backgroundColor: String(element.style.backgroundColor ?? 'transparent'),
            borderColor: String(element.style.borderColor ?? 'transparent'),
            borderWidth: Number(element.style.borderWidth ?? 0),
            borderStyle: 'solid',
            borderRadius: Number(element.style.borderRadius ?? 0),
            opacity: Number(element.style.opacity ?? 1),
            objectFit: String(element.style.objectFit ?? 'cover') as CSSProperties['objectFit'],
            objectPosition: `${Number(element.style.cropX ?? 50)}% ${Number(element.style.cropY ?? 50)}%`,
        };
        const selected = selectedIds.includes(element.id);

        return (
            <div
                key={element.id}
                className={`group absolute overflow-visible p-3 select-none ${previewDocument ? 'cursor-default' : 'cursor-pointer'} ${selected ? 'z-20 ring-2 ring-primary ring-offset-2' : 'z-10'} ${element.type === 'line' || element.type === 'divider' ? 'p-0' : ''}`}
                style={style}
                onPointerDown={(event) => { if (!previewDocument) handlePointerDown(event, element); }}
                onClick={(event) => event.stopPropagation()}
                onContextMenu={(event) => {
                    if (!previewDocument) {
                        event.preventDefault();
                        event.stopPropagation();
                        setSelectedIds([element.id]);
                        handleCanvasContextMenu(event);
                    }
                }}
            >
                {element.type === 'text' && <div
                    contentEditable={!previewDocument}
                    suppressContentEditableWarning
                    className={`h-full w-max min-w-full whitespace-pre-wrap break-words ${previewDocument ? 'cursor-default' : 'cursor-text select-text'}`}
                    ref={(editor) => {
                        if (editor && globalThis.document.activeElement !== editor && editor.textContent !== elementText(element)) {
                            editor.textContent = elementText(element);
                        }
                    }}
                    onPointerDown={(event) => {
                        if (!previewDocument) {
                            event.stopPropagation();
                            setSelectedIds([element.id]);
                        }
                    }}
                    onClick={(event) => event.stopPropagation()}
                    onInput={(event: FormEvent<HTMLDivElement>) => {
                        const editor = event.currentTarget;
                        updateInlineText(
                            element.id,
                            editor.textContent ?? '',
                            Math.max(20, editor.scrollWidth + 24),
                            Math.max(20, editor.scrollHeight + 24),
                        );
                    }}
                />}
                {(element.type === 'shape' || element.type === 'circle' || element.type === 'line' || element.type === 'divider') && <div className="h-full w-full" />}
                {element.type === 'icon' && <div className="flex h-full w-full items-center justify-center">{String(element.content.icon ?? '✦')}</div>}
                {element.type === 'sticker' && <div className="flex h-full w-full items-center justify-center text-center">{elementText(element)}</div>}
                {element.type === 'table' && <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${(element.content.rows as string[][] | undefined)?.[0]?.length ?? 2}, minmax(0, 1fr))` }}>{(element.content.rows as string[][] | undefined ?? [['Cell']]).flatMap((row, rowIndex) => row.map((cell, columnIndex) => <div key={`${rowIndex}-${columnIndex}`} className="border border-inherit px-2 py-1 text-xs">{cell}</div>))}</div>}
                {element.type === 'timeline' && <div className="flex h-full items-center gap-3"><div className="h-2 w-full rounded-full bg-primary/30"><div className="h-2 w-1/2 rounded-full bg-primary" /></div><span className="absolute top-2 left-3 font-semibold">{String(element.content.title ?? 'Timeline')}</span><span className="absolute bottom-2 left-3 text-xs opacity-70">{String(element.content.details ?? '')}</span></div>}
                {element.type === 'image' && element.content.url ? (
                    <img src={String(element.content.url)} alt={String(element.content.alt ?? '')} className="h-full w-full" style={{ objectFit: String(element.style.objectFit ?? 'cover') as CSSProperties['objectFit'], objectPosition: `${Number(element.style.cropX ?? 50)}% ${Number(element.style.cropY ?? 50)}%` }} draggable={false} />
                ) : element.type === 'image' ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground"><ImageIcon className="size-8" /><span className="text-xs">Add an image URL</span></div>
                ) : null}
                {element.type === 'schedule' && (
                    <div className="grid h-full content-center gap-1">
                        {element.content.binding && <span className="absolute right-2 top-2 text-[10px] uppercase tracking-wide opacity-60">Dynamic · {String((element.content.binding as DynamicBinding).syncMode)}</span>}
                        <p className="font-semibold">{String(element.content.title ?? 'Schedule activity')}</p>
                        <p className="text-sm opacity-80">{String(element.content.schedule ?? '')}</p>
                        <p className="truncate text-xs opacity-70">{String(element.content.details ?? '')}</p>
                    </div>
                )}
                {selected && (
                    <button
                        type="button"
                        aria-label="Resize element"
                        className="absolute right-[-7px] bottom-[-7px] size-3 cursor-se-resize rounded-sm border-2 border-background bg-primary"
                        onPointerDown={(event) => { if (!previewDocument) handlePointerDown(event, element, 'resize'); }}
                    />
                )}
            </div>
        );
    }

    return (
        <>
            <Head title={`Program designer · ${event.title}`} />
            {templatePreview && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label={`${templatePreview.name} preview`} onClick={() => setTemplatePreview(null)}>
                <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-background shadow-2xl" onClick={(event) => event.stopPropagation()}>
                    <div className="flex items-center justify-between border-b px-5 py-4"><div><p className="font-semibold">{templatePreview.name}</p><p className="text-sm text-muted-foreground">Preview this layout before applying it to your working design.</p></div><Button type="button" variant="ghost" onClick={() => setTemplatePreview(null)}>Close</Button></div>
                    <div className="min-h-0 overflow-auto bg-muted/50 p-6"><div className="mx-auto shadow-xl" style={{ width: templatePreview.document.pages[0].width * 0.5, height: templatePreview.document.pages[0].height * 0.5 }}><div style={{ transform: 'scale(0.5)', transformOrigin: 'top left' }} dangerouslySetInnerHTML={{ __html: exportPageHtml(templatePreview.document.pages[0]) }} /></div></div>
                    <div className="flex justify-end gap-2 border-t px-5 py-4"><Button type="button" variant="outline" onClick={() => setTemplatePreview(null)}>Cancel</Button><Button type="button" onClick={() => { applyTemplate(templatePreview.name.split(' ')[0].toLowerCase()); setTemplatePreview(null); }}>Use this template</Button></div>
                </div>
            </div>}
            <div className="flex min-h-screen flex-col bg-muted/30">
                <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                    <EventManagementSidebar event={eventNavigation} />
                    <main className="flex min-w-0 flex-1 flex-col">
                        {manualSyncPending && <div className="flex items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950"><span>Schedule data changed. Review linked elements before updating this design.</span><Button size="sm" variant="outline" onClick={syncDynamicElements}>Sync linked elements</Button></div>}
                        {previewDocument && <div className="flex items-center justify-between gap-3 border-b border-blue-300 bg-blue-50 px-4 py-2 text-sm text-blue-950"><span>Read-only preview of a published version.</span><Button size="sm" variant="outline" onClick={() => setPreviewDocument(null)}>Exit preview</Button></div>}
                        <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-3 lg:px-6">
                            <div className="flex min-w-0 items-center gap-3">
                                <Paintbrush className="size-5 text-primary" />
                                <div className="min-w-0">
                                    <Input value={name} onChange={(event) => setName(event.target.value)} className="h-8 w-52 border-transparent px-1 text-base font-semibold shadow-none focus-visible:border-input sm:w-72" aria-label="Design name" />
                                    <p className="truncate text-xs text-muted-foreground">{lastSaved}{isSaving ? ' · Saving…' : ''}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={`rounded-full border px-2.5 py-1 text-xs ${unpublishedChanges ? 'border-amber-500/30 bg-amber-500/10 text-amber-700' : design?.published_version_id ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700' : 'border-amber-500/30 bg-amber-500/10 text-amber-700'}`}>{unpublishedChanges ? 'Unpublished changes' : design?.published_version_id ? 'Published' : versionHistory.length > 0 ? 'Unpublished' : 'Draft'}</span>
                                <Button variant="outline" size="sm" onClick={() => saveDesign()} disabled={isSaving || Boolean(previewDocument)}>Save as Draft</Button>
                                <Button variant="outline" size="sm" onClick={previewWorkingProgram} disabled={Boolean(previewDocument)}>Preview Program</Button>
                                {design?.published_version_id && <Button variant="outline" size="sm" onClick={previewPublishedProgram} disabled={Boolean(previewDocument)}>Preview Published</Button>}
                                <Button variant="outline" size="sm" onClick={() => openPrintPreview(visibleDocument)}><Download className="size-4" /> Export PDF / Print</Button>
                                <Button variant="outline" size="sm" onClick={() => downloadPng(activePage)}><Download className="size-4" /> Export PNG</Button>
                                {design?.published_version_id && <Button variant="outline" size="sm" onClick={unpublishDesign} disabled={Boolean(previewDocument)}>Unpublish</Button>}
                                <Button variant="outline" size="sm" onClick={publishDesign} disabled={!design || isSaving || Boolean(previewDocument)}>{design?.published_version_id ? 'Update Published Program' : 'Publish Program'}</Button>
                                <Button variant="outline" size="sm" onClick={undo} disabled={past.length === 0}><Undo2 className="size-4" /> <span className="hidden sm:inline">Undo</span></Button>
                                <Button variant="outline" size="sm" onClick={redo} disabled={future.length === 0}><Redo2 className="size-4" /> <span className="hidden sm:inline">Redo</span></Button>
                                <Button size="sm" onClick={() => saveDesign()} disabled={isSaving}><Save className="size-4" /> Save</Button>
                            </div>
                        </header>
                        <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
                            <aside className="flex shrink-0 overflow-x-auto border-b bg-background xl:w-60 xl:flex-col xl:overflow-visible xl:border-r xl:border-b-0">
                                <nav className="flex gap-1 p-2 xl:grid xl:grid-cols-2 xl:content-start xl:gap-2 xl:p-3" aria-label="Program designer tools">
                                    {sidebarTabs.map(({ id, label, icon: Icon }) => (
                                        <button key={id} type="button" onClick={() => setActiveTab(id)} className={`flex min-w-20 flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs transition-colors xl:min-w-0 ${activeTab === id ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                                            <Icon className="size-5" />{label}
                                        </button>
                                    ))}
                                </nav>
                                <div className="min-h-0 flex-1 overflow-y-auto border-t p-3">
                                    {activeTab === 'templates' && (
                                        <div className="grid gap-3">
                                            <p className="text-xs text-muted-foreground">Start with a polished layout, then customize every element.</p>
                                            {['academic', 'seminar', 'conference', 'hackathon', 'awarding', 'workshop', 'traditional', 'blank'].map((template) => (
                                                <div key={template} className="group relative overflow-hidden rounded-lg border text-left hover:border-primary hover:shadow-sm">
                                                    <button type="button" onClick={() => applyTemplate(template)} className="block w-full text-left">
                                                        <div className={`h-16 ${template === 'blank' ? 'bg-background' : template === 'academic' ? 'bg-gradient-to-br from-slate-900 via-blue-900 to-amber-400' : template === 'seminar' ? 'bg-gradient-to-br from-orange-950 via-orange-700 to-amber-400' : template === 'conference' ? 'bg-gradient-to-br from-teal-950 via-teal-700 to-cyan-300' : template === 'hackathon' ? 'bg-gradient-to-br from-slate-950 via-slate-800 to-cyan-400' : template === 'awarding' ? 'bg-gradient-to-br from-yellow-950 via-amber-700 to-yellow-300' : template === 'workshop' ? 'bg-gradient-to-br from-green-950 via-green-700 to-lime-300' : 'bg-gradient-to-br from-rose-950 via-rose-800 to-pink-300'}`}><div className="m-3 h-2 w-1/2 rounded bg-white/80" /><div className="mx-3 h-1 w-2/3 rounded bg-white/50" /><div className="mx-3 mt-3 h-3 w-4/5 rounded border border-white/40 bg-white/20" /></div>
                                                        <p className="px-3 py-2 text-sm font-medium capitalize">{template === 'blank' ? 'Blank canvas' : `${template} program`}</p>
                                                    </button>
                                                    {template !== 'blank' && <button type="button" aria-label={`Preview ${template} program`} title="Preview template" onClick={(clickEvent) => { clickEvent.stopPropagation(); setTemplatePreview({ name: `${template.charAt(0).toUpperCase()}${template.slice(1)} program`, document: { ...templateDocument(template, pageSize, orientation, event.title, schedule), schedule_fingerprint: scheduleFingerprint } }); }} className="absolute right-2 top-2 rounded-md bg-black/35 p-1.5 text-white opacity-0 transition-opacity hover:bg-black/55 group-hover:opacity-100 focus:opacity-100"><Eye className="size-4" /></button>}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    {activeTab === 'text' && <div className="grid gap-2"><p className="text-xs text-muted-foreground">Add editable typography blocks.</p>{[['Heading', 42, 700], ['Subheading', 28, 600], ['Paragraph', 18, 400], ['Custom text', 24, 500]].map(([label, fontSize, fontWeight]) => <Button key={String(label)} variant="outline" className="justify-start" draggable onDragStart={(event) => handlePaletteDragStart(event, 'text')} onClick={() => addElement('text', { text: String(label), fontSize: Number(fontSize), fontWeight: Number(fontWeight) })}><Type className="size-4" /> {label}</Button>)}</div>}
                                    {activeTab === 'elements' && <div className="grid gap-2"><p className="text-xs text-muted-foreground">Drag or add editable elements.</p>{([['Rectangle', 'shape', Shapes], ['Circle', 'circle', Sparkles], ['Line', 'line', Minus], ['Divider', 'divider', Minus], ['Icon', 'icon', Sparkles], ['Sticker', 'sticker', Sparkles], ['Table', 'table', Layers3], ['Timeline', 'timeline', CalendarDays]] as const).map(([label, type, Icon]) => <Button key={label} variant="outline" className="justify-start" draggable onDragStart={(event) => handlePaletteDragStart(event, type)} onClick={() => addElement(type)}><Icon className="size-4" /> {label}</Button>)}</div>}
                                    {activeTab === 'images' && <form className="grid gap-3" onSubmit={handleImageUrlSubmit}><p className="text-xs text-muted-foreground">Paste an image URL to place it on the canvas.</p><Input value={urlInput} onChange={(event) => setUrlInput(event.target.value)} placeholder="https://…" aria-label="Image URL" /><Button type="submit"><ImageIcon className="size-4" /> Add image</Button></form>}
                                    {activeTab === 'uploads' && <div className="grid gap-3 text-sm"><Upload className="size-8 text-muted-foreground" /><Label htmlFor="program-image-upload" className="cursor-pointer rounded-md border px-3 py-2 text-center hover:bg-muted">Choose image or logo<input id="program-image-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) { window.alert('Choose an image smaller than 10 MB.'); event.currentTarget.value = ''; return; } const reader = new FileReader(); reader.onload = () => addElement('image', { url: String(reader.result), alt: file.name }); reader.readAsDataURL(file); event.currentTarget.value = ''; }} /></Label><p className="text-muted-foreground">PNG, JPEG, WebP, or GIF up to 10 MB.</p></div>}
                                    {activeTab === 'schedule' && <div className="grid gap-3"><p className="text-xs text-muted-foreground">Drag or add linked schedule data. Schedule records remain the source of truth.</p><Select value={scheduleSyncMode} onValueChange={(value) => setScheduleSyncMode(value as SyncMode)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="automatic">Automatic sync</SelectItem><SelectItem value="manual">Manual sync</SelectItem></SelectContent></Select><Select value={selectedScheduleId} onValueChange={setSelectedScheduleId}><SelectTrigger><SelectValue placeholder="Choose an activity" /></SelectTrigger><SelectContent>{schedule.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.title}</SelectItem>)}</SelectContent></Select><Select value={selectedDayDate} onValueChange={setSelectedDayDate}><SelectTrigger><SelectValue placeholder="Choose an event day" /></SelectTrigger><SelectContent>{scheduleDays.map((day) => <SelectItem key={day.date} value={day.date}>{day.title} · {day.date}</SelectItem>)}</SelectContent></Select><Select value={selectedTrack || 'none'} onValueChange={(value) => setSelectedTrack(value === 'none' ? '' : value)}><SelectTrigger><SelectValue placeholder="Choose a track" /></SelectTrigger><SelectContent><SelectItem value="none">All tracks</SelectItem>{[...new Set(schedule.map((item) => item.track).filter((track): track is string => Boolean(track)))].map((track) => <SelectItem key={track} value={track}>{track}</SelectItem>)}</SelectContent></Select><div className="grid gap-2">{([['Event title', 'event_title'], ['Event date', 'event_date'], ['Event venue', 'event_venue'], ['Activity title', 'activity_title'], ['Activity description', 'activity_description'], ['Activity time', 'activity_time'], ['Speaker name', 'speaker_name'], ['Presenter information', 'presenter_information']] as const).map(([label, kind]) => <Button key={kind} variant="outline" className="justify-start" draggable onDragStart={(dragEvent) => handlePaletteDragStart(dragEvent, 'schedule', { kind, sessionId: kind.startsWith('activity') || kind === 'speaker_name' || kind === 'presenter_information' ? Number(selectedScheduleId) || null : null, dayDate: selectedDayDate || null, track: selectedTrack || null, syncMode: scheduleSyncMode })} onClick={() => addDynamicElement(kind, kind.startsWith('activity') || kind === 'speaker_name' || kind === 'presenter_information' ? Number(selectedScheduleId) || null : null, selectedDayDate || null, selectedTrack || null)}><CalendarDays className="size-4" /> {label}</Button>)}{([['Complete schedule table', 'schedule_table'], ['Session list', 'session_list'], ['Morning session', 'morning_session'], ['Afternoon session', 'afternoon_session'], ['Selected event day', 'selected_event_day'], ['Selected session', 'selected_session'], ['Selected track', 'selected_track']] as const).map(([label, kind]) => <Button key={kind} variant="outline" className="justify-start" draggable onDragStart={(dragEvent) => handlePaletteDragStart(dragEvent, 'schedule', { kind, sessionId: kind === 'selected_session' ? Number(selectedScheduleId) || null : null, dayDate: selectedDayDate || null, track: selectedTrack || null, syncMode: scheduleSyncMode })} onClick={() => addDynamicElement(kind, kind === 'selected_session' ? Number(selectedScheduleId) || null : null, selectedDayDate || null, selectedTrack || null)}><CalendarDays className="size-4" /> {label}</Button>)}</div></div>}
                                    {activeTab === 'pages' && <div className="grid gap-2"><Button variant="outline" onClick={addPage}><FilePlus2 className="size-4" /> New page</Button><Button variant="outline" onClick={duplicatePage}><Copy className="size-4" /> Duplicate page</Button><Button variant="outline" onClick={deletePage} disabled={document.pages.length === 1}><Trash2 className="size-4" /> Delete page</Button>{document.pages.map((page, index) => <div key={page.id} className={`grid grid-cols-[1fr_auto] gap-1 rounded-md border p-2 text-xs ${page.id === activePage.id ? 'border-primary bg-primary/10' : ''}`}><button type="button" onClick={() => { setDocument({ ...document, active_page_id: page.id }); setSelectedIds([]); }} className="text-left"><span className="font-medium">{index + 1}. {page.name}</span><span className="block text-muted-foreground">{page.elements.length} elements</span></button><span className="flex"><Button type="button" variant="ghost" size="icon" className="size-7" disabled={index === 0} onClick={() => movePage(index, -1)}><ArrowUp className="size-3" /></Button><Button type="button" variant="ghost" size="icon" className="size-7" disabled={index === document.pages.length - 1} onClick={() => movePage(index, 1)}><ArrowDown className="size-3" /></Button></span></div>)}</div>}
                                </div>
                            </aside>
                            <section className="flex min-h-[620px] min-w-0 flex-1 flex-col bg-muted/50">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-3 py-2">
                                    <div className="flex items-center gap-2 text-sm"><Select value={pageSize} onValueChange={(value) => changePageSize(value as PageSize)}><SelectTrigger className="h-8 w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a4">A4</SelectItem><SelectItem value="letter">Letter</SelectItem><SelectItem value="custom">Custom</SelectItem></SelectContent></Select><div className="flex rounded-md border p-0.5"><Button type="button" variant={orientation === 'portrait' ? 'secondary' : 'ghost'} size="sm" className="h-7" onClick={() => changeOrientation('portrait')}>Portrait</Button><Button type="button" variant={orientation === 'landscape' ? 'secondary' : 'ghost'} size="sm" className="h-7" onClick={() => changeOrientation('landscape')}>Landscape</Button></div><Button type="button" variant={snapToGrid ? 'secondary' : 'ghost'} size="sm" className="h-8" onClick={() => setSnapToGrid((value) => !value)}>Snap {snapToGrid ? 'on' : 'off'}</Button></div>
                                    <div className="flex items-center gap-1"><Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => setZoom((value) => Math.max(0.35, value - 0.1))} aria-label="Zoom out"><Minus className="size-4" /></Button><span className="w-12 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span><Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => setZoom((value) => Math.min(1.3, value + 0.1))} aria-label="Zoom in"><Plus className="size-4" /></Button></div>
                                </div>
                                <div className="min-h-0 flex-1 overflow-auto p-8" onClick={() => { setSelectedIds([]); setCanvasContextMenu(null); }}>
                                    <div className="mx-auto" style={{ width: activePage.width * zoom, height: activePage.height * zoom }}>
                                        <div ref={canvasRef} className="relative origin-top-left shadow-2xl" style={{ width: activePage.width, height: activePage.height, transform: `scale(${zoom})`, backgroundColor: activePage.background }} onDragOver={(event) => { if (!previewDocument) event.preventDefault(); }} onDrop={(event) => { if (!previewDocument) handleCanvasDrop(event); }} onPointerMove={handlePointerMove} onPointerUp={handleCanvasPointerUp} onPointerDown={handleCanvasPointerDown} onClick={(event) => event.stopPropagation()} onContextMenu={handleCanvasContextMenu}>
                                            {activePage.elements.map(renderElement)}
                                            {selectionMarquee && <div className="pointer-events-none absolute z-50 border border-primary bg-primary/10" style={{ left: Math.min(selectionMarquee.startX, selectionMarquee.currentX), top: Math.min(selectionMarquee.startY, selectionMarquee.currentY), width: Math.abs(selectionMarquee.currentX - selectionMarquee.startX), height: Math.abs(selectionMarquee.currentY - selectionMarquee.startY) }} />}
                                        </div>
                                    </div>
                                </div>
                                {canvasContextMenu && (
                                    <div
                                        role="menu"
                                        aria-label="Canvas context menu"
                                        className="fixed z-50 min-w-52 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                                        style={{ left: canvasContextMenu.x, top: canvasContextMenu.y }}
                                        onClick={(event) => event.stopPropagation()}
                                        onContextMenu={(event) => event.preventDefault()}
                                    >
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={copySelected} disabled={!selectedElement}><Copy className="size-4" /> Copy</button>
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={pasteCopied} disabled={!copiedElementRef.current}><Copy className="size-4" /> Paste</button>
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={() => { duplicateSelected(); setCanvasContextMenu(null); }} disabled={!selectedElement}><Copy className="size-4" /> Duplicate</button>
                                        <div className="my-1 border-t" />
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={() => { undo(); setCanvasContextMenu(null); }} disabled={past.length === 0}><Undo2 className="size-4" /> Undo</button>
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={() => { redo(); setCanvasContextMenu(null); }} disabled={future.length === 0}><Redo2 className="size-4" /> Redo</button>
                                        <div className="my-1 border-t" />
                                        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50" onClick={() => { deleteSelected(); setCanvasContextMenu(null); }} disabled={!selectedElement}><Trash2 className="size-4" /> Delete</button>
                                    </div>
                                )}
                                <footer className="flex items-center justify-center gap-3 border-t bg-background px-3 py-2 text-xs text-muted-foreground"><MousePointer2 className="size-3.5" /> Select and drag elements · Corner handle resizes · Ctrl/Cmd+C/V copies elements</footer>
                            </section>
                            <aside className="w-full shrink-0 border-t bg-background xl:w-72 xl:border-t-0 xl:border-l">
                                <div className="flex items-center justify-between border-b px-4 py-3"><div className="flex items-center gap-2 text-sm font-semibold"><PanelRight className="size-4" /> Properties</div>{selectedElement && <Button variant="ghost" size="icon" className="size-8" onClick={deleteSelected} aria-label="Delete selected element"><Trash2 className="size-4" /></Button>}</div>
                                <div className="grid gap-2 border-b p-4"><Label htmlFor="page-background">Page background</Label><Input id="page-background" type="color" value={activePage.background.startsWith('#') ? activePage.background : '#ffffff'} onChange={(event) => updateActivePage((page) => ({ ...page, background: event.target.value }))} /></div>
                                {versionHistory.length > 0 && <div className="border-b"><button type="button" className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold hover:bg-muted/50" onClick={() => setShowPublishedHistory((value) => !value)} aria-expanded={showPublishedHistory}><span>Published history ({versionHistory.length})</span>{showPublishedHistory ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}</button>{showPublishedHistory && <div className="grid max-h-72 gap-2 overflow-y-auto px-4 pb-4">{versionHistory.map((version) => <div key={version.id} className="rounded-md border p-2 text-xs"><p className="font-medium">Version {version.version_number}</p><p className="text-muted-foreground">{new Date(version.published_at).toLocaleString()}</p><div className="mt-2 flex flex-wrap gap-1"><Button type="button" size="sm" variant="outline" onClick={() => setPreviewDocument(version.document)}>Preview</Button><Button type="button" size="sm" variant="outline" onClick={() => restoreVersion(version)}>Restore working</Button></div></div>)}</div>}</div>}
                                {selectedElement ? <div className="grid gap-4 overflow-y-auto p-4">
                                    {selectedElements.length > 1 && <div className="grid gap-2 rounded-md border bg-muted/40 p-3"><p className="text-sm font-semibold">{selectedElements.length} elements selected</p><div className="flex flex-wrap gap-1"><Button type="button" variant="outline" size="sm" onClick={() => alignSelected('left')}><AlignLeft className="size-4" /> Align left</Button><Button type="button" variant="outline" size="sm" onClick={() => alignSelected('center')}><AlignCenter className="size-4" /> Center</Button><Button type="button" variant="outline" size="sm" onClick={() => alignSelected('right')}><AlignRight className="size-4" /> Align right</Button><Button type="button" variant="outline" size="sm" onClick={groupSelected}><Layers3 className="size-4" /> Group</Button></div></div>}
                                    <div className="grid gap-2"><Label>Element type</Label><p className="rounded-md bg-muted px-3 py-2 text-sm capitalize">{selectedElement.type}</p></div>
                                    {selectedElement.type === 'schedule' && selectedElement.content.binding && (() => { const binding = selectedElement.content.binding as DynamicBinding; const missing = binding.sessionId !== null && !schedule.some((item) => item.id === binding.sessionId); return <div className="grid gap-2 rounded-md border border-primary/30 bg-primary/5 p-3"><p className="text-sm font-semibold">Linked schedule data</p><p className="text-xs text-muted-foreground">{binding.kind.replaceAll('_', ' ')}</p><Select value={binding.syncMode} onValueChange={(value) => updateSelectedContent('binding', { ...binding, syncMode: value as SyncMode })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="automatic">Automatic sync</SelectItem><SelectItem value="manual">Manual sync</SelectItem></SelectContent></Select>{binding.sessionId !== null && <Select value={String(binding.sessionId)} onValueChange={(value) => { const nextBinding = { ...binding, sessionId: Number(value) }; const resolved = resolveDynamicBinding(nextBinding, event, schedule); updateSelectedElement({ content: { ...selectedElement.content, binding: nextBinding, title: resolved.title, schedule: resolved.schedule, details: resolved.details } }); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{schedule.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.title}</SelectItem>)}</SelectContent></Select>}{missing && <p className="text-xs text-destructive">The linked activity was deleted or is unavailable.</p>}<div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={syncDynamicElements}>Sync now</Button><Button type="button" size="sm" variant="outline" onClick={unlinkDynamicElement}>Unlink to text</Button></div></div>; })()}
                                    {(selectedElement.type === 'text' || selectedElement.type === 'schedule') && <div className="grid gap-2"><Label htmlFor="element-text">Content</Label><textarea id="element-text" value={elementText(selectedElement)} onChange={(event) => updateSelectedContent(selectedElement.type === 'schedule' ? 'title' : 'text', event.target.value)} rows={3} className="resize-y rounded-md border bg-background px-3 py-2 text-sm" /></div>}
                                    {selectedElement.type === 'image' && <div className="grid gap-2"><Label htmlFor="selected-image-url">Image URL</Label><Input id="selected-image-url" value={String(selectedElement.content.url ?? '')} onChange={(event) => updateSelectedContent('url', event.target.value)} /></div>}
                                    {selectedElement.type === 'image' && <div className="grid gap-2"><Label htmlFor="image-fit">Image crop</Label><Select value={String(selectedElement.style.objectFit ?? 'cover')} onValueChange={(value) => updateSelectedStyle('objectFit', value)}><SelectTrigger id="image-fit"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cover">Crop to frame</SelectItem><SelectItem value="contain">Fit image</SelectItem><SelectItem value="fill">Stretch</SelectItem></SelectContent></Select><div className="grid grid-cols-2 gap-2"><Input type="number" min="0" max="100" value={Number(selectedElement.style.cropX ?? 50)} aria-label="Crop horizontal position" onChange={(event) => updateSelectedStyle('cropX', Number(event.target.value))} /><Input type="number" min="0" max="100" value={Number(selectedElement.style.cropY ?? 50)} aria-label="Crop vertical position" onChange={(event) => updateSelectedStyle('cropY', Number(event.target.value))} /></div><p className="text-xs text-muted-foreground">Resize the frame to crop; adjust focal position with the crop controls.</p></div>}
                                    {selectedElement.type === 'table' && <div className="grid gap-2 border-t pt-4"><p className="text-sm font-semibold">Table cells</p><div className="grid gap-2">{tableRows().map((row, rowIndex) => row.map((cell, columnIndex) => <Input key={`${rowIndex}-${columnIndex}`} value={cell} aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`} onChange={(event) => { const rows = tableRows().map((currentRow) => [...currentRow]); rows[rowIndex][columnIndex] = event.target.value; updateTableRows(rows); }} />))}</div><div className="flex flex-wrap gap-1"><Button type="button" variant="outline" size="sm" onClick={addTableRow}>Add row</Button><Button type="button" variant="outline" size="sm" onClick={deleteTableRow}>Delete row</Button><Button type="button" variant="outline" size="sm" onClick={addTableColumn}>Add column</Button><Button type="button" variant="outline" size="sm" onClick={deleteTableColumn}>Delete column</Button></div></div>}
                                    <div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label htmlFor="element-x">X</Label><Input id="element-x" type="number" value={selectedElement.x} onChange={(event) => updateSelectedElement({ x: Number(event.target.value) })} /></div><div className="grid gap-1"><Label htmlFor="element-y">Y</Label><Input id="element-y" type="number" value={selectedElement.y} onChange={(event) => updateSelectedElement({ y: Number(event.target.value) })} /></div><div className="grid gap-1"><Label htmlFor="element-width">Width</Label><Input id="element-width" type="number" min="20" value={selectedElement.width} onChange={(event) => updateSelectedElement({ width: Number(event.target.value) })} /></div><div className="grid gap-1"><Label htmlFor="element-height">Height</Label><Input id="element-height" type="number" min="20" value={selectedElement.height} onChange={(event) => updateSelectedElement({ height: Number(event.target.value) })} /></div></div>
                                    <div className="grid gap-2"><Label htmlFor="element-rotation">Rotation</Label><Input id="element-rotation" type="number" min="-360" max="360" value={selectedElement.rotation} onChange={(event) => updateSelectedElement({ rotation: Number(event.target.value) })} /></div>
                                    {(selectedElement.type === 'text' || selectedElement.type === 'schedule') && <div className="grid gap-3 border-t pt-4"><p className="text-sm font-semibold">Typography</p><div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label htmlFor="font-size">Size</Label><Input id="font-size" type="number" min="8" max="180" value={Number(selectedElement.style.fontSize ?? 18)} onChange={(event) => updateSelectedStyle('fontSize', Number(event.target.value))} /></div><div className="grid gap-1"><Label htmlFor="text-color">Color</Label><Input id="text-color" type="color" value={String(selectedElement.style.color ?? '#202124')} onChange={(event) => updateSelectedStyle('color', event.target.value)} /></div></div><div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label htmlFor="letter-spacing">Letter spacing</Label><Input id="letter-spacing" type="number" step="0.5" value={Number(selectedElement.style.letterSpacing ?? 0)} onChange={(event) => updateSelectedStyle('letterSpacing', Number(event.target.value))} /></div><div className="grid gap-1"><Label htmlFor="line-spacing">Line spacing</Label><Input id="line-spacing" type="number" step="0.1" min="0.8" value={Number(selectedElement.style.lineHeight ?? 1.3)} onChange={(event) => updateSelectedStyle('lineHeight', Number(event.target.value))} /></div></div><div className="flex flex-wrap gap-1"><Button type="button" variant="outline" size="icon" onClick={() => updateSelectedStyle('textAlign', 'left')} aria-label="Align left"><AlignLeft className="size-4" /></Button><Button type="button" variant="outline" size="icon" onClick={() => updateSelectedStyle('textAlign', 'center')} aria-label="Align center"><AlignCenter className="size-4" /></Button><Button type="button" variant="outline" size="icon" onClick={() => updateSelectedStyle('textAlign', 'right')} aria-label="Align right"><AlignRight className="size-4" /></Button><Button type="button" variant="outline" size="icon" onClick={() => updateSelectedStyle('fontWeight', Number(selectedElement.style.fontWeight) >= 700 ? 400 : 700)} aria-label="Toggle bold"><Bold className="size-4" /></Button><Button type="button" variant="outline" size="sm" onClick={() => updateSelectedStyle('fontStyle', selectedElement.style.fontStyle === 'italic' ? 'normal' : 'italic')}>Italic</Button><Button type="button" variant="outline" size="sm" onClick={() => updateSelectedStyle('textDecoration', selectedElement.style.textDecoration === 'underline' ? 'none' : 'underline')}>Underline</Button></div></div>}
                                    <div className="grid gap-3 border-t pt-4"><p className="text-sm font-semibold">Appearance</p><div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label htmlFor="fill-color">Fill</Label><Input id="fill-color" type="color" value={String(selectedElement.style.backgroundColor === 'transparent' ? '#ffffff' : selectedElement.style.backgroundColor ?? '#ffffff')} onChange={(event) => updateSelectedStyle('backgroundColor', event.target.value)} /></div><div className="grid gap-1"><Label htmlFor="border-color">Border</Label><Input id="border-color" type="color" value={String(selectedElement.style.borderColor === 'transparent' ? '#ffffff' : selectedElement.style.borderColor ?? '#ffffff')} onChange={(event) => updateSelectedStyle('borderColor', event.target.value)} /></div></div><div className="grid grid-cols-2 gap-2"><div className="grid gap-1"><Label htmlFor="border-width">Border px</Label><Input id="border-width" type="number" min="0" max="20" value={Number(selectedElement.style.borderWidth ?? 0)} onChange={(event) => updateSelectedStyle('borderWidth', Number(event.target.value))} /></div><div className="grid gap-1"><Label htmlFor="opacity">Opacity</Label><Input id="opacity" type="number" min="0.1" max="1" step="0.1" value={Number(selectedElement.style.opacity ?? 1)} onChange={(event) => updateSelectedStyle('opacity', Number(event.target.value))} /></div></div></div>
                                    <div className="flex flex-wrap gap-2 border-t pt-4"><Button type="button" variant="outline" size="sm" onClick={duplicateSelected}><Copy className="size-4" /> Duplicate</Button><Button type="button" variant="outline" size="sm" onClick={() => updateActivePage((page) => ({ ...page, elements: [...page.elements.filter((item) => item.id !== selectedElement.id), selectedElement] }))}><ArrowUp className="size-4" /> To front</Button><Button type="button" variant="outline" size="sm" onClick={() => updateActivePage((page) => ({ ...page, elements: [selectedElement, ...page.elements.filter((item) => item.id !== selectedElement.id)] }))}><ArrowDown className="size-4" /> To back</Button><Button type="button" variant="outline" size="sm" onClick={ungroupSelected}><Layers3 className="size-4" /> Ungroup</Button><Button type="button" variant="outline" size="sm" onClick={deleteSelected}><Trash2 className="size-4" /> Delete</Button></div>
                                </div> : <div className="grid justify-items-center gap-3 p-8 text-center text-sm text-muted-foreground"><MousePointer2 className="size-8" /><p>Select an element to edit its content, position, size, rotation, colors, and transparency.</p></div>}
                            </aside>
                        </div>
                    </main>
                </div>
            </div>
        </>
    );
}
