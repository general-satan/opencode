// Lightweight Ollama adapter for local/offline Ollama HTTP API
// No API key required. Default base URL = http://localhost:11434 or override with OLLAMA_URL

export class OllamaLanguageModel {
  modelId: string
  baseUrl: string

  constructor(modelId: string, baseUrl?: string) {
    this.modelId = modelId
    this.baseUrl = baseUrl || process.env.OLLAMA_URL || "http://localhost:11434"
  }

  async doGenerate(options: any): Promise<any> {
    const { messages, prompt, maxTokens, temperature, abortSignal } = options ?? {}

    const body: any = {
      model: this.modelId,
      stream: false,
    }

    if (Array.isArray(messages) && messages.length > 0) {
      body.messages = messages.map((m: any) => ({ role: m.role ?? "user", content: m.content ?? "" }))
      body.prompt = messages.map((m: any) => `${m.role ?? 'user'}: ${m.content ?? ''}`).join("\n\n")
    } else if (typeof prompt === "string") {
      body.prompt = prompt
    } else if (options?.input) {
      body.prompt = options.input
    } else {
      body.prompt = ""
    }

    if (typeof maxTokens === "number") body.max_tokens = maxTokens
    if (typeof temperature === "number") body.temperature = temperature

    const url = `${this.baseUrl.replace(/\/$/, '')}/api/generate`

    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: abortSignal,
      })
    } catch (err) {
      throw new Error(`Ollama request failed: ${(err as Error).message}`)
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "")
      throw new Error(`Ollama returned ${response.status} ${response.statusText}: ${text}`)
    }

    const json = await response.json().catch(() => ({}))

    const text = (json.choices && json.choices.map((c: any) => c.content ?? "").join("\n")) || json?.text || ""

    return {
      text,
      providerMetadata: { provider: "ollama", model: this.modelId },
      usage: undefined,
      request: { body },
      response: { body: json, status: response.status },
    }
  }
}