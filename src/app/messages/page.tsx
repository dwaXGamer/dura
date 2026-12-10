import { requireUser } from "@/lib/auth";
import { ChatShell } from "@/components/ChatShell";
import { Empty } from "@/components/ProductCard";

export const metadata = { title: "Messages" };

export default async function Messages() {
  const user = await requireUser("/messages");
  return (
    <div className="wrap section">
      <div className="page-head"><div><h1>Messages</h1></div></div>
      <ChatShell userId={user.id}><Empty icon="chat" title="Pick a conversation" /></ChatShell>
    </div>
  );
}
