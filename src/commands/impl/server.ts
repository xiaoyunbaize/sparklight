import { isEmpty } from "lodash-es";
import {
	BaseGroupCommand,
	BaseSubCommand,
	type CommandContext,
	type CommandResult,
} from "@/commands/api";
import { configManager } from "@/config";
import { serverManager } from "@/server";
import { ServerStatus } from "@/server/types";

function formatUptime(ms: number): string {
	const seconds = Math.floor(ms / 1000);
	const minutes = Math.floor(seconds / 60);
	const hours = Math.floor(minutes / 60);
	const days = Math.floor(hours / 24);

	if (days > 0) return `${days}天 ${hours % 24}小时`;
	if (hours > 0) return `${hours}小时 ${minutes % 60}分钟`;
	if (minutes > 0) return `${minutes}分钟 ${seconds % 60}秒`;
	return `${seconds}秒`;
}

function formatServerList(): string {
	const allServers = serverManager.getAllServersStatus();
	const servers = configManager.getServers();

	if (isEmpty(allServers)) {
		return "没有配置任何服务器";
	}

	const lines: string[] = [];

	for (const serverInfo of allServers) {
		const config = servers[serverInfo.id];
		const status = serverInfo.status;
		const statusIcon =
			status === ServerStatus.RUNNING
				? "🟢"
				: status === ServerStatus.STARTING
					? "🟡"
					: status === ServerStatus.STOPPING
						? "🟠"
						: "⚫";

		let statusText = "";
		if (status === ServerStatus.RUNNING && serverInfo.uptime) {
			statusText = ` - 运行中 (${formatUptime(serverInfo.uptime)})`;
		} else if (status === ServerStatus.STARTING) {
			statusText = " - 启动中...";
		} else if (status === ServerStatus.STOPPING) {
			statusText = " - 停止中...";
		} else {
			statusText = " - 已停止";
		}

		lines.push(
			`${statusIcon} ${config?.name ?? serverInfo.id}${statusText}${serverInfo.port ? ` [端口: ${serverInfo.port}]` : ""}`,
		);
	}

	return lines.join("\n");
}

class ServerStartCommand extends BaseSubCommand {
	readonly name = "start";
	readonly description = "启动指定的服务器";
	readonly usage = "/server start <serverid/servername>";
	readonly examples = ["/server start thisisanid", "/server start 服务器111"];
	readonly requiredPermission = "server.start";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier] = context.args;

		if (isEmpty(identifier)) {
			return this.error(
				"请指定服务器ID或名称。用法: /server start <serverid/servername>",
			);
		}

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server) {
			return this.error(`服务器不存在: ${identifier}`);
		}

		if (serverManager.isServerRunning(server.id)) {
			return this.error(`服务器已在运行: ${server.name}`);
		}

		try {
			const serverInfo = await serverManager.startServer(identifier!);
			const config = configManager.getServerById(serverInfo.id);
			const general = configManager.getGeneral();
			const ipAddress = `${general.serverIp}:${serverInfo.port ?? config?.port ?? "?"}`;

			return {
				success: true,
				message: `服务器 "${serverInfo.name}" 启动成功！\n地址: ${ipAddress}\n端口: ${serverInfo.port ?? config?.port}`,
				data: {
					serverId: serverInfo.id,
					action: "start",
					port: serverInfo.port,
				},
			};
		} catch (error) {
			return this.error(
				`启动失败: ${error instanceof Error ? error.message : error}`,
			);
		}
	}

	override getPendingMessage?(context: CommandContext): string | undefined {
		const [identifier] = context.args;
		if (isEmpty(identifier)) return undefined;

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server || serverManager.isServerRunning(server.id)) return undefined;

		return `正在启动服务器 "${server.name}"...`;
	}
}

class ServerStopCommand extends BaseSubCommand {
	readonly name = "stop";
	readonly description = "停止指定的服务器";
	readonly usage = "/server stop <serverid/servername>";
	readonly examples = ["/server stop thisisanid", "/server stop 服务器111"];
	readonly requiredPermission = "server.stop";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier] = context.args;

		if (isEmpty(identifier)) {
			return this.error(
				"请指定服务器ID或名称。用法: /server stop <serverid/servername>",
			);
		}

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server) {
			return this.error(`服务器不存在: ${identifier}`);
		}

		if (!serverManager.isServerRunning(server.id)) {
			return this.error(`服务器未运行: ${server.name}`);
		}

		try {
			const serverInfo = await serverManager.stopServer(identifier!);
			return this.success(`服务器 "${serverInfo.name}" 已停止`, {
				serverId: serverInfo.id,
				action: "stop",
			});
		} catch (error) {
			return this.error(
				`停止失败: ${error instanceof Error ? error.message : error}`,
			);
		}
	}

	override getPendingMessage?(context: CommandContext): string | undefined {
		const [identifier] = context.args;
		if (isEmpty(identifier)) return undefined;

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server || !serverManager.isServerRunning(server.id)) return undefined;

		return `正在停止服务器 "${server.name}"...`;
	}
}

class ServerRestartCommand extends BaseSubCommand {
	readonly name = "restart";
	readonly description = "重启指定的服务器";
	readonly usage = "/server restart <serverid/servername>";
	readonly examples = ["/server restart thisisanid"];
	readonly requiredPermission = "server.restart";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier] = context.args;

		if (isEmpty(identifier)) {
			return this.error(
				"请指定服务器ID或名称。用法: /server restart <serverid/servername>",
			);
		}

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server) {
			return this.error(`服务器不存在: ${identifier}`);
		}

		try {
			const serverInfo = await serverManager.restartServer(identifier!);
			return this.success(`服务器 "${serverInfo.name}" 重启成功`, {
				serverId: serverInfo.id,
				action: "restart",
			});
		} catch (error) {
			return this.error(
				`重启失败: ${error instanceof Error ? error.message : error}`,
			);
		}
	}

	override getPendingMessage?(context: CommandContext): string | undefined {
		const [identifier] = context.args;
		if (isEmpty(identifier)) return undefined;

		const server = configManager.getServerByIdOrName(identifier!);
		if (!server) return undefined;

		return `正在重启服务器 "${server.name}"...`;
	}
}

class ServerStatusCommand extends BaseSubCommand {
	readonly name = "status";
	readonly description = "查看服务器状态";
	readonly usage = "/server status [serverid/servername]";
	readonly examples = ["/server status", "/server status thisisanid"];
	readonly requiredPermission = "server.status";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier] = context.args;

		if (!isEmpty(identifier)) {
			const server = configManager.getServerByIdOrName(identifier!);
			if (!server) {
				return this.error(`未找到服务器: ${identifier}`);
			}

			const info = serverManager.getServerInfo(server.id);
			const status = info.status;
			const statusText =
				status === ServerStatus.RUNNING
					? `运行中 (${formatUptime(info.uptime!)})`
					: status === ServerStatus.STARTING
						? "启动中..."
						: status === ServerStatus.STOPPING
							? "停止中..."
							: "已停止";

			return this.success(`服务器: ${info.name}\n` + `状态: ${statusText}`);
		}

		return this.success(formatServerList());
	}
}

class ServerIpCommand extends BaseSubCommand {
	readonly name = "ip";
	readonly description = "查询服务器IP地址";
	readonly usage = "/server ip [serverid/servername]";
	readonly examples = ["/server ip", "/server ip thisisanid"];
	readonly requiredPermission = "server.ip";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier] = context.args;
		const servers = configManager.getServers();
		const serverEntries = Object.entries(servers);
		const general = configManager.getGeneral();

		if (isEmpty(serverEntries)) {
			return this.error("没有配置任何服务器");
		}

		if (!isEmpty(identifier)) {
			const server = configManager.getServerByIdOrName(identifier!);
			if (!server) {
				return this.error(`未找到服务器: ${identifier}`);
			}

			const ipAddress = `${general.serverIp}:${server.port}`;
			return this.success(
				`${server.name} - ${ipAddress}\n` + `目录: ${server.dir}`,
			);
		}

		const ipList = serverEntries.map(([id, server]) => {
			const ipAddress = `${general.serverIp}:${server.port}`;
			return `${server.name} (${id}) - ${ipAddress}`;
		});

		return this.success(`服务器IP列表:\n${ipList.join("\n")}`);
	}
}

class ServerSendCommand extends BaseSubCommand {
	readonly name = "send";
	readonly description = "向服务器控制台发送命令";
	readonly usage = "/server send <serverid/servername> <command>";
	readonly examples = [
		"/server send thisisanid list",
		"/server send thisisanid say Hello",
	];
	readonly requiredPermission = "server.send";

	async execute(context: CommandContext): Promise<CommandResult> {
		const [identifier, ...cmdParts] = context.args;

		if (isEmpty(identifier) || isEmpty(cmdParts)) {
			return this.error(
				"请指定服务器和命令。用法: /server send <serverid/servername> <command>",
			);
		}

		const command = cmdParts.join(" ");

		try {
			serverManager.sendCommand(identifier!, command);
			return this.success(`已发送命令: ${command}`);
		} catch (error) {
			return this.error(
				`发送失败: ${error instanceof Error ? error.message : error}`,
			);
		}
	}
}

export class ServerCommand extends BaseGroupCommand {
	readonly name = "server";
	readonly description = "Minecraft 服务器管理命令组";
	readonly usage = "/server <start|stop|restart|status|ip|send> [args...]";
	readonly examples = [
		"/server start thisisanid",
		"/server stop thisisanid",
		"/server status",
		"/server ip",
		"/server send thisisanid list",
	];
	readonly requiredPermission = "server";

	constructor() {
		super();
		this.registerSubCommand(new ServerStartCommand());
		this.registerSubCommand(new ServerStopCommand());
		this.registerSubCommand(new ServerRestartCommand());
		this.registerSubCommand(new ServerStatusCommand());
		this.registerSubCommand(new ServerIpCommand());
		this.registerSubCommand(new ServerSendCommand());
	}
}
