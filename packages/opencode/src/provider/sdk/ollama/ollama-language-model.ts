// packages/opencode/src/provider/sdk/ollama/ollama-language-model.ts
// Ollama language model adapter for local/offline Ollama instances.
// Minimal, synchronous generation adapter compatible with project usage patterns.

type OllamaGenerateRequest = {
  model: string
  prompt?: string
  messages?: Array<{ role: string; content: string }>
  max_tokens?: number
  temperature?: number
  top_p?: number
  stream?: boolean
}

type OllamaChoice = {
  id?: string
  role?: string
  content?: string
}

type OllamaGenerateResponse = {
  id?: string
  model?: string
  created?: number
  choices?: OllamaChoice[]
}

export class OllamaLanguageModel {
  modelId: string
  baseUrl: string

  constructor(modelId: string, baseUrl?: string) {
    this.modelId = modelId
    this.baseUrl = baseUrl || process.env.OLLAMA_URL || "http://localhost:11434"
  }

  async doGenerate(options: any): Promise<any> {
    const { messages, prompt, maxTokens, temperature, abortSignal } = options || {}

    const body: OllamaGenerateRequest = {
      model: this.modelId,
      stream: false,
    }

    if (Array.isArray(messages) && messages.length > 0) {
      body.messages = messages.map((m: any) => ({ role: m.role ?? "user", content: m.content ?? "" }))
      body.prompt = messages.map((m: any) => `${m.role}: ${m.content}`).join("\n\n")
    } else if (typeof prompt === "string") {
      body.prompt = prompt
    } else if (options?.input) {
      body.prompt = options.input
    } else {
      body.prompt = ""
    }

    if (typeof maxTokens === "number") body.max_tokens = maxTokens
    if (typeof temperature === "number") body.temperature = temperature

    const url = `${this.baseUrl}/api/generate`

    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: abortSignal,
      } as any)
    } catch (err: any) {
      throw new Error(`Ollama request failed: ${err?.message ?? String(err)}`)
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "")
      throw new Error(`Ollama returned ${response.status} ${response.statusText}: ${text}`)
    }

    const json = (await response.json().catch(() => ({}))) as OllamaGenerateResponse
    const text = (json.choices && json.choices.map((c) => c.content ?? "").join("\n")) || ""

    return {
      content: [{ type: "text", text }],
      finishReason: "stop",
      usage: undefined,
      request: { body },
      response: { body: json, status: (response as any).status },
      providerMetadata: { provider: "ollama", model: this.modelId },
    }
  }
}