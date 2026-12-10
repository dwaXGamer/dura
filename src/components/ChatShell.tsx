import { conversations } from "@/lib/messages";
import { initials, timeAgo } from "@/lib/text";

export async function ChatShell({ userId, active, children }: { userId: string; active?: string; children: React.ReactNode }) {
  const list = await conversations(userId);
  return (
    <div className={`card chat${active ? " has-thread" : ""}`}>
      <div className="chat-list">
        {list.length === 0 && <p className="pad small muted">No conversations yet. Use "Message" on a product or order to start one.</p>}
        {list.map((c) => {
          const name = c.user!.businessName || c.user!.name;
          return (
            <a key={c.other} href={`/messages/${c.other}`} className={c.other === active ? "on" : undefined}>
              {c.user!.avatarUrl ? <img className="avatar" src={c.user!.avatarUrl} alt="" width={32} height={32} /> : <span className="avatar">{initials(name)}</span>}
              <span className="who"><strong>{name}</strong><span>{c.fromId === userId ? "You: " : ""}{c.body}</span></span>
              <span className="tiny muted">{timeAgo(c.createdAt)}{c.unread > 0 && <><br /><span className="badge gold">{c.unread}</span></>}</span>
            </a>
          );
        })}
      </div>
      <div className="chat-main">{children}</div>
    </div>
  );
}
