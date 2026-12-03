# Nica Local AI with Ollama

Nica uses Ollama through its local HTTP API. The Laravel application is the
only component that communicates with Ollama; browser clients never receive
the Ollama URL or call the model directly.

## Configuration

Copy these values into `.env` and change them for the machine running Ollama:

```env
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:3b
OLLAMA_TIMEOUT=60
OLLAMA_CONNECT_TIMEOUT=5
OLLAMA_TEMPERATURE=0.2
OLLAMA_TOP_P=0.9
OLLAMA_NUM_CTX=4096
```

The application does not download models automatically. An administrator must
install Ollama and explicitly download the selected model.

## Recommended starting model

`qwen2.5:3b` is the default starting point because it is an instruction-
following model that is practical for CPU-only development and modest server
hardware. A practical baseline is 8 GB of system RAM and a modern 4-core CPU;
4 GB RAM may work with a reduced context window but leaves little room for the
Laravel application and database. More capable models require more RAM and may
be unsuitable for shared hosting.

Hardware requirements vary by quantization, context length, operating system,
and concurrent requests. Test the model on the target machine before enabling
Nica for users.

## Installation

Install Ollama from the official installer for the operating system, then run:

```powershell
ollama pull qwen2.5:3b
ollama list
ollama run qwen2.5:3b
```

Ollama normally listens on `http://127.0.0.1:11434`. If it runs elsewhere,
change `OLLAMA_URL`; if another model is approved, change `OLLAMA_MODEL`.

Do not run `ollama pull` automatically from a web request or deployment script.

## Administrator health check

Platform administrators can check the configured service and model through the
`admin.nica.status` route. The response reports only availability, configured
model name, model availability, and a safe status message. It does not expose
internal configuration or credentials.

## Failure behavior

If Ollama is stopped, unreachable, times out, or does not have the configured
model, the backend raises a handled Nica service exception. The future assistant
UI can show an unavailable message and use approved FAQ content. There is no
automatic fallback to a paid AI provider.
