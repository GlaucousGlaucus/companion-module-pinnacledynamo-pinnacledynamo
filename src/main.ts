import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { getActionDefinitions } from './actions.js'
import {
	ApiError,
	PdApiClient,
	type ApiTarget,
	type AudioStatus,
	type MacroCollection,
	type MediaStatus,
	type Overlay,
	type OverlaysStatus,
	type Playlist,
	type PresentationStatus,
	type LayersStatus,
	type StageStatus,
	type TimersStatus,
} from './api.js'
import { DEFAULT_CONFIG, getConfigFields, type ModuleConfig, type ModuleSecrets } from './config.js'
import { EventStream, type ServerEvent } from './events.js'
import { getFeedbackDefinitions } from './feedbacks.js'
import { getPresets } from './presets.js'
import { AppState } from './state.js'
import type { ModuleTypes } from './types.js'
import { UpgradeScripts } from './upgrades.js'
import { getVariableDefinitions, getVariableValues } from './variables.js'

/** The app's /events version this module understands. */
const SUPPORTED_EVENTS_VERSION = 1

export default class PinnacleDynamoInstance extends InstanceBase<ModuleTypes> {
	readonly state = new AppState()
	#config: ModuleConfig = DEFAULT_CONFIG
	#secrets: ModuleSecrets = {}
	#client: PdApiClient | null = null
	#events: EventStream | null = null
	#macroIcons = new Map<number, string>()
	#lastError = ''

	async init(config: ModuleConfig, _isFirstInit: boolean, secrets: ModuleSecrets): Promise<void> {
		this.#applyDefinitions()
		await this.configUpdated(config, secrets)
	}

	async destroy(): Promise<void> {
		this.#events?.stop()
		this.#events = null
		this.#client = null
	}

	async configUpdated(config: ModuleConfig, secrets: ModuleSecrets): Promise<void> {
		this.#config = { ...DEFAULT_CONFIG, ...config }
		this.#secrets = secrets ?? {}
		this.#events?.stop()
		this.#events = null

		const host = this.#config.host?.trim()
		if (!host) {
			this.#client = null
			this.updateStatus(InstanceStatus.BadConfig, 'Set the host')
			return
		}

		const target: ApiTarget = { host, port: this.#config.port, apiKey: this.#secrets.apiKey?.trim() ?? '' }
		this.#client = new PdApiClient(target)
		this.updateStatus(InstanceStatus.Connecting)
		this.#events = new EventStream(target, {
			onOpen: () => this.#onStreamOpen(),
			onEvent: (event) => this.#onEvent(event),
			onError: (err) => this.#onStreamError(err),
		})
		this.#events.start()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return getConfigFields()
	}

	// --- connection ----------------------------------------------------------------------------- //

	#onStreamOpen(): void {
		this.#lastError = ''
		this.updateStatus(InstanceStatus.Ok)
		void this.refreshLists()
	}

	#onStreamError(err: unknown): void {
		const message = err instanceof Error ? err.message : String(err)
		if (err instanceof ApiError && err.status === 401) {
			this.updateStatus(InstanceStatus.AuthenticationFailure, 'Wrong or missing API key')
		} else {
			this.updateStatus(InstanceStatus.ConnectionFailure, message)
		}
		// Log each distinct failure once, not on every retry.
		if (message !== this.#lastError) {
			this.#lastError = message
			this.log('warn', `Connection to Pinnacle Dynamo failed: ${message}`)
		}
	}

	#onEvent({ event, data }: ServerEvent): void {
		const state = this.state
		switch (event) {
			case 'hello': {
				const version = (data as { version?: number }).version
				if (version !== SUPPORTED_EVENTS_VERSION) {
					this.log(
						'warn',
						`Pinnacle Dynamo sends events version ${version}; this module expects ${SUPPORTED_EVENTS_VERSION}`,
					)
				}
				return
			}
			case 'presentation':
				state.presentation = data as PresentationStatus
				this.checkFeedbacks('group_live')
				break
			case 'audio':
				state.audio = data as AudioStatus
				this.checkFeedbacks('audio_state', 'audio_muted')
				break
			case 'media':
				state.media = data as MediaStatus
				this.checkFeedbacks('media_state')
				break
			case 'overlays':
				state.overlays = data as OverlaysStatus
				this.checkFeedbacks('overlay_live')
				break
			case 'stage':
				state.stage = data as StageStatus
				this.checkFeedbacks('stage_message_shown')
				break
			case 'layers':
				state.layers = data as LayersStatus
				this.checkFeedbacks('layer_uncleared')
				break
			case 'timers': {
				const listBefore = state.timerListKey()
				state.timers = data as TimersStatus
				if (state.timerListKey() !== listBefore) {
					// New, removed or renamed timers change dropdowns, variables and presets.
					this.#applyDefinitions()
					return
				}
				this.checkFeedbacks('timer_state', 'timer_overran', 'timer_time_below')
				break
			}
			default:
				return
		}
		this.setVariableValues(getVariableValues(state))
	}

	// --- lists and definitions ------------------------------------------------------------------ //

	client(): PdApiClient {
		if (!this.#client) throw new Error('Not configured')
		return this.#client
	}

	/** Reloads macros, overlays and playlists, then rebuilds dropdowns and presets. */
	async refreshLists(): Promise<void> {
		const client = this.#client
		if (!client) return
		const results = await Promise.allSettled([
			client.get<MacroCollection[]>('/macro-collections'),
			client.get<Overlay[]>('/overlays'),
			client.get<Playlist[]>('/media/playlists'),
			client.get<Playlist[]>('/audio/playlists'),
		])
		const [collections, overlays, mediaPlaylists, audioPlaylists] = results
		const failures = results.filter((result) => result.status === 'rejected')
		for (const failure of failures) {
			this.log('warn', `Could not load a list: ${String(failure.reason)}`)
		}
		if (collections.status === 'fulfilled') this.state.macroCollections = collections.value
		if (overlays.status === 'fulfilled') this.state.overlayList = overlays.value
		if (mediaPlaylists.status === 'fulfilled') this.state.mediaPlaylists = mediaPlaylists.value
		if (audioPlaylists.status === 'fulfilled') this.state.audioPlaylists = audioPlaylists.value

		await this.#loadMacroIcons(client)
		this.#applyDefinitions()
	}

	async #loadMacroIcons(client: PdApiClient): Promise<void> {
		const icons = new Map<number, string>()
		const macros = this.state.macroCollections.flatMap((collection) => collection.macros)
		await Promise.all(
			macros.map(async (macro) => {
				try {
					icons.set(macro.id, await client.getPngBase64(`/macros/${macro.id}/icon`))
				} catch {
					// A macro without a renderable icon just gets a text button.
				}
			}),
		)
		this.#macroIcons = icons
	}

	#applyDefinitions(): void {
		this.setActionDefinitions(getActionDefinitions(this))
		this.setFeedbackDefinitions(getFeedbackDefinitions(this.state))
		this.setVariableDefinitions(getVariableDefinitions(this.state))
		const { structure, presets } = getPresets({ state: this.state, label: this.label, macroIcons: this.#macroIcons })
		this.setPresetDefinitions(structure, presets)
		this.setVariableValues(getVariableValues(this.state))
		this.checkAllFeedbacks()
	}
}

export { UpgradeScripts }
