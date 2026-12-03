<?php

namespace App\Exceptions;

use RuntimeException;

class OllamaServiceException extends RuntimeException
{
    public static function unavailable(string $message = 'The local AI service is currently unavailable.'): self
    {
        return new self($message);
    }

    public static function invalidResponse(): self
    {
        return new self('The local AI service returned an invalid response.');
    }
}
