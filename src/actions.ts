import type {
	CompanionActionDefinition,
	CompanionActionDefinitions,
	CompanionInputFieldDropdown,
	CompanionOptionValues,
	DropdownChoice,
} from '@companion-module/base'
import { segment, type MediaLayer, type PdApiClient, type TimerOperation } from './api.js'
import { parseDuration, parseOverlaySlideKey, overlaySlideKey, type AppState } from './state.js'
import type { ModuleTypes } from './types.js'

type ActionDefinitions = CompanionActionDefinitions<ModuleTypes['actions']>
type ActionDefinition = CompanionActionDefinition<ModuleTypes['actions'][string]>

export interface ActionContext {
	readonly state: AppState
	/** Throws when not configured; the error is logged by the caller. */
	client(): PdApiClient
	refreshLists(): Promise<void>
}

// --- option helpers --------------------------------------------------------------------------- //

export function str(options: CompanionOptionValues, key: string): string {
	const value = options[key]
	if (value === undefined || value === null) return ''
	return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export function num(options: CompanionOptionValues, key: string, fallback = 0): number {
	const value = Number(options[key])
	return Number.isFinite(value) ? value : fallback
}

export const LAYER_CHOICES: DropdownChoice<MediaLayer>[] = [
	{ id: 'background', label: 'Background' },
	{ id: 'announcements', label: 'Announcements' },
]

export const CLEAR_CHOICES: DropdownChoice<string>[] = [
	{ id: 'all', label: 'All layers' },
	{ id: 'slide', label: 'Slide' },
	{ id: 'media', label: 'Media' },
	{ id: 'announcements', label: 'Announcements' },
	{ id: 'audio', label: 'Audio' },
	{ id: 'overlays', label: 'Overlays' },
]

export const LAYER_STATUS_CHOICES: DropdownChoice<string>[] = [
	{ id: 'any', label: 'Any layer' },
	{ id: 'slide', label: 'Slide' },
	{ id: 'media', label: 'Media' },
	{ id: 'announcements', label: 'Announcements' },
	{ id: 'audio', label: 'Audio' },
	{ id: 'overlays', label: 'Overlays' },
]

export const STAGE_LAYOUT_CHOICES: DropdownChoice<string>[] = [
	{ id: 'normal', label: 'Normal' },
	{ id: 'slides-view', label: 'Slides view' },
	{ id: 'audience-scene', label: 'Audience scene' },
	{ id: 'screen-capture', label: 'Screen capture' },
	{ id: 'window-capture', label: 'Window capture' },
]

export const TIMER_OPERATION_CHOICES: DropdownChoice<TimerOperation>[] = [
	{ id: 'toggle', label: 'Start / stop' },
	{ id: 'start', label: 'Start' },
	{ id: 'stop', label: 'Stop (pause)' },
	{ id: 'reset', label: 'Reset' },
]

export function timerChoices(state: AppState): DropdownChoice<string>[] {
	return state.timers.timers.map((timer) => ({ id: timer.id, label: timer.name }))
}

export function timerOption(state: AppState): CompanionInputFieldDropdown {
	const choices = timerChoices(state)
	return {
		type: 'dropdown',
		id: 'timer',
		label: 'Timer',
		default: choices[0]?.id ?? '',
		choices,
		allowCustom: true,
		tooltip: 'Pick a timer, or type its name.',
	}
}

export function macroChoices(state: AppState): DropdownChoice<number>[] {
	return state.macroCollections.flatMap((collection) =>
		collection.macros.map((macro) => ({ id: macro.id, label: `${collection.name} / ${macro.name}` })),
	)
}

export function overlaySlideChoices(state: AppState): DropdownChoice<string>[] {
	return state.overlayList.flatMap((overlay) =>
		overlay.slides.map((slide) => ({
			id: overlaySlideKey(overlay.id, slide.id),
			label: `${overlay.name} / ${slide.name}`,
		})),
	)
}

function playlistChoices(playlists: { id: number; name: string }[]): DropdownChoice<number>[] {
	return playlists.map((playlist) => ({ id: playlist.id, label: playlist.name }))
}

function firstId<T extends string | number>(choices: DropdownChoice<T>[], fallback: T): T {
	return choices[0]?.id ?? fallback
}

// --- definitions ------------------------------------------------------------------------------ //

export function getActionDefinitions(ctx: ActionContext): ActionDefinitions {
	const { state } = ctx
	const api = (): PdApiClient => ctx.client()
	const macros = macroChoices(state)
	const overlaySlides = overlaySlideChoices(state)
	const mediaPlaylists = playlistChoices(state.mediaPlaylists)
	const audioPlaylists = playlistChoices(state.audioPlaylists)
	const timer = (options: CompanionOptionValues): string => {
		const ref = str(options, 'timer').trim()
		if (!ref) throw new Error('Pick a timer')
		return segment(ref)
	}
	const startAfter = {
		type: 'checkbox' as const,
		id: 'start',
		label: 'Start it',
		default: true,
	}
	/** Changing a timer's settings resets it; PUT /timers/{t}/start also starts it. */
	const setTimer = async (options: CompanionOptionValues, settings: Record<string, unknown>) =>
		options.start === true
			? api().put(`/timers/${timer(options)}/start`, settings)
			: api().put(`/timers/${timer(options)}`, settings)

	const simple = (name: string, run: () => Promise<unknown>, description?: string): ActionDefinition => ({
		name,
		description,
		options: [],
		callback: async () => {
			await run()
		},
	})

	return {
		// Presentation
		slide_next: simple('Presentation: Next slide', async () => api().post('/presentation/active/next/trigger')),
		slide_previous: simple('Presentation: Previous slide', async () =>
			api().post('/presentation/active/previous/trigger'),
		),
		group_next: simple('Presentation: Next group', async () => api().post('/presentation/active/groups/next/trigger')),
		group_previous: simple('Presentation: Previous group', async () =>
			api().post('/presentation/active/groups/previous/trigger'),
		),
		group_by_name: {
			name: 'Presentation: Go to group by name',
			description: 'Pressing it again walks through groups with the same name, e.g. each Chorus.',
			options: [{ type: 'textinput', id: 'name', label: 'Group name', default: 'Chorus', minLength: 1 }],
			callback: async (action) => {
				await api().post(`/presentation/active/groups/by-name/${segment(str(action.options, 'name'))}/trigger`)
			},
		},
		slide_go_to: {
			name: 'Presentation: Go to slide number',
			options: [{ type: 'number', id: 'number', label: 'Slide number', default: 1, min: 1, max: 999, asInteger: true }],
			callback: async (action) => {
				await api().post(`/presentation/active/slides/${num(action.options, 'number', 1) - 1}/trigger`)
			},
		},
		presentation_retrigger: simple('Presentation: Show first slide of active presentation', async () =>
			api().post('/presentation/active/trigger'),
		),
		presentation_focus: {
			name: 'Presentation: Select next or previous presentation',
			description: 'Moves the selection in the loaded playlist without sending anything live.',
			options: [
				{
					type: 'dropdown',
					id: 'direction',
					label: 'Direction',
					default: 'next',
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'previous', label: 'Previous' },
					],
				},
			],
			callback: async (action) => {
				await api().post(`/presentation/${str(action.options, 'direction') === 'previous' ? 'previous' : 'next'}/focus`)
			},
		},
		presentation_item_trigger: {
			name: 'Presentation: Show playlist item',
			description: 'Items are numbered from 1 in the loaded playlist, so reordering the playlist changes them.',
			options: [{ type: 'number', id: 'number', label: 'Item number', default: 1, min: 1, max: 9999, asInteger: true }],
			callback: async (action) => {
				await api().post(`/presentation/items/${num(action.options, 'number', 1) - 1}/trigger`)
			},
		},

		// Clear
		clear: {
			name: 'Clear: Layer',
			options: [{ type: 'dropdown', id: 'layer', label: 'Layer', default: 'all', choices: CLEAR_CHOICES }],
			callback: async (action) => {
				const layer = str(action.options, 'layer') || 'all'
				await api().delete(`/clear/layer/${segment(layer)}`)
			},
		},

		// Macros
		macro_trigger: {
			name: 'Macro: Run',
			options: [
				{
					type: 'dropdown',
					id: 'macro',
					label: 'Macro',
					default: firstId(macros, 0),
					choices: macros,
					allowCustom: true,
				},
			],
			callback: async (action) => {
				await api().post(`/macros/${segment(num(action.options, 'macro'))}/trigger`)
			},
		},

		// Overlays
		overlay_slide: {
			name: 'Overlay: Show, hide or toggle a slide',
			options: [
				{
					type: 'dropdown',
					id: 'slide',
					label: 'Overlay slide',
					default: firstId(overlaySlides, ''),
					choices: overlaySlides,
					allowCustom: true,
				},
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'trigger', label: 'Show' },
						{ id: 'clear', label: 'Hide' },
					],
				},
			],
			callback: async (action) => {
				const slide = parseOverlaySlideKey(str(action.options, 'slide'))
				if (!slide) throw new Error('Choose an overlay slide')
				let mode = str(action.options, 'mode')
				if (mode === 'toggle') mode = state.isOverlaySlideLive(slide.overlayId, slide.slideId) ? 'clear' : 'trigger'
				await api().post(
					`/overlays/${slide.overlayId}/slides/${segment(slide.slideId)}/${mode === 'clear' ? 'clear' : 'trigger'}`,
				)
			},
		},

		// Audio
		audio_transport: {
			name: 'Audio: Transport',
			options: [
				{
					type: 'dropdown',
					id: 'command',
					label: 'Command',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'Play/Pause' },
						{ id: 'play', label: 'Play' },
						{ id: 'pause', label: 'Pause' },
						{ id: 'restart', label: 'Restart track' },
						{ id: 'next', label: 'Next track' },
						{ id: 'previous', label: 'Previous track' },
					],
				},
			],
			callback: async (action) => {
				await api().post(`/audio/${segment(str(action.options, 'command') || 'toggle')}`)
			},
		},
		audio_seek: {
			name: 'Audio: Seek by seconds',
			options: [
				{ type: 'number', id: 'seconds', label: 'Seconds (negative goes back)', default: 10, min: -3600, max: 3600 },
			],
			callback: async (action) => {
				await api().post('/audio/seek', { seconds: num(action.options, 'seconds') })
			},
		},
		audio_volume: {
			name: 'Audio: Volume',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					default: 'set',
					choices: [
						{ id: 'set', label: 'Set' },
						{ id: 'up', label: 'Up' },
						{ id: 'down', label: 'Down' },
					],
				},
				{
					type: 'number',
					id: 'volume',
					label: 'Volume (0-100)',
					default: 80,
					min: 0,
					max: 100,
					asInteger: true,
					isVisibleExpression: "$(options:mode) == 'set'",
				},
			],
			callback: async (action) => {
				const mode = str(action.options, 'mode')
				if (mode === 'up' || mode === 'down') await api().post(`/audio/volume/${mode}`)
				else await api().put('/audio/volume', { volume: num(action.options, 'volume', 80) })
			},
		},
		audio_mute: {
			name: 'Audio: Mute',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'on', label: 'Mute' },
						{ id: 'off', label: 'Unmute' },
					],
				},
			],
			callback: async (action) => {
				const mode = str(action.options, 'mode')
				if (mode === 'toggle') await api().post('/audio/mute/toggle')
				else await api().put('/audio/mute', { muted: mode === 'on' })
			},
		},
		audio_playlist: {
			name: 'Audio: Select playlist',
			options: [
				{
					type: 'dropdown',
					id: 'playlist',
					label: 'Playlist',
					default: firstId(audioPlaylists, 0),
					choices: audioPlaylists,
					allowCustom: true,
				},
			],
			callback: async (action) => {
				await api().post(`/audio/playlists/${segment(num(action.options, 'playlist'))}/select`)
			},
		},

		// Media
		media_transport: {
			name: 'Media: Transport',
			options: [
				{ type: 'dropdown', id: 'layer', label: 'Layer', default: 'background', choices: LAYER_CHOICES },
				{
					type: 'dropdown',
					id: 'command',
					label: 'Command',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'Play/Pause' },
						{ id: 'play', label: 'Play' },
						{ id: 'pause', label: 'Pause' },
						{ id: 'restart', label: 'Restart' },
						{ id: 'mute/toggle', label: 'Toggle mute' },
					],
				},
			],
			callback: async (action) => {
				const layer = str(action.options, 'layer') || 'background'
				const command = str(action.options, 'command') || 'toggle'
				await api().post(`/media/${segment(layer)}/${command}`)
			},
		},
		media_seek: {
			name: 'Media: Seek by seconds',
			options: [
				{ type: 'dropdown', id: 'layer', label: 'Layer', default: 'background', choices: LAYER_CHOICES },
				{ type: 'number', id: 'seconds', label: 'Seconds (negative goes back)', default: 10, min: -3600, max: 3600 },
			],
			callback: async (action) => {
				const layer = str(action.options, 'layer') || 'background'
				await api().post(`/media/${segment(layer)}/seek`, { seconds: num(action.options, 'seconds') })
			},
		},
		media_item_step: {
			name: 'Media: Next or previous item',
			description: 'Shows the next or previous item of the loaded media playlist on the background layer.',
			options: [
				{
					type: 'dropdown',
					id: 'direction',
					label: 'Direction',
					default: 'next',
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'previous', label: 'Previous' },
					],
				},
			],
			callback: async (action) => {
				await api().post(`/media/${str(action.options, 'direction') === 'previous' ? 'previous' : 'next'}`)
			},
		},
		media_playlist: {
			name: 'Media: Select playlist',
			options: [
				{
					type: 'dropdown',
					id: 'playlist',
					label: 'Playlist',
					default: firstId(mediaPlaylists, 0),
					choices: mediaPlaylists,
					allowCustom: true,
				},
			],
			callback: async (action) => {
				await api().post(`/media/playlists/${segment(num(action.options, 'playlist'))}/select`)
			},
		},

		// Stage
		stage_message: {
			name: 'Stage: Show message',
			options: [{ type: 'textinput', id: 'message', label: 'Message', default: '', minLength: 1 }],
			callback: async (action) => {
				await api().put('/stage/message', { message: str(action.options, 'message') })
			},
		},
		stage_message_clear: simple('Stage: Clear message', async () => api().delete('/stage/message')),
		stage_layout: {
			name: 'Stage: Layout',
			options: [{ type: 'dropdown', id: 'layout', label: 'Layout', default: 'normal', choices: STAGE_LAYOUT_CHOICES }],
			callback: async (action) => {
				await api().put(`/stage/layout/${segment(str(action.options, 'layout') || 'normal')}`)
			},
		},

		// Timers
		timer_operation: {
			name: 'Timer: Start, stop or reset',
			options: [
				timerOption(state),
				{ type: 'dropdown', id: 'operation', label: 'Do', default: 'toggle', choices: TIMER_OPERATION_CHOICES },
			],
			callback: async (action) => {
				await api().post(`/timers/${timer(action.options)}/${segment(str(action.options, 'operation') || 'toggle')}`)
			},
		},
		timer_all_operation: {
			name: 'Timer: Start, stop or reset all timers',
			options: [{ type: 'dropdown', id: 'operation', label: 'Do', default: 'stop', choices: TIMER_OPERATION_CHOICES }],
			callback: async (action) => {
				await api().post(`/timers/${segment(str(action.options, 'operation') || 'stop')}`)
			},
		},
		timer_increment: {
			name: 'Timer: Add or take away time',
			description: 'A countdown gets more time left; a finished one is paused at its new time.',
			options: [
				timerOption(state),
				{
					type: 'number',
					id: 'seconds',
					label: 'Seconds (negative takes time away)',
					default: 60,
					min: -86400,
					max: 86400,
				},
			],
			callback: async (action) => {
				await api().post(`/timers/${timer(action.options)}/increment/${num(action.options, 'seconds', 0)}`)
			},
		},
		timer_set_countdown: {
			name: 'Timer: Set countdown',
			description: 'Makes the timer a countdown of this length. This resets it.',
			options: [
				timerOption(state),
				{
					type: 'textinput',
					id: 'duration',
					label: 'Length (seconds, M:SS or H:MM:SS)',
					default: '5:00',
					regex: '/^\\d+(:\\d{1,2}){0,2}$/',
				},
				startAfter,
			],
			callback: async (action) => {
				const duration = parseDuration(str(action.options, 'duration'))
				if (duration === null) throw new Error(`Not a length: ${str(action.options, 'duration')}`)
				await setTimer(action.options, { type: 'countdown', duration_ms: duration })
			},
		},
		timer_set_count_to_time: {
			name: 'Timer: Set count to time',
			description: 'Makes the timer count down to a time of day. This resets it.',
			options: [
				timerOption(state),
				{
					type: 'textinput',
					id: 'time',
					label: 'Time of day (HH:MM or HH:MM:SS)',
					default: '10:30',
					regex: '/^\\d{1,2}:\\d{2}(:\\d{2})?$/',
				},
				startAfter,
			],
			callback: async (action) => {
				await setTimer(action.options, { type: 'count_to_time', target_time: str(action.options, 'time').trim() })
			},
		},

		// Tools
		find_mouse: simple(
			'Tools: Find my mouse',
			async () => api().post('/tools/find-mouse'),
			'Moves the mouse pointer to the centre of the Pinnacle Dynamo window.',
		),

		// Module
		refresh_lists: simple(
			'Module: Refresh macros, overlays and playlists',
			async () => ctx.refreshLists(),
			'Reloads the dropdown choices and presets after you add or rename items in the app.',
		),
	}
}
