/**
 * A small client for the Pinnacle Dynamo REST API.
 *
 * The response types mirror the app's Pydantic models (src/api/*_service.py in the app). Only the
 * fields this module reads are typed. The full schema is at http://<host>:<port>/openapi.json.
 */

export const API_KEY_HEADER = 'X-API-Key'
const REQUEST_TIMEOUT_MS = 5000

export type PlaybackState = 'playing' | 'paused' | 'stopped'
export type MediaPlaybackState = PlaybackState | 'still'
export type MediaLayer = 'background' | 'announcements'

export interface LoadedList {
	kind: 'playlist' | 'library'
	id: number | null
	name: string
}

export interface PresentationSummary {
	index: number | null
	name: string
	path: string | null
	library: string | null
	arrangement: string | null
	slide_count: number
}

export interface PresentationStatus {
	loaded_list: LoadedList | null
	active: PresentationSummary | null
	slide_index: number | null
	group: string | null
}

export interface AudioStatus {
	state: PlaybackState
	item: { id: number | null; name: string; path: string; playlist_id: number | null } | null
	error: string | null
	position_ms: number | null
	duration_ms: number | null
	remaining_ms: number | null
	volume: number
	muted: boolean
	speed: number
	fade_seconds: number
	shuffle: boolean
	sound_effects: { id: number; name: string }[]
}

export interface LayerStatus {
	layer: MediaLayer
	state: MediaPlaybackState
	media: { id: number | null; name: string; path: string; kind: 'video' | 'image' | 'other' } | null
	position_ms: number | null
	duration_ms: number | null
	remaining_ms: number | null
	volume: number
	muted: boolean
	speed: number
}

export interface MediaStatus {
	background: LayerStatus
	announcements: LayerStatus
	fade_seconds: number
	loaded_playlist_id: number | null
}

export interface LiveOverlay {
	overlay_id: number
	slide_id: string
	overlay_name: string | null
	slide_name: string | null
	hide_after_remaining: number | null
}

export interface OverlaysStatus {
	live: LiveOverlay[]
}

export interface StageStatus {
	message: string
}

export type ClearableLayer = 'slide' | 'media' | 'announcements' | 'audio' | 'overlays'

/** Which layers have something on them (the app's lit Clear buttons). From GET /clear/status. */
export type LayersStatus = Record<ClearableLayer, boolean> & { any: boolean }

export type TimerState = 'idle' | 'running' | 'paused' | 'finished'
export type TimerOperation = 'start' | 'stop' | 'toggle' | 'reset'

/** One timer in the 'timers' event (the app's TimerCurrent without value_ms). */
export interface TimerStatus {
	id: string
	name: string
	state: TimerState
	/** As the app shows it: MM:SS or HH:MM:SS, with a leading '-' once it has overrun. */
	text: string
	has_overran: boolean
}

export interface TimersStatus {
	timers: TimerStatus[]
}

export interface Macro {
	id: number
	name: string
	collection_id: number | null
	color: string
	hotkey: string
}

export interface MacroCollection {
	id: number
	name: string
	macros: Macro[]
}

export interface OverlaySlide {
	id: string
	index: number
	name: string
	is_live: boolean
}

export interface Overlay {
	id: number
	name: string
	slides: OverlaySlide[]
}

export interface Playlist {
	id: number
	name: string
	item_count: number
}

export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message)
		this.name = 'ApiError'
	}
}

export interface ApiTarget {
	host: string
	port: number
	apiKey: string
}

export function baseUrl(target: ApiTarget): string {
	// IPv6 literals need brackets in a URL.
	const host = target.host.includes(':') && !target.host.startsWith('[') ? `[${target.host}]` : target.host
	return `http://${host}:${target.port}`
}

export function authHeaders(target: ApiTarget): Record<string, string> {
	return target.apiKey ? { [API_KEY_HEADER]: target.apiKey } : {}
}

export class PdApiClient {
	constructor(private readonly target: ApiTarget) {}

	get url(): string {
		return baseUrl(this.target)
	}

	async request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
		const headers: Record<string, string> = { ...authHeaders(this.target) }
		if (body !== undefined) headers['Content-Type'] = 'application/json'

		const response = await fetch(`${this.url}${path}`, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body),
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		})
		if (!response.ok) {
			throw new ApiError(response.status, await describeError(response))
		}
		const type = response.headers.get('content-type') ?? ''
		return (type.includes('application/json') ? await response.json() : await response.text()) as T
	}

	async get<T = unknown>(path: string): Promise<T> {
		return this.request<T>('GET', path)
	}

	async post<T = unknown>(path: string, body?: unknown): Promise<T> {
		return this.request<T>('POST', path, body)
	}

	async put<T = unknown>(path: string, body?: unknown): Promise<T> {
		return this.request<T>('PUT', path, body)
	}

	async delete<T = unknown>(path: string): Promise<T> {
		return this.request<T>('DELETE', path)
	}

	/** Fetches a PNG and returns it as base64, for a button's png64. */
	async getPngBase64(path: string): Promise<string> {
		const response = await fetch(`${this.url}${path}`, {
			headers: authHeaders(this.target),
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		})
		if (!response.ok) {
			throw new ApiError(response.status, await describeError(response))
		}
		return Buffer.from(await response.arrayBuffer()).toString('base64')
	}
}

async function describeError(response: Response): Promise<string> {
	try {
		const body = (await response.json()) as { detail?: unknown }
		if (typeof body.detail === 'string') return `${response.status}: ${body.detail}`
	} catch {
		// Not JSON
	}
	return `${response.status} ${response.statusText}`
}

/** Encodes one path segment, e.g. a group name. */
export function segment(value: string | number): string {
	return encodeURIComponent(String(value))
}
