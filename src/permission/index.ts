import { some } from "lodash-es";
import { configManager } from "@/config";
import { PERMISSIONS, Role, type User } from "./types";

class PermissionManager {
	private userCache: Map<string, User> = new Map();

	getUser(userId: string): User {
		const cached = this.userCache.get(userId);
		if (cached) return cached;

		const role = configManager.isManager(userId) ? Role.MANAGER : Role.USER;
		const user: User = { id: userId, name: userId, role };

		this.userCache.set(userId, user);
		return user;
	}

	hasPermission(user: User, action: string): boolean {
		const hasRole = some(PERMISSIONS, {
			action,
			role: user.role,
		});

		if (hasRole) return true;

		return user.role === Role.MANAGER;
	}

	checkPermission(userId: string, action: string): boolean {
		const user = this.getUser(userId);
		return this.hasPermission(user, action);
	}

	clearCache(): void {
		this.userCache.clear();
	}

	refreshUser(userId: string): void {
		this.userCache.delete(userId);
	}
}

export const permissionManager = new PermissionManager();
