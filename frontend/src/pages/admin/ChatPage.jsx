import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "react-router";
import { MessageCircle, Send, Users, Search } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSocketStore } from "@/stores/useSocketStore";
import api from "@/lib/axios";
import { cn } from "@/lib/utils";

function timeAgo(date) {
  const d  = new Date(date);
  const ms = Date.now() - d.getTime();
  const s  = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}ph`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}g`;
  return d.toLocaleDateString("vi-VN");
}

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
            : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 rounded-bl-sm"
        )}
      >
        {!isMine && (
          <p className="text-[10px] font-medium text-gray-500 dark:text-gray-400 mb-0.5">
            {msg.sender?.displayName}
          </p>
        )}
        {msg.content}
      </div>
    </div>
  );
}

export default function AdminChatPage() {
  const { user }  = useAuthStore();
  const { socket } = useSocketStore();
  const [searchParams] = useSearchParams();
  const initialConv = searchParams.get("conv");

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv]       = useState(initialConv || null);
  const [messages, setMessages]           = useState([]);
  const [input, setInput]                 = useState("");
  const [loading, setLoading]             = useState(false);
  const [search, setSearch]               = useState("");
  const [unreadMap, setUnreadMap]         = useState({}); // convId → count

  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // Load conversations
  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.get("/chat/conversations");
      setConversations(data);
      const map = {};
      data.forEach((c) => { map[c.conversationId] = c.unreadCount; });
      setUnreadMap(map);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => { loadConversations(); }, []);

  // Open conv from URL param
  useEffect(() => {
    if (initialConv) openConversation(initialConv);
  }, [initialConv]);

  // Load messages khi chọn conversation
  const openConversation = async (convId) => {
    setActiveConv(convId);
    setMessages([]);
    setLoading(true);
    try {
      const { data } = await api.get(`/chat/messages/${convId}?limit=50`);
      setMessages(data.messages);
      // Reset unread
      setUnreadMap((prev) => ({ ...prev, [convId]: 0 }));
      socket?.emit("chat:read", { conversationId: convId });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Socket events
  useEffect(() => {
    if (!socket) return;

    // Tin nhắn mới — chỉ nhận tin từ customer (tin admin tự gửi đã optimistic rồi)
    const handleMessage = (msg) => {
      // Cập nhật danh sách conversations
      loadConversations();

      if (msg.conversationId === activeConv) {
        // Chỉ add nếu là tin từ customer, tránh duplicate với optimistic
        if (msg.senderRole === "customer") {
          setMessages((prev) => [...prev, msg]);
          socket.emit("chat:read", { conversationId: msg.conversationId });
        }
      } else if (msg.senderRole === "customer") {
        setUnreadMap((prev) => ({
          ...prev,
          [msg.conversationId]: (prev[msg.conversationId] || 0) + 1,
        }));
      }
    };

    // Server confirm tin nhắn admin vừa gửi → thay thế optimistic
    const handleSent = (msg) => {
      if (msg.conversationId !== activeConv) return;
      setMessages((prev) =>
        prev.map((m) => (m._id?.startsWith("opt_") && m.content === msg.content ? msg : m))
      );
    };

    // Đơn hàng mới
    const handleNewOrder = () => {
      loadConversations();
    };

    socket.on("chat:message", handleMessage);
    socket.on("chat:message:sent", handleSent);
    socket.on("order:new", handleNewOrder);

    return () => {
      socket.off("chat:message", handleMessage);
      socket.off("chat:message:sent", handleSent);
      socket.off("order:new", handleNewOrder);
    };
  }, [socket, activeConv]);

  const sendMessage = () => {
    const content = input.trim();
    if (!content || !socket || !activeConv) return;

    // Optimistic
    const optimistic = {
      _id: `opt_${Date.now()}`,
      conversationId: activeConv,
      sender: { _id: user._id, displayName: user.displayName, avatarUrl: user.avatarUrl },
      senderRole: user.role,
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    socket.emit("chat:send", { conversationId: activeConv, content });
    inputRef.current?.focus();
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const filteredConvs = conversations.filter((c) =>
    !search ||
    c.user?.displayName?.toLowerCase().includes(search.toLowerCase()) ||
    c.user?.email?.toLowerCase().includes(search.toLowerCase())
  );

  const activeUser = conversations.find((c) => c.conversationId === activeConv)?.user;

  return (
    <div className="flex h-[calc(100vh-64px)] bg-white dark:bg-gray-900 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700">
      {/* ── Sidebar conversations ────────────────────────────────────────── */}
      <div className="w-72 flex-shrink-0 border-r border-gray-200 dark:border-gray-700 flex flex-col">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-800 dark:text-gray-100 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4" /> Hội thoại
          </h2>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm khách hàng..."
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto">
          {filteredConvs.length === 0 && (
            <li className="py-10 text-center text-gray-400 text-sm">Không có hội thoại</li>
          )}
          {filteredConvs.map((conv) => {
            const unread = unreadMap[conv.conversationId] || 0;
            const isActive = conv.conversationId === activeConv;
            return (
              <li
                key={conv.conversationId}
                onClick={() => openConversation(conv.conversationId)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors",
                  isActive && "bg-blue-50 dark:bg-blue-950/40 border-r-2 border-blue-600"
                )}
              >
                <Avatar user={conv.user} size="w-9 h-9" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className={cn("text-sm truncate", unread > 0 ? "font-semibold" : "font-medium")}>
                      {conv.user?.displayName || "Khách hàng"}
                    </p>
                    <span className="text-[10px] text-gray-400 flex-shrink-0 ml-1">
                      {timeAgo(conv.lastMessage?.createdAt)}
                    </span>
                  </div>
                  <p className={cn("text-xs truncate mt-0.5", unread > 0 ? "text-gray-700 dark:text-gray-300" : "text-gray-400")}>
                    {conv.lastMessage?.content || "—"}
                  </p>
                </div>
                {unread > 0 && (
                  <span className="min-w-[20px] h-5 flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* ── Chat area ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col">
        {activeConv ? (
          <>
            {/* Chat header */}
            <div className="flex items-center gap-3 px-5 py-3 border-b border-gray-200 dark:border-gray-700">
              <Avatar user={activeUser} size="w-8 h-8" />
              <div>
                <p className="font-semibold text-sm">{activeUser?.displayName || "Khách hàng"}</p>
                <p className="text-xs text-gray-400">{activeUser?.email}</p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {loading && (
                <p className="text-center text-gray-400 text-sm mt-10">Đang tải tin nhắn...</p>
              )}
              {messages.map((msg) => (
                <MessageBubble key={msg._id} msg={msg} currentUserId={user?._id} />
              ))}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Nhập tin nhắn hỗ trợ... (Enter để gửi)"
                rows={2}
                className="flex-1 resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim()}
                className="px-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-40 transition-colors flex items-center gap-1.5 text-sm font-medium"
              >
                <Send className="w-4 h-4" /> Gửi
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <MessageCircle className="w-16 h-16 mb-4 opacity-20" />
            <p className="font-medium">Chọn một hội thoại để bắt đầu</p>
            <p className="text-sm mt-1">Danh sách khách hàng hiển thị bên trái</p>
          </div>
        )}
      </div>
    </div>
  );
}