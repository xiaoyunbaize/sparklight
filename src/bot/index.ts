import { NapLink } from "@naplink/naplink";
import { isEmpty, isNil } from "lodash-es";
import { commandDispatcher } from "@/commands/handler";
import { configManager } from "@/config";
import { serverManager } from "@/server";

export interface BotConfig {
  connection: {
    url: string;
    token?: string;
  };
  logging?: {
    level?: "debug" | "info" | "warn" | "error";
  };
}

export class SparkBot {
  private client: NapLink;
  private config: BotConfig;

  constructor(config: BotConfig) {
    this.config = config;
    this.client = new NapLink({
      connection: config.connection,
      logging: config.logging ?? { level: "info" },
    });

    this.setupEventHandlers();
    this.setupCrashNotification();
  }

  private setupEventHandlers(): void {
    this.client.on("connect", () => {
      console.log("Bot 已连接到 NapCat");
    });

    this.client.on("disconnect", () => {
      console.log("Bot 连接已断开");
    });

    this.client.on("message.group", async (data) => {
      const message = data.raw_message?.trim() ?? "";

      if (isEmpty(message) || !message.startsWith("/")) {
        return;
      }

      const userId = String(data.user_id ?? data.sender?.user_id ?? "");
      if (isNil(userId) || isEmpty(userId)) {
        return;
      }

      const preResult = commandDispatcher.preDispatch(message, userId);

      if (preResult.pendingMessage) {
        await this.client.sendGroupMessage(
          data.group_id,
          preResult.pendingMessage,
        );
      }

      if (!preResult.ready) {
        const result = await commandDispatcher.dispatch(message, userId);
        if (result) {
          await this.client.sendGroupMessage(data.group_id, result.message);
        }
        return;
      }

      const result = await commandDispatcher.dispatch(message, userId);

      if (result) {
        await this.client.sendGroupMessage(data.group_id, result.message);
      }
    });
  }

  private setupCrashNotification(): void {
    serverManager.setOnCrashCallback(async (serverId, serverName, exitCode) => {
      const config = configManager.get();
      const firstManager = config.permissions.managers[0];
      const notificationGroupId = config.general.notificationGroupId;

      let message = `⚠️ 服务器异常崩溃！\n`;
      message += `服务器: ${serverName} (${serverId})\n`;
      message += `退出码: ${exitCode}\n`;
      message += `时间: ${new Date().toLocaleString()}`;

      if (firstManager) {
        message = `[CQ:at,qq=${firstManager}]\n${message}`;
      }

      if (notificationGroupId) {
        try {
          await this.client.sendGroupMessage(notificationGroupId, message);
          console.log(`已向群 ${notificationGroupId} 发送服务器崩溃通知`);
        } catch (error) {
          console.error("发送崩溃通知失败:", error);
        }
      } else {
        console.warn("未配置 notificationGroupId，无法发送群通知");
        console.log("崩溃信息:", message);
      }
    });
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      console.log("Sparklight 已启动");

      const loginInfo = await this.client.getLoginInfo();
      console.log(`登录账号: ${loginInfo.user_id} (${loginInfo.nickname})`);
    } catch (error) {
      console.error("连接失败:", error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await this.client.disconnect();
  }

  async sendMessage(groupId: string, message: string): Promise<void> {
    await this.client.sendGroupMessage(groupId, message);
  }

  async getGroupList() {
    return this.client.getGroupList();
  }

  async getLoginInfo() {
    return this.client.getLoginInfo();
  }

  async getVersionInfo() {
    return this.client.getVersionInfo();
  }
}

export function createBotFromConfig(): SparkBot {
  const general = configManager.getGeneral();

  const botConfig: BotConfig = {
    connection: {
      url: general.onebotWs,
      token: general.onebotCritical || undefined,
    },
    logging: {
      level: "info",
    },
  };

  return new SparkBot(botConfig);
}
