import type { CompanionVariableDefinitions, CompanionVariableValues } from '@companion-module/base'
import type { LayerStatus } from './api.js'
import type { AppState } from './state.js'

/** Per-timer variables, numbered from 1 in the Timers panel's order. */
function timerVariableDefinitions(state: AppState): CompanionVariableDefinitions {
	const definitions: CompanionVariableDefinitions = {}
	state.timers.timers.forEach((timer, index) => {
		const n = index + 1
		definitions[`timer_${n}_name`] = { name: `Timer ${n}: name (now "${timer.name}")` }
		definitions[`timer_${n}_time`] = { name: `Timer ${n}: time shown` }
		definitions[`timer_${n}_state`] = { name: `Timer ${n}: state (idle, running, paused, finished)` }
	})
	return definitions
}

export function getVariableDefinitions(state: AppState): CompanionVariableDefinitions {
	return {
		...timerVariableDefinitions(state),
		timers_running: { name: 'Timers: number running' },

		layer_slide: { name: 'Layers: slide has something on it (true/false)' },
		layer_media: { name: 'Layers: background media has something on it (true/false)' },
		layer_announcements: { name: 'Layers: announcements has something on it (true/false)' },
		layer_audio: { name: 'Layers: audio has something on it (true/false)' },
		layer_overlays: { name: 'Layers: overlays has something on it (true/false)' },
		layers_any: { name: 'Layers: any layer has something on it (true/false)' },
		layers_uncleared: { name: 'Layers: names of layers with something on them' },

		presentation_name: { name: 'Presentation: name' },
		presentation_arrangement: { name: 'Presentation: arrangement' },
		presentation_list: { name: 'Presentation: loaded playlist or library' },
		slide_number: { name: 'Presentation: live slide number (from 1)' },
		slide_count: { name: 'Presentation: slide count' },
		group: { name: 'Presentation: live group' },

		audio_state: { name: 'Audio: state (playing, paused, stopped)' },
		audio_track: { name: 'Audio: track name' },
		audio_elapsed: { name: 'Audio: elapsed (m:ss)' },
		audio_remaining: { name: 'Audio: remaining (m:ss)' },
		audio_duration: { name: 'Audio: duration (m:ss)' },
		audio_volume: { name: 'Audio: volume (0-100)' },
		audio_muted: { name: 'Audio: muted' },

		media_bg_state: { name: 'Background media: state' },
		media_bg_name: { name: 'Background media: name' },
		media_bg_elapsed: { name: 'Background media: elapsed (m:ss)' },
		media_bg_remaining: { name: 'Background media: remaining (m:ss)' },
		media_ann_state: { name: 'Announcements media: state' },
		media_ann_name: { name: 'Announcements media: name' },
		media_ann_remaining: { name: 'Announcements media: remaining (m:ss)' },

		overlays_live_count: { name: 'Overlays: number of live slides' },
		overlays_live: { name: 'Overlays: live slide names' },

		stage_message: { name: 'Stage: message' },
	}
}

export function formatTime(ms: number | null | undefined): string {
	if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return ''
	const total = Math.floor(ms / 1000)
	const hours = Math.floor(total / 3600)
	const minutes = Math.floor((total % 3600) / 60)
	const seconds = String(total % 60).padStart(2, '0')
	return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

function layerValues(layer: LayerStatus | undefined) {
	return {
		state: layer?.state ?? '',
		name: layer?.media?.name ?? '',
		elapsed: formatTime(layer?.position_ms),
		remaining: formatTime(layer?.remaining_ms),
	}
}

const LAYER_NAMES = [
	['slide', 'Slide'],
	['media', 'Media'],
	['announcements', 'Announcements'],
	['audio', 'Audio'],
	['overlays', 'Overlays'],
] as const

/** Empty until the app reports layer status, so an older app shows blanks rather than false. */
function clearLayerValues(state: AppState): CompanionVariableValues {
	const layers = state.layers
	const flag = (value: boolean | undefined) => (layers ? value === true : '')
	return {
		layer_slide: flag(layers?.slide),
		layer_media: flag(layers?.media),
		layer_announcements: flag(layers?.announcements),
		layer_audio: flag(layers?.audio),
		layer_overlays: flag(layers?.overlays),
		layers_any: flag(layers?.any),
		layers_uncleared: layers
			? LAYER_NAMES.filter(([id]) => layers[id])
					.map(([, label]) => label)
					.join(', ')
			: '',
	}
}

export function getVariableValues(state: AppState): CompanionVariableValues {
	const presentation = state.presentation
	const audio = state.audio
	const background = layerValues(state.media?.background)
	const announcements = layerValues(state.media?.announcements)

	return {
		presentation_name: presentation?.active?.name ?? '',
		presentation_arrangement: presentation?.active?.arrangement ?? '',
		presentation_list: presentation?.loaded_list?.name ?? '',
		slide_number:
			presentation?.slide_index === null || presentation?.slide_index === undefined ? '' : presentation.slide_index + 1,
		slide_count: presentation?.active?.slide_count ?? '',
		group: presentation?.group ?? '',

		audio_state: audio?.state ?? '',
		audio_track: audio?.item?.name ?? '',
		audio_elapsed: formatTime(audio?.position_ms),
		audio_remaining: formatTime(audio?.remaining_ms),
		audio_duration: formatTime(audio?.duration_ms),
		audio_volume: audio?.volume ?? '',
		audio_muted: audio?.muted ?? false,

		media_bg_state: background.state,
		media_bg_name: background.name,
		media_bg_elapsed: background.elapsed,
		media_bg_remaining: background.remaining,
		media_ann_state: announcements.state,
		media_ann_name: announcements.name,
		media_ann_remaining: announcements.remaining,

		overlays_live_count: state.overlays.live.length,
		overlays_live: state.overlays.live
			.map((live) => [live.overlay_name, live.slide_name].filter(Boolean).join(' / '))
			.join(', '),

		stage_message: state.stage.message,

		...clearLayerValues(state),

		timers_running: state.timers.timers.filter((timer) => timer.state === 'running').length,
		...Object.fromEntries(
			state.timers.timers.flatMap((timer, index) => [
				[`timer_${index + 1}_name`, timer.name],
				[`timer_${index + 1}_time`, timer.text],
				[`timer_${index + 1}_state`, timer.state],
			]),
		),
	}
}
