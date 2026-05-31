import type { CommandContext, CommandInfo, CommandResult } from "./types";

export abstract class BaseCommand {
	abstract readonly name: string;
	abstract readonly description: string;
	abstract readonly usage: string;
	abstract readonly examples: string[];
	abstract readonly requiredPermission: string;

	abstract execute(context: CommandContext): Promise<CommandResult>;

	getInfo(): CommandInfo {
		return {
			name: this.name,
			description: this.description,
			usage: this.usage,
			examples: this.examples,
			requiredPermission: this.requiredPermission,
		};
	}

	protected success(message: string, data?: unknown): CommandResult {
		return { success: true, message, data };
	}

	protected error(message: string): CommandResult {
		return { success: false, message };
	}
}
