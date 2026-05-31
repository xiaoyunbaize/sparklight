export interface CommandContext {
	userId: string;
	args: string[];
	rawMessage: string;
}

export interface CommandResult {
	success: boolean;
	message: string;
	data?: unknown;
	pendingMessage?: string;
}

export interface CommandInfo {
	name: string;
	description: string;
	usage: string;
	examples: string[];
	requiredPermission: string;
	subCommands?: Map<string, SubCommandInfo>;
}

export interface SubCommandInfo {
	name: string;
	description: string;
	usage: string;
	examples: string[];
	requiredPermission: string;
}
