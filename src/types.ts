import type {
	CompanionActionSchemaWithoutResult,
	CompanionFeedbackSchema,
	CompanionOptionValues,
	CompanionVariableValues,
} from '@companion-module/base'
import type { ModuleConfig, ModuleSecrets } from './config.js'

export type ModuleTypes = {
	config: ModuleConfig
	secrets: ModuleSecrets
	actions: Record<string, CompanionActionSchemaWithoutResult<CompanionOptionValues>>
	feedbacks: Record<string, CompanionFeedbackSchema<CompanionOptionValues>>
	variables: CompanionVariableValues
}
