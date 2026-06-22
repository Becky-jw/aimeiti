import type { ApiErrorBody, ChatStreamEvent, SendMessageRequest } from '@workbuddy/shared-types'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3100/api/v1'

export async function streamChat(
  req: SendMessageRequest,
  onEvent: (event: ChatStreamEvent) => void,
): Promise<void> {
  const token = localStorage.getItem('wb.token')
  const response = await fetch(`${baseURL}/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(req),
  })

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '')
    let message = text || `Chat stream failed with HTTP ${response.status}`
    if (text) {
      try {
        const body = JSON.parse(text) as Partial<ApiErrorBody>
        message = body.message || body.code || message
      } catch {
        // Keep the raw response text when the server did not return JSON.
      }
    }
    throw new Error(message)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf('\n\n')
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      const dataLine = frame.split('\n').find((line) => line.startsWith('data: '))
      if (dataLine) {
        onEvent(JSON.parse(dataLine.slice(6)) as ChatStreamEvent)
      }
      boundary = buffer.indexOf('\n\n')
    }
  }
}
