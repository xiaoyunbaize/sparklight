import { HelpCommand, ServerCommand } from "@/commands/impl";
import { commandRegistry } from "./dispatcher";

export function initializeCommands(): void {
	commandRegistry.register(new HelpCommand());
	commandRegistry.register(new ServerCommand());

	console.log("Commands initialized:");
	for (const [name] of commandRegistry.getAllCommands()) {
		console.log(`  - /${name}`);
	}
}
