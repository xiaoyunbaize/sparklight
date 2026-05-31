export enum Role {
	USER = "user",
	MANAGER = "manager",
}

export interface User {
	id: string;
	name: string;
	role: Role;
}

export interface Permission {
	role: Role;
	action: string;
}

export const PERMISSIONS: Permission[] = [
	{ role: Role.USER, action: "help" },
	{ role: Role.USER, action: "server.ip" },
	{ role: Role.USER, action: "server.status" },
	{ role: Role.MANAGER, action: "server.start" },
	{ role: Role.MANAGER, action: "server.stop" },
	{ role: Role.MANAGER, action: "server.restart" },
	{ role: Role.MANAGER, action: "server.send" },
];
