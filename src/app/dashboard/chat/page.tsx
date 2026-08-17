import type { Metadata } from "next";

import { ChatPlayground } from "@/components/playbook/chat-playground";

export const metadata: Metadata = {
  title: "Chat playground",
};

export default function ChatPage() {
  return <ChatPlayground />;
}
