import type {
	AudioStatus,
	MacroCollection,
	MediaStatus,
	Overlay,
	OverlaysStatus,
	Playlist,
	PresentationStatus,
	LayersStatus,
	StageStatus,
	TimerStatus,
	TimersStatus,
} from './api.js'

/** What the module knows about the app: live status from /events, lists from REST. */
export class AppState {
	presentation: PresentationStatus | null = null
	audio: AudioStatus | null = null
	media: MediaStatus | null = null
	overlays: OverlaysStatus = { live: [] }
	stage: StageStatus = { message: '' }
	timers: TimersStatus = { timers: [] }
	/** Null until the app sends it; an app without layer status never does. */
	layers: LayersStatus | null = null

	macroCollections: MacroCollection[] = []
	overlayList: Overlay[] = []
	mediaPlaylists: Playlist[] = []
	audioPlaylists: Playlist[] = []

	/** A timer by ID, else by name (case ignored), as the app resolves them. */
	findTimer(ref: string): TimerStatus | undefined {
		const timers = this.timers.timers
		const wanted = ref.trim().toLowerCase()
		return (
			timers.find((timer) => timer.id === ref) ?? timers.find((timer) => timer.name.trim().toLowerCase() === wanted)
		)
	}

	/** Changes when timers are added, removed, renamed or reordered, not when they tick. */
	timerListKey(): string {
		return this.timers.timers.map((timer) => `${timer.id}=${timer.name}`).join('\n')
	}

	isOverlaySlideLive(overlayId: number, slideId: string): boolean {
		return this.overlays.live.some((live) => live.overlay_id === overlayId && live.slide_id === slideId)
	}
}

/** Seconds shown by a timer's text ("MM:SS", "HH:MM:SS", "-MM:SS"); negative once overrun. */
export function timerTextSeconds(text: string): number | null {
	const match = /^(-?)(?:(\d+):)?(\d+):(\d{2})$/.exec(text.trim())
	if (!match) return null
	const [, sign, hours, minutes, seconds] = match
	const total = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds)
	return sign ? -total : total
}

/** "90", "1:30" or "1:00:00" to milliseconds; null if it isn't a duration. */
export function parseDuration(text: string): number | null {
	const parts = text.trim().split(':')
	if (parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null
	const seconds = parts.reduce((total, part) => total * 60 + Number(part), 0)
	return Math.round(seconds * 1000)
}

/** Overlay slide choices are encoded as "overlayId:slideId". */
export function overlaySlideKey(overlayId: number, slideId: string): string {
	return `${overlayId}:${slideId}`
}

export function parseOverlaySlideKey(key: string): { overlayId: number; slideId: string } | null {
	const colon = key.indexOf(':')
	if (colon <= 0) return null
	const overlayId = Number(key.slice(0, colon))
	const slideId = key.slice(colon + 1)
	if (!Number.isInteger(overlayId) || !slideId) return null
	return { overlayId, slideId }
}
