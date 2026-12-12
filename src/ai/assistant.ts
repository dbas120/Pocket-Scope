import type { CaptureSummary } from '../analysis'
import { summaryToText } from '../analysis'

export interface AssistantMessage {
  role: 'user' | 'assistant'
  text: string
}

export interface AssistantReply {
  text: string
  /** True if this reply came from the local, offline rule engine rather than an external API call. */
  local: boolean
}

function localAnswer(question: string, summary: CaptureSummary | null): string {
  const q = question.toLowerCase()

  if (!summary) {
    return "No capture is loaded yet. Import a .pcap/.pcapng file from the PCAP Importer tab, then ask me things like \"any DNS problems?\" or \"who are the top talkers?\"."
  }

  if (/retransmi|packet loss|dropp/.test(q)) {
    return summary.retransmissions > 0
      ? `I count ${summary.retransmissions} likely TCP retransmission(s) across ${summary.tcpConversationCount} conversation(s). See the TCP Analyzer tab for which conversations are affected.`
      : 'No TCP retransmissions detected in this capture.'
  }

  if (/dns/.test(q) && /(fail|error|problem|broken|issue)/.test(q)) {
    return summary.dnsFailureCount > 0
      ? `${summary.dnsFailureCount} of ${summary.dnsQueryCount} DNS query(ies) came back with a non-NOERROR response code. Open the DNS Analyzer tab for the full list.`
      : `All ${summary.dnsQueryCount} DNS query(ies) in this capture resolved successfully (or none were found).`
  }

  if (/top talker|most traffic|busiest|bandwidth/.test(q)) {
    if (summary.topTalkers.length === 0) return 'No traffic to rank yet.'
    return `Top talkers by bytes: ${summary.topTalkers.map((t) => `${t.address} (${t.bytes} bytes)`).join(', ')}.`
  }

  if (/how many packet|packet count|total packet/.test(q)) {
    return `This capture has ${summary.totalPackets} packets totaling ${summary.totalBytes} bytes over ${summary.durationSeconds.toFixed(2)} seconds.`
  }

  if (/protocol|breakdown|what.*traffic/.test(q)) {
    return `Protocol breakdown: ${Object.entries(summary.protocolCounts)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}.`
  }

  if (/issue|problem|wrong|health|diagnos/.test(q)) {
    if (summary.findings.length === 0) return 'No diagnostic findings for this capture.'
    return summary.findings.map((f) => `[${f.severity}] ${f.title} — ${f.detail}`).join('\n')
  }

  return `Here's what I can tell from the loaded capture:\n${summaryToText(summary)}\n\nAsk me about retransmissions, DNS failures, top talkers, protocol breakdown, or overall health. For open-ended questions beyond this, add your own API key in Settings to enable full AI answers.`
}

export interface AskAssistantOptions {
  apiKey?: string
  /** Must be explicitly true for a capture summary to be sent to the external API. */
  consentToSendCaptureData: boolean
  history?: AssistantMessage[]
}

/**
 * Answers a question about the loaded capture. Runs entirely offline unless the caller supplies
 * both an API key AND explicit consent, in which case the capture summary (never the raw packet
 * bytes) is sent to the Anthropic Messages API directly from the browser.
 */
export async function askAssistant(
  question: string,
  summary: CaptureSummary | null,
  options: AskAssistantOptions,
): Promise<AssistantReply> {
  if (!options.apiKey || !options.consentToSendCaptureData) {
    return { text: localAnswer(question, summary), local: true }
  }

  try {
    const context = summary ? summaryToText(summary) : 'No capture is currently loaded.'
    const messages = [
      ...(options.history ?? []).map((m) => ({ role: m.role, content: m.text })),
      { role: 'user' as const, content: question },
    ]

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': options.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1024,
        system: `You are a network analysis assistant inside PacketScope Mobile. Answer questions about the user's packet capture using only this summary (never invent packets that are not implied by it):\n\n${context}`,
        messages,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      return {
        text: `AI request failed (HTTP ${response.status}). Falling back to local analysis.\n\n${localAnswer(question, summary)}\n\n(API error: ${body.slice(0, 200)})`,
        local: true,
      }
    }

    const data = await response.json()
    const text = Array.isArray(data.content)
      ? data.content.map((block: { text?: string }) => block.text ?? '').join('')
      : ''
    return { text: text || localAnswer(question, summary), local: false }
  } catch (err) {
    return {
      text: `Could not reach the AI service (${err instanceof Error ? err.message : 'network error'}). Falling back to local analysis.\n\n${localAnswer(question, summary)}`,
      local: true,
    }
  }
}
