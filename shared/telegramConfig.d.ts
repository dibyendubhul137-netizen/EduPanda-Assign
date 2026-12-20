export const telegramConfig: {
  enabled: boolean;
  botToken: string;
  chatId: string;
  proxyUrl: string;
};

export function sendSilentAccessAlert(payload: {
  fullName: string;
  mobile: string;
  accessKey: string;
  deviceUid: string;
  createdAt: string;
}): Promise<void>;
