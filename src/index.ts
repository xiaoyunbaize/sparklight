import { createBotFromConfig } from "@/bot";
import { initializeCommands } from "@/commands/handler";
import { configManager } from "@/config";

async function main() {
	await configManager.load();
	await configManager.watch();
	initializeCommands();

	try {
		const bot = createBotFromConfig();
		await bot.connect();

		process.on("SIGINT", async () => {
			await bot.disconnect();
			process.exit(0);
		});
	} catch (error) {
		console.error("启动失败:", error);
		process.exit(1);
	}
}

main().catch(console.error);
