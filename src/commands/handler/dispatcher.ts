import { isEmpty, isNil } from "lodash-es";
import type {
	BaseCommand,
	CommandContext,
	CommandResult,
} from "@/commands/api";
import { permissionManager } from "@/permission";

class CommandRegistry {
	private commands: Map<string, BaseCommand> = new Map();

	register(command: BaseCommand): void {
		this.commands.set(command.name, command);
	}

	getCommand(name: string): BaseCommand | undefined {
		return this.commands.get(name);
	}

	getAllCommands(): Map<string, BaseCommand> {
		return new Map(this.commands);
	}

	hasCommand(name: string): boolean {
		return this.commands.has(name);
	}
}

export const commandRegistry = new CommandRegistry();

export interface DispatchResult extends CommandResult {
	commandName: string;
}

export interface PreDispatchResult {
	commandName: string;
	pendingMessage?: string;
	ready: boolean;
}

export class CommandDispatcher {
	async dispatch(
		message: string,
		userId: string,
	): Promise<DispatchResult | null> {
		const parsed = this.parseCommand(message);
		if (!parsed) {
			return null;
		}

		const { commandName, args } = parsed;
		const command = commandRegistry.getCommand(commandName);

		if (!command) {
			return {
				success: false,
				message: `未知命令: ${commandName}`,
				commandName,
			};
		}

		const requiredPermission = this.getRequiredPermission(command, args);
		if (!permissionManager.checkPermission(userId, requiredPermission)) {
			return {
				success: false,
				message: `权限不足: 需要 ${requiredPermission} 权限`,
				commandName,
			};
		}

		const context: CommandContext = {
			userId,
			args,
			rawMessage: message,
		};

		const result = await command.execute(context);

		return {
			...result,
			commandName,
		};
	}

	preDispatch(message: string, userId: string): PreDispatchResult {
		const parsed = this.parseCommand(message);
		if (!parsed) {
			return { commandName: "", ready: false };
		}

		const { commandName, args } = parsed;
		const command = commandRegistry.getCommand(commandName);

		if (!command) {
			return { commandName, ready: false };
		}

		const requiredPermission = this.getRequiredPermission(command, args);
		if (!permissionManager.checkPermission(userId, requiredPermission)) {
			return { commandName, ready: false };
		}

		const context: CommandContext = {
			userId,
			args,
			rawMessage: message,
		};

		const pendingMessage =
			"getPendingMessage" in command &&
			typeof command.getPendingMessage === "function"
				? command.getPendingMessage(context)
				: undefined;

		return {
			commandName,
			pendingMessage,
			ready: true,
		};
	}

	private parseCommand(
		message: string,
	): { commandName: string; args: string[] } | null {
		const trimmed = message.trim();

		if (isEmpty(trimmed) || !trimmed.startsWith("/")) {
			return null;
		}

		const parts = trimmed.slice(1).split(/\s+/);
		const commandName = parts[0]?.toLowerCase();

		if (isEmpty(commandName)) {
			return null;
		}

		const cmdName = commandName ?? "";
		return {
			commandName: cmdName,
			args: parts.slice(1),
		};
	}

	private getRequiredPermission(command: BaseCommand, args: string[]): string {
		const info = command.getInfo();

		if (info.subCommands && info.subCommands.size > 0 && args.length > 0) {
			const firstArg = args[0];
			if (!isNil(firstArg)) {
				const subCommand = info.subCommands.get(firstArg);
				if (subCommand) {
					return subCommand.requiredPermission;
				}
			}
		}

		return info.requiredPermission;
	}
}

export const commandDispatcher = new CommandDispatcher();
