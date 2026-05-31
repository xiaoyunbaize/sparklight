export interface ServerInfo {
	name: string;
	dir: string;
	start: string;
	port: string;
}

export interface GeneralConfig {
	serverIp: string;
	serverDir: string;
	onebotWs: string;
	onebotCritical: string;
	notificationGroupId?: string;
}

export interface ServersConfig {
	[key: string]: ServerInfo;
}

export interface PermissionConfig {
	managers: string[];
}

export interface AppConfig {
	general: GeneralConfig;
	servers: ServersConfig;
	permissions: PermissionConfig;
}

export const DEFAULT_CONFIG: AppConfig = {
	general: {
		serverIp: "example.com",
		serverDir: "./server",
		onebotWs: "ws://example.com:8080",
		onebotCritical: "",
	},
	servers: {},
	permissions: {
		managers: [],
	},
};
