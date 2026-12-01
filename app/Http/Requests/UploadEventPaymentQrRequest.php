<?php

namespace App\Http\Requests;

use App\Models\Event;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UploadEventPaymentQrRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $event = $this->route('event');

        if (
            $user === null
            || ! $user->hasOrganizationPermission('manage_events')
            || ! $event instanceof Event
        ) {
            return false;
        }

        abort_unless($event->organization_id === $user->organization_id, 404);

        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'qr' => ['required', 'string', 'max:4200000'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $qr = $this->input('qr');

            if (! is_string($qr)) {
                return;
            }

            if (! preg_match(
                '/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=\r\n]+)$/',
                $qr,
                $matches,
            )) {
                $validator->errors()->add('qr', 'The QR code must be a JPEG, PNG, or WebP image.');

                return;
            }

            $contents = base64_decode($matches[2], true);

            if ($contents === false) {
                $validator->errors()->add('qr', 'The QR code data is invalid.');

                return;
            }

            if (strlen($contents) > 3 * 1024 * 1024) {
                $validator->errors()->add('qr', 'The QR code may not be larger than 3 MB.');

                return;
            }

            $image = @getimagesizefromstring($contents);

            if ($image === false || ! in_array($image['mime'] ?? null, [
                'image/jpeg',
                'image/png',
                'image/webp',
            ], true)) {
                $validator->errors()->add('qr', 'The QR code must be a valid JPEG, PNG, or WebP image.');
            }
        });
    }

    /**
     * @return array{contents: string, extension: string}
     */
    public function decodedQr(): array
    {
        preg_match(
            '/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=\r\n]+)$/',
            (string) $this->validated('qr'),
            $matches,
        );

        return [
            'contents' => base64_decode($matches[2], true),
            'extension' => match ($matches[1]) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
            },
        ];
    }
}
