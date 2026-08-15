import type { ChatMessage } from "../types";
import ChatMessageView from "./ChatMessage";

type ChatThreadProps = {
  messages: ChatMessage[];
  isLoading: boolean;
  streamingStatus: string | null;
  activeSource: string | null;
  onHoverSource: (sourceName: string | null) => void;
  onOpenReview: (reviewId: string) => void;
};

export function ChatThread({
  messages,
  isLoading,
  streamingStatus,
  activeSource,
  onHoverSource,
  onOpenReview
}: ChatThreadProps) {
  const lastMessage = messages[messages.length - 1];

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <ChatMessageView
          key={message.id}
          message={message}
          isStreaming={
            isLoading &&
            message.role === "assistant" &&
            message.id === lastMessage?.id
          }
          streamingStatus={streamingStatus}
          activeSource={activeSource}
          onHoverSource={onHoverSource}
          onOpenReview={onOpenReview}
        />
      ))}
    </div>
  );
}

export default ChatThread;
