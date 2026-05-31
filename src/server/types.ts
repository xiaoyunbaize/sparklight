export enum ServerStatus {
	STOPPED = "stopped",
	STARTING = "starting",
	RUNNING = "running",
	STOPPING = "stopping",
}

export interface ServerProcess {
	id: string;
	name: string;
	process: ReturnType<typeof Bun.spawn>;
	status: ServerStatus;
	startTime?: Date;
	port?: string;
}

export interface ServerStartConfig {
	id: string;
	name: string;
	dir: string;
	start: string;
	port?: string;
}

export interface ServerInfo {
	id: string;
	name: string;
	status: ServerStatus;
	port?: string;
	startTime?: Date;
	uptime?: number;
}
