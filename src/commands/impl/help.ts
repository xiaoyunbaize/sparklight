import type { CommandContext, CommandResult } from "@/commands/api";
import { BaseCommand } from "@/commands/api";
import { commandRegistry } from "@/commands/handler";

export class HelpCommand extends BaseCommand {
	readonly name = "help";
	readonly description = "显示所有可用命令的帮助信息";
	readonly usage = "/help [command]";
	readonly examples = ["/help", "/help server"];
	readonly requiredPermission = "help";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [targetCommand] = context.args;

		if (targetCommand) {
			return this.showCommandHelp(targetCommand);
		}

		return this.showAllHelp();
	}

	private showCommandHelp(commandName: string): CommandResult {
		const command = commandRegistry.getCommand(commandName);
		if (!command) {
			return this.error(`未找到命令: ${commandName}`);
		}

		const info = command.getInfo();
		return this.success(this.formatCommandHelp(info));
	}

	private showAllHelp(): CommandResult {
		const commands = commandRegistry.getAllCommands();
		const helpLines = ["可用命令列表\n"];

		for (const [_name, cmd] of commands) {
			const info = cmd.getInfo();
			const subCommands = info.subCommands;

			helpLines.push(`/${info.name}`);
			helpLines.push(`  描述: ${info.description}`);
			helpLines.push(`  用法: ${info.usage}`);
			helpLines.push(`  权限: ${info.requiredPermission}`);

			if (subCommands && subCommands.size > 0) {
				helpLines.push("  子命令:");
				for (const [, subInfo] of subCommands) {
					helpLines.push(`    ${subInfo.name} - ${subInfo.description}`);
				}
			}

			helpLines.push("");
		}

		return this.success(helpLines.join("\n"));
	}

	private formatCommandHelp(info: ReturnType<BaseCommand["getInfo"]>): string {
		const lines = [
			`/${info.name}`,
			`描述: ${info.description}`,
			`用法: ${info.usage}`,
			`权限: ${info.requiredPermission}`,
			"",
			"示例:",
			...info.examples.map((ex) => `  ${ex}`),
		];

		if (info.subCommands && info.subCommands.size > 0) {
			lines.push("", "子命令:");
			for (const [, subInfo] of info.subCommands) {
				lines.push(
					`  ${subInfo.name}`,
					`    描述: ${subInfo.description}`,
					`    用法: ${subInfo.usage}`,
					`    权限: ${subInfo.requiredPermission}`,
				);
			}
		}

		return lines.join("\n");
	}
}
