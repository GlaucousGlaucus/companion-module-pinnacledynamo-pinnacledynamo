import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { LAYER_CHOICES, LAYER_STATUS_CHOICES, num, overlaySlideChoices, str, timerOption } from './actions.js'
import { parseOverlaySlideKey, timerTextSeconds, type AppState } from './state.js'

export const COLORS = {
	white: '#ffffff',
	black: '#000000',
	live: '#c81e1e',
	playing: '#1e8c3c',
	paused: '#b47800',
	muted: '#5a5a5a',
	accent: '#1e64b4',
} as const

const STATE_CHOICES = [
	{ id: 'playing', label: 'Playing' },
	{ id: 'paused', label: 'Paused' },
	{ id: 'stopped', label: 'Stopped' },
]

export function getFeedbackDefinitions(state: AppState): CompanionFeedbackDefinitions {
	const overlaySlides = overlaySlideChoices(state)
	const timer = timerOption(state)

	return {
		group_live: {
			type: 'boolean',
			name: 'Presentation: Group is live',
			description: 'Matches the live group name, case ignored.',
			defaultStyle: { bgcolor: COLORS.live, color: COLORS.white },
			options: [{ type: 'textinput', id: 'name', label: 'Group name', default: 'Chorus' }],
			callback: (feedback) => {
				const live = state.presentation?.group
				return !!live && live.toLowerCase() === str(feedback.options, 'name').trim().toLowerCase()
			},
		},
		audio_state: {
			type: 'boolean',
			name: 'Audio: State',
			defaultStyle: { bgcolor: COLORS.playing, color: COLORS.white },
			options: [{ type: 'dropdown', id: 'state', label: 'State', default: 'playing', choices: STATE_CHOICES }],
			callback: (feedback) => state.audio?.state === str(feedback.options, 'state'),
		},
		audio_muted: {
			type: 'boolean',
			name: 'Audio: Muted',
			defaultStyle: { bgcolor: COLORS.muted, color: COLORS.white },
			options: [],
			callback: () => state.audio?.muted === true,
		},
		media_state: {
			type: 'boolean',
			name: 'Media: Layer state',
			defaultStyle: { bgcolor: COLORS.playing, color: COLORS.white },
			options: [
				{ type: 'dropdown', id: 'layer', label: 'Layer', default: 'background', choices: LAYER_CHOICES },
				{
					type: 'dropdown',
					id: 'state',
					label: 'State',
					default: 'playing',
					choices: [...STATE_CHOICES, { id: 'still', label: 'Showing an image' }],
				},
			],
			callback: (feedback) => {
				const layer = str(feedback.options, 'layer') === 'announcements' ? 'announcements' : 'background'
				return state.media?.[layer].state === str(feedback.options, 'state')
			},
		},
		overlay_live: {
			type: 'boolean',
			name: 'Overlay: Slide is live',
			defaultStyle: { bgcolor: COLORS.live, color: COLORS.white },
			options: [
				{
					type: 'dropdown',
					id: 'slide',
					label: 'Overlay slide',
					default: overlaySlides[0]?.id ?? '',
					choices: overlaySlides,
					allowCustom: true,
				},
			],
			callback: (feedback) => {
				const slide = parseOverlaySlideKey(str(feedback.options, 'slide'))
				return !!slide && state.isOverlaySlideLive(slide.overlayId, slide.slideId)
			},
		},
		timer_state: {
			type: 'boolean',
			name: 'Timer: State',
			defaultStyle: { bgcolor: COLORS.playing, color: COLORS.white },
			options: [
				timer,
				{
					type: 'dropdown',
					id: 'state',
					label: 'State',
					default: 'running',
					choices: [
						{ id: 'running', label: 'Running' },
						{ id: 'paused', label: 'Paused' },
						{ id: 'finished', label: 'Finished' },
						{ id: 'idle', label: 'Not started (or reset)' },
					],
				},
			],
			callback: (feedback) => state.findTimer(str(feedback.options, 'timer'))?.state === str(feedback.options, 'state'),
		},
		timer_overran: {
			type: 'boolean',
			name: 'Timer: Has overrun',
			description: 'A timer that may overrun has passed zero.',
			defaultStyle: { bgcolor: COLORS.live, color: COLORS.white },
			options: [timer],
			callback: (feedback) => state.findTimer(str(feedback.options, 'timer'))?.has_overran === true,
		},
		timer_time_below: {
			type: 'boolean',
			name: 'Timer: Time shown at or below',
			description: 'For a warning near the end of a countdown. Off once it has overrun, and while it is not started.',
			defaultStyle: { bgcolor: COLORS.paused, color: COLORS.white },
			options: [timer, { type: 'number', id: 'seconds', label: 'Seconds', default: 60, min: 0, max: 86400 }],
			callback: (feedback) => {
				const found = state.findTimer(str(feedback.options, 'timer'))
				if (!found || found.state === 'idle' || found.has_overran) return false
				const seconds = timerTextSeconds(found.text)
				return seconds !== null && seconds <= num(feedback.options, 'seconds', 0)
			},
		},
		layer_uncleared: {
			type: 'boolean',
			name: 'Clear: Layer has something on it',
			description: "Lit like the app's Clear buttons while the layer hasn't been cleared.",
			defaultStyle: { bgcolor: COLORS.live, color: COLORS.white },
			options: [{ type: 'dropdown', id: 'layer', label: 'Layer', default: 'any', choices: LAYER_STATUS_CHOICES }],
			callback: (feedback) => {
				const layer = str(feedback.options, 'layer') as keyof NonNullable<AppState['layers']>
				return state.layers?.[layer] === true
			},
		},
		stage_message_shown: {
			type: 'boolean',
			name: 'Stage: A message is shown',
			defaultStyle: { bgcolor: COLORS.paused, color: COLORS.white },
			options: [],
			callback: () => state.stage.message !== '',
		},
	}
}
