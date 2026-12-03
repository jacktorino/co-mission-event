<?php

namespace App\Services\Nica;

use App\Exceptions\OllamaServiceException;
use Generator;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Throwable;

class OllamaService
{
    /**
     * @return array{
     *     available: bool,
     *     model: string,
     *     model_available: bool,
     *     message: string,
     * }
     */
    public function health(): array
    {
        try {
            $response = $this->request()->get('/api/tags');

            if (! $response->successful()) {
                return [
                    'available' => false,
                    'model' => $this->model(),
                    'model_available' => false,
                    'message' => 'Ollama responded with an HTTP error.',
                ];
            }

            $models = $response->json('models', []);
            $modelAvailable = false;

            foreach (is_array($models) ? $models : [] as $model) {
                if (is_array($model)
                    && isset($model['name'])
                    && $this->modelMatches((string) $model['name'])) {
                    $modelAvailable = true;
                    break;
                }
            }

            return [
                'available' => true,
                'model' => $this->model(),
                'model_available' => $modelAvailable,
                'message' => $modelAvailable
                    ? 'Ollama is ready.'
                    : 'Ollama is available, but the configured model is not installed.',
            ];
        } catch (Throwable) {
            return [
                'available' => false,
                'model' => $this->model(),
                'model_available' => false,
                'message' => 'Ollama could not be reached. Start Ollama or check OLLAMA_URL.',
            ];
        }
    }

    /**
     * @param  array<string, int|float|string|bool|null>  $options
     */
    public function generate(string $prompt, ?string $system = null, array $options = []): string
    {
        try {
            $response = $this->request()->post('/api/generate', $this->payload($prompt, $system, $options));
        } catch (Throwable $exception) {
            throw OllamaServiceException::unavailable($exception->getMessage());
        }

        $this->throwForFailure($response);

        $text = $response->json('response');

        if (! is_string($text)) {
            throw OllamaServiceException::invalidResponse();
        }

        return $text;
    }

    /**
     * @param  array<string, int|float|string|bool|null>  $options
     * @return Generator<int, string, void, void>
     */
    public function stream(string $prompt, ?string $system = null, array $options = []): Generator
    {
        try {
            $response = $this->request()
                ->withOptions(['stream' => true])
                ->post('/api/generate', $this->payload($prompt, $system, $options, true));
        } catch (Throwable $exception) {
            throw OllamaServiceException::unavailable($exception->getMessage());
        }

        $this->throwForFailure($response);
        $body = $response->toPsrResponse()->getBody();
        $buffer = '';

        while (! $body->eof()) {
            $buffer .= $body->read(8192);
            $lines = preg_split('/\R/', $buffer);

            if ($lines === false) {
                throw OllamaServiceException::invalidResponse();
            }

            $buffer = (string) array_pop($lines);

            foreach ($lines ?: [] as $jsonLine) {
                $jsonLine = trim($jsonLine);

                if ($jsonLine === '') {
                    continue;
                }

                $chunk = json_decode($jsonLine, true);

                if (! is_array($chunk)) {
                    throw OllamaServiceException::invalidResponse();
                }

                if (isset($chunk['error']) && is_string($chunk['error'])) {
                    throw OllamaServiceException::unavailable($chunk['error']);
                }

                if (isset($chunk['response']) && is_string($chunk['response'])) {
                    yield $chunk['response'];
                }

                if (($chunk['done'] ?? false) === true) {
                    return;
                }
            }
        }

        if (trim($buffer) !== '') {
            $chunk = json_decode(trim($buffer), true);

            if (! is_array($chunk)) {
                throw OllamaServiceException::invalidResponse();
            }

            if (isset($chunk['error']) && is_string($chunk['error'])) {
                throw OllamaServiceException::unavailable($chunk['error']);
            }

            if (isset($chunk['response']) && is_string($chunk['response'])) {
                yield $chunk['response'];
            }
        }
    }

    private function request(): PendingRequest
    {
        return Http::baseUrl(rtrim((string) config('services.ollama.url'), '/'))
            ->acceptJson()
            ->connectTimeout((int) config('services.ollama.connect_timeout', 5))
            ->timeout((int) config('services.ollama.timeout', 60));
    }

    private function model(): string
    {
        return (string) config('services.ollama.model', 'qwen2.5:3b');
    }

    private function modelMatches(string $name): bool
    {
        return $name === $this->model() || str_starts_with($name, $this->model().':');
    }

    /**
     * @param  array<string, int|float|string|bool|null>  $options
     * @return array{
     *     model: string,
     *     prompt: string,
     *     system: string|null,
     *     stream: bool,
     *     options: array<string, int|float|string|bool|null>,
     * }
     */
    private function payload(string $prompt, ?string $system, array $options, bool $stream = false): array
    {
        $requestOptions = array_merge([
            'temperature' => (float) config('services.ollama.temperature', 0.2),
            'top_p' => (float) config('services.ollama.top_p', 0.9),
            'num_ctx' => (int) config('services.ollama.num_ctx', 4096),
        ], $options);

        return [
            'model' => $this->model(),
            'prompt' => $prompt,
            'system' => $system,
            'stream' => $stream,
            'options' => $requestOptions,
        ];
    }

    private function throwForFailure(Response $response): void
    {
        if ($response->successful()) {
            return;
        }

        $message = $response->json('error');

        throw OllamaServiceException::unavailable(
            is_string($message) ? $message : 'Ollama returned an HTTP error.',
        );
    }
}
