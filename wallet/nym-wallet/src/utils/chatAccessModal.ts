/** Opens the window with the ways to get into the chat from anywhere, see `ChatAccessModal`. */
export const CHAT_ACCESS_EVENT = 'rhenym-chat-access';

export type ChatAccessRequest = { fromChat: boolean };

let pending: ChatAccessRequest | undefined;

export const showChatAccess = (fromChat = false) => {
  pending = { fromChat };
  window.dispatchEvent(new Event(CHAT_ACCESS_EVENT));
};

/** The request can come before the window has been mounted, so it waits here. */
export const takeChatAccessRequest = () => {
  const request = pending;
  pending = undefined;
  return request;
};
