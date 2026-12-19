import type {
	AudioStatus,
	MacroCollection,
	MediaStatus,
	Overlay,
	OverlaysStatus,
	Playlist,
	PresentationStatus,
	StageStatus,
} from './api.js'

/** What the module knows about the app: live status from /events, lists from REST. */
export class AppState {
	presentation: PresentationStatus | null = null
	audio: AudioStatus | null = null
	media: MediaStatus | null = null
	overlays: OverlaysStatus = { live: [] }
	stage: StageStatus = { message: '' }

	macroCollections: MacroCollection[] = []
	overlayList: Overlay[] = []
	mediaPlaylists: Playlist[] = []
	audioPlaylists: Playlist[] = []

	isOverlaySlideLive(overlayId: number, slideId: string): boolean {
		return this.overlays.live.some((live) => live.overlay_id === overlayId && live.slide_id === slideId)
	}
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
