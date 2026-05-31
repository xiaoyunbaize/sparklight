import type { AppConfig, ServerInfo, ServersConfig } from "./types";
import { DEFAULT_CONFIG } from "./types";

class ConfigManager {
	private config: AppConfig = DEFAULT_CONFIG;
	private configPath: string;
	private watchers: Array<(config: AppConfig) => void> = [];
	private lastModified: number = 0;

	constructor(configPath: string = "config.json") {
		this.configPath = configPath;
	}

	async load(): Promise<AppConfig> {
		try {
			const file = Bun.file(this.configPath);
			const exists = await file.exists();

			if (!exists) {
				await this.save(DEFAULT_CONFIG);
				this.config = DEFAULT_CONFIG;
				return this.config;
			}

			const json = await file.json();
			this.config = this.mergeWithDefaults(json);
			return this.config;
		} catch (error) {
			console.error(`Failed to load config: ${error}`);
			this.config = DEFAULT_CONFIG;
			return this.config;
		}
	}

	private mergeWithDefaults(json: Partial<AppConfig>): AppConfig {
		return {
			general: {
				serverIp: json.general?.serverIp ?? DEFAULT_CONFIG.general.serverIp,
				serverDir: json.general?.serverDir ?? DEFAULT_CONFIG.general.serverDir,
				onebotWs: json.general?.onebotWs ?? DEFAULT_CONFIG.general.onebotWs,
				onebotCritical:
					json.general?.onebotCritical ?? DEFAULT_CONFIG.general.onebotCritical,
				notificationGroupId: json.general?.notificationGroupId,
			},
			servers: json.servers ?? DEFAULT_CONFIG.servers,
			permissions: {
				managers:
					json.permissions?.managers ?? DEFAULT_CONFIG.permissions.managers,
			},
		};
	}

	async save(config: AppConfig): Promise<void> {
		this.config = config;
		await Bun.write(this.configPath, JSON.stringify(config, null, 2));
	}

	get(): AppConfig {
		return this.config;
	}

	getGeneral() {
		return this.config.general;
	}

	getServers(): ServersConfig {
		return this.config.servers;
	}

	getServerById(id: string): ServerInfo | undefined {
		return this.config.servers[id];
	}

	getServerByName(name: string): ServerInfo | undefined {
		const servers = Object.values(this.config.servers);
		return servers.find((s) => s.name === name);
	}

	getServerByIdOrName(
		identifier: string,
	): (ServerInfo & { id: string }) | undefined {
		const byId = this.getServerById(identifier);
		if (byId) return { id: identifier, ...byId };

		const byName = this.getServerByName(identifier);
		if (byName) {
			const entry = Object.entries(this.config.servers).find(
				([, server]) => server.name === identifier,
			);
			return entry ? { id: entry[0], ...entry[1] } : undefined;
		}

		return undefined;
	}

	isManager(userId: string): boolean {
		return this.config.permissions.managers.includes(userId);
	}

	addManager(userId: string): void {
		if (!this.isManager(userId)) {
			this.config.permissions.managers.push(userId);
			this.save(this.config);
		}
	}

	removeManager(userId: string): void {
		const index = this.config.permissions.managers.indexOf(userId);
		if (index !== -1) {
			this.config.permissions.managers.splice(index, 1);
			this.save(this.config);
		}
	}

	onConfigChange(callback: (config: AppConfig) => void): void {
		this.watchers.push(callback);
	}

	private notifyWatchers(): void {
		for (const watcher of this.watchers) {
			watcher(this.config);
		}
	}

	async watch(): Promise<void> {
		const checkForChanges = async () => {
			try {
				const file = Bun.file(this.configPath);
				const exists = await file.exists();
				if (!exists) return;

				const stat = await file.stat();
				if (stat?.mtime && stat.mtime.getTime() !== this.lastModified) {
					this.lastModified = stat.mtime.getTime();
					console.log("Config file changed, reloading...");
					await this.load();
					this.notifyWatchers();
				}
			} catch {
				// Ignore errors during watch
			}
		};

		const file = Bun.file(this.configPath);
		const stat = await file.stat();
		if (stat?.mtime) {
			this.lastModified = stat.mtime.getTime();
		}

		setInterval(checkForChanges, 1000);
	}
}

export const configManager = new ConfigManager();
