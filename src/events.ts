/**
 * Reads GET /events (Server-Sent Events) and reconnects when it drops.
 *
 * Node 22 has no EventSource, so this parses the stream from fetch directly. The app sends a
 * keep-alive comment every 15 s; if nothing arrives for STALL_TIMEOUT_MS the connection is treated
 * as dead and reopened.
 */

import { ApiError, authHeaders, baseUrl, type ApiTarget } from './api.js'

const STALL_TIMEOUT_MS = 40_000
const MIN_RETRY_MS = 1_000
const MAX_RETRY_MS = 10_000

export interface ServerEvent {
	event: string
	data: unknown
}

export interface EventStreamHandlers {
	onOpen(): void
	onEvent(event: ServerEvent): void
	/** Called before each retry; err is an ApiError when the server answered with an error. */
	onError(err: unknown): void
}

export class EventStream {
	#controller: AbortController | null = null
	#retryTimer: NodeJS.Timeout | null = null
	#stallTimer: NodeJS.Timeout | null = null
	#retryMs = MIN_RETRY_MS
	#stopped = true

	constructor(
		private readonly target: ApiTarget,
		private readonly handlers: EventStreamHandlers,
	) {}

	start(): void {
		this.#stopped = false
		void this.#connect()
	}

	stop(): void {
		this.#stopped = true
		if (this.#retryTimer) clearTimeout(this.#retryTimer)
		this.#retryTimer = null
		this.#clearStallTimer()
		this.#controller?.abort()
		this.#controller = null
	}

	async #connect(): Promise<void> {
		const controller = new AbortController()
		this.#controller = controller
		try {
			const response = await fetch(`${baseUrl(this.target)}/events`, {
				headers: { Accept: 'text/event-stream', ...authHeaders(this.target) },
				signal: controller.signal,
			})
			if (!response.ok || !response.body) {
				throw new ApiError(response.status, `${response.status} ${response.statusText}`)
			}
			this.#retryMs = MIN_RETRY_MS
			this.handlers.onOpen()
			await this.#read(response.body, controller)
			if (!this.#stopped) this.handlers.onError(new Error('The event stream ended'))
		} catch (err) {
			if (this.#stopped) return
			this.handlers.onError(err)
		} finally {
			this.#clearStallTimer()
		}
		this.#scheduleRetry()
	}

	async #read(body: ReadableStream<Uint8Array>, controller: AbortController): Promise<void> {
		const decoder = new TextDecoder()
		let buffer = ''
		this.#armStallTimer(controller)
		for await (const chunk of body) {
			this.#armStallTimer(controller)
			buffer += decoder.decode(chunk, { stream: true }).replace(/\r\n?/g, '\n')
			let end: number
			while ((end = buffer.indexOf('\n\n')) !== -1) {
				const block = buffer.slice(0, end)
				buffer = buffer.slice(end + 2)
				const event = parseEventBlock(block)
				if (event) this.handlers.onEvent(event)
			}
		}
	}

	#armStallTimer(controller: AbortController): void {
		this.#clearStallTimer()
		this.#stallTimer = setTimeout(() => controller.abort(new Error('The event stream stalled')), STALL_TIMEOUT_MS)
	}

	#clearStallTimer(): void {
		if (this.#stallTimer) clearTimeout(this.#stallTimer)
		this.#stallTimer = null
	}

	#scheduleRetry(): void {
		if (this.#stopped) return
		const delay = this.#retryMs
		this.#retryMs = Math.min(this.#retryMs * 2, MAX_RETRY_MS)
		this.#retryTimer = setTimeout(() => {
			this.#retryTimer = null
			if (!this.#stopped) void this.#connect()
		}, delay)
	}
}

/** Parses one SSE block; returns null for keep-alive comments and blocks without data. */
export function parseEventBlock(block: string): ServerEvent | null {
	let event = 'message'
	const dataLines: string[] = []
	for (const line of block.split('\n')) {
		if (line === '' || line.startsWith(':')) continue
		const colon = line.indexOf(':')
		const field = colon === -1 ? line : line.slice(0, colon)
		let value = colon === -1 ? '' : line.slice(colon + 1)
		if (value.startsWith(' ')) value = value.slice(1)
		if (field === 'event') event = value
		else if (field === 'data') dataLines.push(value)
	}
	if (dataLines.length === 0) return null
	const raw = dataLines.join('\n')
	try {
		return { event, data: JSON.parse(raw) }
	} catch {
		return { event, data: raw }
	}
}
