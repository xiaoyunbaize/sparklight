import { resolve } from "node:path";
import { isNil } from "lodash-es";
import { configManager } from "@/config";
import type { ServerInfo, ServerProcess } from "./types";
import { ServerStatus } from "./types";

export class ServerProcessManager {
	private processes: Map<string, ServerProcess> = new Map();
	private onCrashCallback?: (
		serverId: string,
		serverName: string,
		exitCode: number,
	) => Promise<void>;

	setOnCrashCallback(
		callback: (
			serverId: string,
			serverName: string,
			exitCode: number,
		) => Promise<void>,
	) {
		this.onCrashCallback = callback;
	}

	async startServer(identifier: string): Promise<ServerInfo> {
		const server = configManager.getServerByIdOrName(identifier);
		if (!server) {
			throw new Error(`服务器不存在: ${identifier}`);
		}

		if (this.isServerRunning(server.id)) {
			throw new Error(`服务器已在运行: ${server.name}`);
		}

		const general = configManager.getGeneral();
		const serverDir = resolve(general.serverDir, server.dir);
		const startScript = resolve(serverDir, server.start);

		console.log(`正在启动服务器: ${server.name}`);
		console.log(`工作目录: ${serverDir}`);
		console.log(`启动脚本: ${startScript}`);

		const child = Bun.spawn({
			cmd: [startScript],
			cwd: serverDir,
			stdout: "inherit",
			stderr: "inherit",
			stdin: "pipe",
		});

		const processInfo: ServerProcess = {
			id: server.id,
			name: server.name,
			process: child,
			status: ServerStatus.STARTING,
			startTime: new Date(),
			port: server.port,
		};

		this.processes.set(server.id, processInfo);

		child.exited.then(async (exitCode) => {
			console.log(`服务器 ${server.name} 已退出，退出码: ${exitCode}`);
			this.processes.delete(server.id);

			if (exitCode !== 0 && this.onCrashCallback) {
				try {
					await this.onCrashCallback(server.id, server.name, exitCode);
				} catch (error) {
					console.error("发送崩溃通知失败:", error);
				}
			}
		});

		processInfo.status = ServerStatus.RUNNING;

		return this.getServerInfo(server.id);
	}

	async stopServer(identifier: string): Promise<ServerInfo> {
		const server = configManager.getServerByIdOrName(identifier);
		if (!server) {
			throw new Error(`服务器不存在: ${identifier}`);
		}

		const processInfo = this.processes.get(server.id);
		if (!processInfo) {
			throw new Error(`服务器未运行: ${server.name}`);
		}

		console.log(`正在停止服务器: ${server.name}`);

		processInfo.status = ServerStatus.STOPPING;

		try {
			const stdin = processInfo.process.stdin;
			if (stdin && typeof stdin !== "number") {
				stdin.write("stop\n");
				stdin.flush();
			}
		} catch (error) {
			console.error(`发送 stop 命令失败: ${error}`);
		}

		const timeout = setTimeout(() => {
			if (this.processes.has(server.id)) {
				console.warn(`服务器 ${server.name} 未响应，正在强制终止...`);
				this.killServer(server.id);
			}
		}, 10000);

		await processInfo.process.exited;
		clearTimeout(timeout);

		const info = this.getServerInfo(server.id);
		this.processes.delete(server.id);
		return info;
	}

	async killServer(serverId: string): Promise<void> {
		const processInfo = this.processes.get(serverId);
		if (!processInfo) {
			throw new Error(`服务器未运行: ${serverId}`);
		}

		processInfo.process.kill();
		this.processes.delete(serverId);
		console.log(`服务器 ${processInfo.name} 已强制终止`);
	}

	restartServer(identifier: string): Promise<ServerInfo> {
		return this.stopServer(identifier).then(() => this.startServer(identifier));
	}

	sendCommand(identifier: string, command: string): void {
		const server = configManager.getServerByIdOrName(identifier);
		if (!server) {
			throw new Error(`服务器不存在: ${identifier}`);
		}

		const processInfo = this.processes.get(server.id);
		if (!processInfo) {
			throw new Error(`服务器未运行: ${server.name}`);
		}

		const stdin = processInfo.process.stdin;
		if (stdin && typeof stdin !== "number") {
			stdin.write(`${command}\n`);
			stdin.flush();
		}
	}

	getServerInfo(serverId: string): ServerInfo {
		const processInfo = this.processes.get(serverId);
		if (!processInfo) {
			return {
				id: serverId,
				name: configManager.getServerById(serverId)?.name ?? serverId,
				status: ServerStatus.STOPPED,
			};
		}

		const uptime = processInfo.startTime
			? Date.now() - processInfo.startTime.getTime()
			: undefined;

		return {
			id: processInfo.id,
			name: processInfo.name,
			status: processInfo.status,
			port: processInfo.port,
			startTime: processInfo.startTime,
			uptime,
		};
	}

	getAllServersStatus(): ServerInfo[] {
		const servers = configManager.getServers();
		const statuses: ServerInfo[] = [];

		for (const serverId of Object.keys(servers)) {
			statuses.push(this.getServerInfo(serverId));
		}

		return statuses;
	}

	isServerRunning(serverId: string): boolean {
		const processInfo = this.processes.get(serverId);
		return !isNil(processInfo) && processInfo.status === ServerStatus.RUNNING;
	}

	getRunningServers(): ServerProcess[] {
		return Array.from(this.processes.values()).filter(
			(p) => p.status === ServerStatus.RUNNING,
		);
	}
}

export const serverManager = new ServerProcessManager();
