import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Package, MessageCircle, XCircle } from "lucide-react";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { useChatStore } from "@/stores/useChatStore";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router";

const TYPE_ICON = {
  new_order:     <Package       className="w-4 h-4 text-blue-500" />,
  order_status:  <Package       className="w-4 h-4 text-green-500" />,
  new_message:   <MessageCircle className="w-4 h-4 text-purple-500" />,
  admin_message: <MessageCircle className="w-4 h-4 text-purple-500" />,
  cancel_request:<XCircle       className="w-4 h-4 text-red-500" />,
};

function timeAgo(date) {
  const d  = new Date(date);
  const ms = Date.now() - d.getTime();
  const s  = Math.floor(ms / 1000);
  if (s < 60)  return `${s}s trước`;
  const m = Math.floor(s / 60);
  if (m < 60)  return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h} giờ trước`;
  return d.toLocaleDateString("vi-VN");
}

export default function NotificationBell({ isAdmin = false, scrolled = true }) {
  const [open, setOpen]   = useState(false);
  const [pos, setPos]     = useState({ top: 0, left: 0 });
  const btnRef            = useRef(null);
  const dropRef           = useRef(null);
  const navigate          = useNavigate();

  const { notifications, unreadCount, markAllRead, markRead } = useNotificationStore();
  const { openChat } = useChatStore();

  const calcPos = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dropW = 320;
    const dropH = Math.min(notifications.length * 72 + 56, 440);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < dropH + 16;
    // Căn giữa dropdown theo tâm của button, clamp để không tràn màn hình
    const btnCenterX = rect.left + rect.width / 2;
    const rawLeft = btnCenterX - dropW / 2;
    const safeLeft = Math.max(8, Math.min(rawLeft, window.innerWidth - dropW - 8));
    setPos({
      left: safeLeft,
      top: openUp ? rect.top - dropH - 10 : rect.bottom + 10,
    });
  };

  const handleToggle = () => {
    if (!open) calcPos();
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (
        btnRef.current && !btnRef.current.contains(e.target) &&
        dropRef.current && !dropRef.current.contains(e.target)
      ) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Khi scroll bên trong dropdown thì KHÔNG đóng, chỉ recalculate vị trí
    const handleScroll = (e) => {
      if (dropRef.current && dropRef.current.contains(e.target)) return;
      calcPos();
    };
    const handleResize = () => calcPos();
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  const handleNotifClick = async (notif) => {
    if (!notif.isRead) await markRead([notif._id]);
    setOpen(false);
    if (notif.data?.conversationId) {
      if (isAdmin) navigate(`/admin/chat?conv=${notif.data.conversationId}`);
      else openChat();
    } else if (notif.data?.orderId) {
      navigate(isAdmin ? `/admin/orders?order=${notif.data.orderId}` : "/orders");
    }
  };

  // Màu icon bell theo trạng thái scroll (chỉ áp dụng cho customer navbar, admin luôn scrolled=true)
  const bellColor = isAdmin
    ? "currentColor"
    : scrolled
      ? "#475569"
      : "rgba(255,255,255,0.80)";

  const dropdown = open && (
    <div
      ref={dropRef}
      style={{ position: "fixed", top: pos.top, left: pos.left, width: 320, zIndex: 99999 }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
        <span className="font-semibold text-sm">Thông báo</span>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
            <Check className="w-3 h-3" /> Đọc tất cả
          </button>
        )}
      </div>
      <ul className="max-h-96 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
        {notifications.length === 0 ? (
          <li className="py-8 text-center text-gray-400 text-sm">Chưa có thông báo nào</li>
        ) : (
          notifications.map((n) => (
            <li
              key={n._id}
              onClick={() => handleNotifClick(n)}
              className={cn(
                "flex gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors",
                !n.isRead && "bg-blue-50 dark:bg-blue-950/30"
              )}
            >
              <div className="mt-0.5 flex-shrink-0">
                {TYPE_ICON[n.type] || <Bell className="w-4 h-4 text-gray-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100 truncate">{n.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">{n.body}</p>
                <p className="text-[11px] text-gray-400 mt-1">{timeAgo(n.createdAt)}</p>
              </div>
              {!n.isRead && <div className="mt-2 w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />}
            </li>
          ))
        )}
      </ul>
    </div>
  );

  return (
    <>
      <button
        ref={btnRef}
        onClick={handleToggle}
        className="relative cursor-pointer p-2 rounded-full transition-colors"
        style={{ color: bellColor }}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      {createPortal(dropdown, document.body)}
    </>
  );
}