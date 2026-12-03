<?php

namespace App\Http\Controllers;

use App\Services\Nica\OllamaService;
use Illuminate\Http\JsonResponse;

class NicaController extends Controller
{
    public function status(OllamaService $ollama): JsonResponse
    {
        return response()->json($ollama->health());
    }
}
