import type {
	CompanionButtonStyleProps,
	CompanionPresetDefinitions,
	CompanionPresetSection,
	CompanionSimplePresetDefinition,
	CompanionOptionValues,
} from '@companion-module/base'
import { COLORS } from './feedbacks.js'
import { overlaySlideKey, type AppState } from './state.js'
import type { ModuleTypes } from './types.js'

type Preset = CompanionSimplePresetDefinition<ModuleTypes>

interface Feedback {
	feedbackId: string
	options: CompanionOptionValues
	style: Partial<CompanionButtonStyleProps>
}

function style(text: string, bgcolor: string = COLORS.black, size: CompanionButtonStyleProps['size'] = 'auto') {
	return { text, size, color: COLORS.white, bgcolor }
}

function button(
	name: string,
	text: string,
	actionId: string,
	options: CompanionOptionValues = {},
	extra: { bgcolor?: string; feedbacks?: Feedback[]; png64?: string; size?: CompanionButtonStyleProps['size'] } = {},
): Preset {
	return {
		type: 'simple',
		name,
		style: {
			...style(text, extra.bgcolor, extra.size),
			...(extra.png64 ? { png64: extra.png64, pngalignment: 'center:top', alignment: 'center:bottom' } : {}),
		},
		steps: [{ down: [{ actionId, options }], up: [] }],
		feedbacks: extra.feedbacks ?? [],
	}
}

export interface PresetInput {
	state: AppState
	/** The connection label, used in variable references such as $(label:group). */
	label: string
	/** Rendered macro icons by macro id, as base64 PNG. */
	macroIcons: Map<number, string>
}

export function getPresets(input: PresetInput): {
	structure: CompanionPresetSection<ModuleTypes>[]
	presets: CompanionPresetDefinitions<ModuleTypes>
} {
	const { state, label, macroIcons } = input
	const v = (name: string) => `$(${label}:${name})`
	const presets: Record<string, Preset> = {}
	const add = (id: string, preset: Preset): string => {
		presets[id] = preset
		return id
	}

	const presentation = [
		add('slide_previous', button('Previous slide', '◀ SLIDE', 'slide_previous')),
		add('slide_next', button('Next slide', 'SLIDE ▶', 'slide_next', {}, { bgcolor: COLORS.accent })),
		add('group_previous', button('Previous group', '◀ GROUP', 'group_previous')),
		add('group_next', button('Next group', 'GROUP ▶', 'group_next')),
		add(
			'slide_info',
			button(
				'Live slide',
				`${v('group')}\\n${v('slide_number')}/${v('slide_count')}`,
				'slide_next',
				{},
				{ size: '14' },
			),
		),
		add(
			'presentation_name',
			button('Presentation name', v('presentation_name'), 'presentation_retrigger', {}, { size: '14' }),
		),
		...['Verse 1', 'Chorus', 'Bridge'].map((group) =>
			add(
				`group_${group.toLowerCase().replace(/\W+/g, '_')}`,
				button(
					`Go to ${group}`,
					group.toUpperCase(),
					'group_by_name',
					{ name: group },
					{
						feedbacks: [{ feedbackId: 'group_live', options: { name: group }, style: { bgcolor: COLORS.live } }],
					},
				),
			),
		),
	]

	const clear = [
		add(
			'clear_all',
			button(
				'Clear all',
				'CLEAR ALL',
				'clear',
				{ layer: 'all' },
				{
					feedbacks: [{ feedbackId: 'layer_uncleared', options: { layer: 'any' }, style: { bgcolor: COLORS.live } }],
				},
			),
		),
		...(
			[
				['slide', 'SLIDE'],
				['media', 'MEDIA'],
				['announcements', 'ANNOUNCE'],
				['audio', 'AUDIO'],
				['overlays', 'OVERLAYS'],
			] as const
		).map(([layer, text]) =>
			add(
				`clear_${layer}`,
				button(
					`Clear ${layer}`,
					`CLEAR\\n${text}`,
					'clear',
					{ layer },
					{ feedbacks: [{ feedbackId: 'layer_uncleared', options: { layer }, style: { bgcolor: COLORS.live } }] },
				),
			),
		),
	]

	const macros = state.macroCollections.flatMap((collection) =>
		collection.macros.map((macro) =>
			add(
				`macro_${macro.id}`,
				button(
					`${collection.name} / ${macro.name}`,
					macro.name,
					'macro_trigger',
					{ macro: macro.id },
					{
						bgcolor: macro.color || COLORS.black,
						png64: macroIcons.get(macro.id),
						size: '14',
					},
				),
			),
		),
	)

	const overlays = state.overlayList.flatMap((overlay) =>
		overlay.slides.map((slide) => {
			const key = overlaySlideKey(overlay.id, slide.id)
			return add(
				`overlay_${overlay.id}_${slide.id}`,
				button(
					`${overlay.name} / ${slide.name}`,
					`${overlay.name}\\n${slide.name}`,
					'overlay_slide',
					{ slide: key, mode: 'toggle' },
					{
						size: '14',
						feedbacks: [{ feedbackId: 'overlay_live', options: { slide: key }, style: { bgcolor: COLORS.live } }],
					},
				),
			)
		}),
	)

	const audio = [
		add(
			'audio_toggle',
			button(
				'Play/Pause',
				`⏯\\n${v('audio_remaining')}`,
				'audio_transport',
				{ command: 'toggle' },
				{
					feedbacks: [
						{ feedbackId: 'audio_state', options: { state: 'playing' }, style: { bgcolor: COLORS.playing } },
						{ feedbackId: 'audio_state', options: { state: 'paused' }, style: { bgcolor: COLORS.paused } },
					],
				},
			),
		),
		add('audio_previous', button('Previous track', '⏮', 'audio_transport', { command: 'previous' }, { size: '24' })),
		add('audio_next', button('Next track', '⏭', 'audio_transport', { command: 'next' }, { size: '24' })),
		add(
			'audio_mute',
			button(
				'Mute',
				'MUTE',
				'audio_mute',
				{ mode: 'toggle' },
				{
					feedbacks: [{ feedbackId: 'audio_muted', options: {}, style: { bgcolor: COLORS.live } }],
				},
			),
		),
		add(
			'audio_track',
			button('Track name', v('audio_track'), 'audio_transport', { command: 'toggle' }, { size: '14' }),
		),
	]

	const media = [
		add(
			'media_bg_toggle',
			button(
				'Background play/pause',
				`BG ⏯\\n${v('media_bg_remaining')}`,
				'media_transport',
				{ layer: 'background', command: 'toggle' },
				{
					feedbacks: [
						{
							feedbackId: 'media_state',
							options: { layer: 'background', state: 'playing' },
							style: { bgcolor: COLORS.playing },
						},
						{
							feedbackId: 'media_state',
							options: { layer: 'background', state: 'paused' },
							style: { bgcolor: COLORS.paused },
						},
					],
				},
			),
		),
		add('media_previous', button('Previous media item', '◀ MEDIA', 'media_item_step', { direction: 'previous' })),
		add('media_next', button('Next media item', 'MEDIA ▶', 'media_item_step', { direction: 'next' })),
	]

	const stage = [
		add(
			'stage_clear',
			button(
				'Clear stage message',
				'CLEAR\\nMSG',
				'stage_message_clear',
				{},
				{
					feedbacks: [{ feedbackId: 'stage_message_shown', options: {}, style: { bgcolor: COLORS.paused } }],
				},
			),
		),
		add('stage_wrap_up', button('Stage message: Wrap up', 'WRAP UP', 'stage_message', { message: 'Please wrap up' })),
		add('stage_normal', button('Stage layout: Normal', 'STAGE\\nNORMAL', 'stage_layout', { layout: 'normal' })),
	]

	const timers = [
		...state.timers.timers.flatMap((timer, index) => {
			const n = index + 1
			const which = { timer: timer.id }
			return [
				add(
					`timer_${timer.id}_toggle`,
					button(
						`${timer.name}: start / stop`,
						`${timer.name}\\n${v(`timer_${n}_time`)}`,
						'timer_operation',
						{ ...which, operation: 'toggle' },
						{
							size: '14',
							feedbacks: [
								{
									feedbackId: 'timer_state',
									options: { ...which, state: 'running' },
									style: { bgcolor: COLORS.playing },
								},
								{
									feedbackId: 'timer_state',
									options: { ...which, state: 'paused' },
									style: { bgcolor: COLORS.paused },
								},
								{
									feedbackId: 'timer_state',
									options: { ...which, state: 'finished' },
									style: { bgcolor: COLORS.live },
								},
								{ feedbackId: 'timer_overran', options: which, style: { bgcolor: COLORS.live } },
							],
						},
					),
				),
				add(
					`timer_${timer.id}_reset`,
					button(
						`${timer.name}: reset`,
						`RESET\\n${timer.name}`,
						'timer_operation',
						{ ...which, operation: 'reset' },
						{ size: '14' },
					),
				),
				add(
					`timer_${timer.id}_plus`,
					button(
						`${timer.name}: +1 minute`,
						`+1 MIN\\n${timer.name}`,
						'timer_increment',
						{ ...which, seconds: 60 },
						{ size: '14' },
					),
				),
				add(
					`timer_${timer.id}_minus`,
					button(
						`${timer.name}: -1 minute`,
						`-1 MIN\\n${timer.name}`,
						'timer_increment',
						{ ...which, seconds: -60 },
						{ size: '14' },
					),
				),
			]
		}),
		add('timers_start_all', button('Start all timers', 'START\\nALL', 'timer_all_operation', { operation: 'start' })),
		add('timers_stop_all', button('Stop all timers', 'STOP\\nALL', 'timer_all_operation', { operation: 'stop' })),
		add('timers_reset_all', button('Reset all timers', 'RESET\\nALL', 'timer_all_operation', { operation: 'reset' })),
	]

	const tools = [add('find_mouse', button('Find my mouse', 'FIND\\nMOUSE', 'find_mouse'))]

	const structure: CompanionPresetSection<ModuleTypes>[] = [
		{ id: 'presentation', name: 'Presentation', definitions: presentation },
		{ id: 'clear', name: 'Clear', definitions: clear },
		{ id: 'macros', name: 'Macros', definitions: macros },
		{ id: 'overlays', name: 'Overlays', definitions: overlays },
		{ id: 'audio', name: 'Audio', definitions: audio },
		{ id: 'media', name: 'Media', definitions: media },
		{ id: 'stage', name: 'Stage', definitions: stage },
		{ id: 'timers', name: 'Timers', definitions: timers },
		{ id: 'tools', name: 'Tools', definitions: tools },
	].filter((section) => section.definitions.length > 0)

	return { structure, presets }
}
