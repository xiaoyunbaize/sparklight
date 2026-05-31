import { BaseCommand } from "./base";
import type {
	CommandContext,
	CommandInfo,
	CommandResult,
	SubCommandInfo,
} from "./types";

export abstract class BaseSubCommand {
	abstract readonly name: string;
	abstract readonly description: string;
	abstract readonly usage: string;
	abstract readonly examples: string[];
	abstract readonly requiredPermission: string;

	abstract execute(context: CommandContext): Promise<CommandResult>;

	getInfo(): SubCommandInfo {
		return {
			name: this.name,
			description: this.description,
			usage: this.usage,
			examples: this.examples,
			requiredPermission: this.requiredPermission,
		};
	}

	getPendingMessage?(context: CommandContext): string | undefined;

	protected success(message: string, data?: unknown): CommandResult {
		return { success: true, message, data };
	}

	protected error(message: string): CommandResult {
		return { success: false, message };
	}
}

export abstract class BaseGroupCommand extends BaseCommand {
	protected subCommands: Map<string, BaseSubCommand> = new Map();

	protected registerSubCommand(subCommand: BaseSubCommand): void {
		this.subCommands.set(subCommand.name, subCommand);
	}

	getPendingMessage(context: CommandContext): string | undefined {
		const [subCommandName, ...remainingArgs] = context.args;
		if (!subCommandName) return undefined;

		const subCommand = this.subCommands.get(subCommandName);
		if (!subCommand?.getPendingMessage) return undefined;

		const subContext: CommandContext = {
			...context,
			args: remainingArgs,
		};

		return subCommand.getPendingMessage(subContext);
	}

	async execute(context: CommandContext): Promise<CommandResult> {
		const [subCommandName, ...remainingArgs] = context.args;

		if (!subCommandName) {
			return this.error(
				`Missing subcommand. Usage: ${this.usage}\nAvailable subcommands: ${this.getSubCommandList()}`,
			);
		}

		const subCommand = this.subCommands.get(subCommandName);
		if (!subCommand) {
			return this.error(
				`Unknown subcommand: ${subCommandName}\nAvailable subcommands: ${this.getSubCommandList()}`,
			);
		}

		const subContext: CommandContext = {
			...context,
			args: remainingArgs,
		};

		return subCommand.execute(subContext);
	}

	private getSubCommandList(): string {
		return Array.from(this.subCommands.keys()).join(", ");
	}

	override getInfo(): CommandInfo {
		const subCommandInfos = new Map<string, SubCommandInfo>();
		for (const [name, cmd] of this.subCommands) {
			subCommandInfos.set(name, cmd.getInfo());
		}

		return {
			name: this.name,
			description: this.description,
			usage: this.usage,
			examples: this.examples,
			requiredPermission: this.requiredPermission,
			subCommands: subCommandInfos,
		};
	}
}
