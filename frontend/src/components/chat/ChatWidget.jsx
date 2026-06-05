import { useEffect, useRef, useState, useCallback } from "react";
import { MessageCircle, X, Send, ChevronDown } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSocketStore } from "@/stores/useSocketStore";
import { useChatStore } from "@/stores/useChatStore";
import api from "@/lib/axios";
import { cn } from "@/lib/utils";

function Avatar({ user, size = "w-7 h-7" }) {
  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        className={`${size} rounded-full object-cover flex-shrink-0 mt-auto`}
        alt=""
      />
    );
  }
  const letter = (user?.displayName || "?")[0].toUpperCase();
  return (
    <div className={`${size} rounded-full flex-shrink-0 mt-auto flex items-center justify-center bg-blue-100 text-blue-600 text-xs font-bold`}>
      {letter}
    </div>
  );
}

function MessageBubble({ msg, currentUserId }) {
  const isMine = msg.sender?._id === currentUserId || msg.sender === currentUserId;
  return (
    <div className={cn("flex gap-2 mb-3", isMine ? "flex-row-reverse" : "flex-row")}>
      {!isMine && <Avatar user={msg.sender} />}
      <div
        className={cn(
          "max-w-[75%] px-3 py-2 rounded-2xl text-sm leading-relaxed break-words",
          isMine
            ? "bg-blue-600 text-white rounded-br-sm"
            : "bg-gray-100 text-gray-800 rounded-bl-sm"
        )}
      >
        {msg.content}
      </div>
    </div>
  );
}

export default function ChatWidget() {
  const { user } = useAuthStore();
  const { socket } = useSocketStore();
  const { open, openChat, closeChat, toggleChat } = useChatStore();

  const [messages, setMessages] = useState([]);
  const [input, setInput]     = useState("");
  const [loading, setLoading] = useState(false);
  const [unread, setUnread]   = useState(0);
  const [page, setPage]       = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const bottomRef   = useRef(null);
  const inputRef    = useRef(null);
  const conversationId = user ? `user_${user._id}` : null;

  // Load tin nhắn lần đầu
  const loadMessages = useCallback(async (p = 1) => {
    if (!conversationId) return;
    try {
      setLoading(true);
      const { data } = await api.get(`/chat/messages/${conversationId}?page=${p}&limit=30`);
      if (p === 1) {
        setMessages(data.messages);
      } else {
        setMessages((prev) => [...data.messages, ...prev]);
      }
      setHasMore(p < data.totalPages);
      setPage(p);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    if (open && conversationId) {
      loadMessages(1);
      setUnread(0);
      // Báo server đã đọc
      socket?.emit("chat:read", { conversationId });
    }
  }, [open, conversationId]);

  // Scroll xuống cuối
  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  // Nhận tin nhắn realtime (từ phía admin gửi lại)
  useEffect(() => {
    if (!socket || !conversationId) return;

    const handler = (msg) => {
      if (msg.conversationId !== conversationId) return;
      // Chỉ add tin từ admin/nhanvien — tin của chính customer đã optimistic rồi
      if (msg.senderRole === "customer") return;
      setMessages((prev) => [...prev, msg]);
      if (!open) {
        setUnread((u) => u + 1);
      } else {
        socket.emit("chat:read", { conversationId });
      }
    };

    // Server confirm tin nhắn mình vừa gửi → thay thế optimistic
    const handleSent = (msg) => {
      if (msg.conversationId !== conversationId) return;
      setMessages((prev) =>
        prev.map((m) => (m._id?.startsWith("opt_") && m.content === msg.content ? msg : m))
      );
    };

    socket.on("chat:message", handler);
    socket.on("chat:message:sent", handleSent);
    return () => {
      socket.off("chat:message", handler);
      socket.off("chat:message:sent", handleSent);
    };
  }, [socket, conversationId, open]);

  const sendMessage = () => {
    const content = input.trim();
    if (!content || !socket) return;

    // Optimistic
    const optimistic = {
      _id: `opt_${Date.now()}`,
      conversationId,
      sender: { _id: user._id, displayName: user.displayName, avatarUrl: user.avatarUrl },
      senderRole: user.role,
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");

    socket.emit("chat:send", { conversationId, content });
    inputRef.current?.focus();
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!user || user.role !== "customer") return null;

  return (
    <>
      {/* Chat Window */}
      {open && (
        <div className="fixed bottom-20 right-5 w-80 sm:w-96 h-[500px] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 flex flex-col z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-blue-600 text-white">
            <div>
              <p className="font-semibold text-sm">Hỗ trợ khách hàng</p>
              <p className="text-xs opacity-75">Chúng tôi luôn sẵn sàng giúp bạn</p>
            </div>
            <button onClick={closeChat} className="p-1 hover:opacity-70 transition">
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>

          {/* Load more */}
          {hasMore && (
            <div className="text-center py-2">
              <button
                onClick={() => loadMessages(page + 1)}
                className="text-xs text-blue-500 hover:underline"
                disabled={loading}
              >
                Xem tin cũ hơn
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {loading && messages.length === 0 && (
              <p className="text-center text-gray-400 text-sm mt-8">Đang tải...</p>
            )}
            {!loading && messages.length === 0 && (
              <div className="text-center text-gray-400 text-sm mt-8">
                <MessageCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>Gửi tin nhắn để bắt đầu cuộc trò chuyện</p>
              </div>
            )}
            {messages.map((msg) => (
              <MessageBubble key={msg._id} msg={msg} currentUserId={user._id} />
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="px-3 py-2 border-t border-gray-100 dark:border-gray-800 flex gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Nhập tin nhắn..."
              rows={1}
              className="flex-1 resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim()}
              className="p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => toggleChat()}
        className="fixed bottom-5 right-5 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-all flex items-center justify-center z-50 cursor-pointer"
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    </>
  );
}