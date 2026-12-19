import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	host: string
	port: number
}

export type ModuleSecrets = {
	apiKey?: string
}

export const DEFAULT_CONFIG: ModuleConfig = {
	host: '127.0.0.1',
	port: 5010,
}

export function getConfigFields(): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'info',
			width: 12,
			label: '',
			value:
				'To control Pinnacle Dynamo from another computer, open Settings → API in the app, tick ' +
				'"Allow network access" and copy the API key here. On the same computer, use 127.0.0.1 and leave the key empty.',
		},
		{
			type: 'textinput',
			id: 'host',
			label: 'Host',
			width: 8,
			default: DEFAULT_CONFIG.host,
			minLength: 1,
		},
		{
			type: 'number',
			id: 'port',
			label: 'Port',
			width: 4,
			default: DEFAULT_CONFIG.port,
			min: 1,
			max: 65535,
			asInteger: true,
		},
		{
			type: 'secret-text',
			id: 'apiKey',
			label: 'API key',
			tooltip: 'Settings → API → API Key in Pinnacle Dynamo. Not needed on the same computer.',
			width: 12,
		},
	]
}
