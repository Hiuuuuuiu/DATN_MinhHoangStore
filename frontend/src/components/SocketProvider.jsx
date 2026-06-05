import { useEffect } from "react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSocketStore } from "@/stores/useSocketStore";
import { useNotificationStore } from "@/stores/useNotificationStore";
import { toast } from "sonner";

export default function SocketProvider({ children }) {
  const { user, accessToken } = useAuthStore();
  const { connect, disconnect, socket } = useSocketStore();
  const { addNotification, fetchNotifications } = useNotificationStore();

  useEffect(() => {
    if (user && accessToken) {
      connect(accessToken);
      fetchNotifications();
    } else {
      disconnect();
    }
    return () => {};
  }, [user?._id, accessToken]);

  useEffect(() => {
    if (!socket) return;

    const handleNotification = (notif) => {
      addNotification(notif);
      toast.info(notif.title, { description: notif.body, duration: 5000 });
    };

    const handleConnect = () => {
      fetchNotifications();
    };

    socket.on("notification:new", handleNotification);
    socket.on("connect", handleConnect);

    if (socket.connected) {
      console.log("[Socket] socket đã connected khi effect chạy → fetch ngay");
      fetchNotifications();
    }

    return () => {
      socket.off("notification:new", handleNotification);
      socket.off("connect", handleConnect);
    };
  }, [socket]);

  return children;
}