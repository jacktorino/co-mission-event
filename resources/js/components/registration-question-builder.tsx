import { Plus, Trash2 } from 'lucide-react';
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

export type RegistrationQuestionType =
    | 'short_text'
    | 'long_text'
    | 'single_choice'
    | 'checkbox';

export type RegistrationQuestion = {
    id: string;
    label: string;
    type: RegistrationQuestionType;
    required: boolean;
    options?: string[];
};

type Props = {
    value: RegistrationQuestion[];
    onChange: (questions: RegistrationQuestion[]) => void;
    error?: string;
};

export function RegistrationQuestionBuilder({ value, onChange, error }: Props) {
    function updateQuestion(
        index: number,
        updates: Partial<RegistrationQuestion>,
    ) {
        onChange(
            value.map((question, questionIndex) =>
                questionIndex === index
                    ? { ...question, ...updates }
                    : question,
            ),
        );
    }

    function changeType(index: number, type: RegistrationQuestionType) {
        const questions = value.map((question, questionIndex) => {
            if (questionIndex !== index) {
                return question;
            }

            const updatedQuestion = { ...question, type };

            if (type === 'single_choice') {
                updatedQuestion.options ??= [];
            } else {
                delete updatedQuestion.options;
            }

            return updatedQuestion;
        });

        onChange(questions);
    }

    function addQuestion() {
        if (value.length >= 20) {
            return;
        }

        onChange([
            ...value,
            {
                id: crypto.randomUUID(),
                label: '',
                type: 'short_text',
                required: false,
            },
        ]);
    }

    return (
        <section className="space-y-4 rounded-xl border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="font-semibold">Registration form</h2>
                    <p className="text-sm text-muted-foreground">
                        Add optional attendee questions. You can add up to 20.
                    </p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addQuestion}
                    disabled={value.length >= 20}
                >
                    <Plus className="size-4" />
                    Add question
                </Button>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            {value.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    No custom questions. Attendees will only be asked for their
                    name and email.
                </p>
            ) : (
                <div className="grid gap-4">
                    {value.map((question, index) => (
                        <article
                            key={question.id}
                            className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
                        >
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor={`question-${question.id}`}>
                                    Question {index + 1}
                                </Label>
                                <div className="flex gap-2">
                                    <Input
                                        id={`question-${question.id}`}
                                        value={question.label}
                                        onChange={(event) =>
                                            updateQuestion(index, {
                                                label: event.target.value,
                                            })
                                        }
                                        maxLength={100}
                                        placeholder="e.g. What department are you from?"
                                        required
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove question ${index + 1}`}
                                        onClick={() =>
                                            onChange(
                                                value.filter(
                                                    (_, questionIndex) =>
                                                        questionIndex !== index,
                                                ),
                                            )
                                        }
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor={`type-${question.id}`}>
                                    Answer type
                                </Label>
                                <Select
                                    value={question.type}
                                    onValueChange={(type) => {
                                        if (
                                            type === 'short_text' ||
                                            type === 'long_text' ||
                                            type === 'single_choice' ||
                                            type === 'checkbox'
                                        ) {
                                            changeType(index, type);
                                        }
                                    }}
                                >
                                    <SelectTrigger
                                        id={`type-${question.id}`}
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="short_text">
                                            Short answer
                                        </SelectItem>
                                        <SelectItem value="long_text">
                                            Long answer
                                        </SelectItem>
                                        <SelectItem value="single_choice">
                                            Choose one
                                        </SelectItem>
                                        <SelectItem value="checkbox">
                                            Checkbox
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {question.type === 'single_choice' && (
                                <div className="grid gap-2">
                                    <Label htmlFor={`options-${question.id}`}>
                                        Choices (one per line)
                                    </Label>
                                    <textarea
                                        id={`options-${question.id}`}
                                        rows={3}
                                        value={(question.options ?? []).join(
                                            '\n',
                                        )}
                                        onChange={(event) =>
                                            updateQuestion(index, {
                                                options: event.target.value
                                                    .split('\n')
                                                    .map((option) =>
                                                        option.trim(),
                                                    )
                                                    .filter(Boolean),
                                            })
                                        }
                                        className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                                        placeholder={
                                            'First choice\nSecond choice'
                                        }
                                    />
                                </div>
                            )}

                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={question.required}
                                    onChange={(event) =>
                                        updateQuestion(index, {
                                            required: event.target.checked,
                                        })
                                    }
                                    className="accent-green-700"
                                />
                                Require an answer
                            </label>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
