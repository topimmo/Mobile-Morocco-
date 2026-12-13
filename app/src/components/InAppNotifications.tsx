import React, { useState, useEffect } from "react";
import { Bell, X, Check, Clock, TriangleAlert as AlertTriangle, BarChart3 } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Notification,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  subscribeToNotifications,
} from "@/services/notificationService";
import { Language } from '@/contexts/LanguageContext';
import { useToast } from "@/components/ui/use-toast";

interface InAppNotificationsProps {
  userId: string;
  language?: Language;
}

const InAppNotifications: React.FC<InAppNotificationsProps> = ({
  userId,
  language = "ar",
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { toast } = useToast();

  const isRTL = language === "ar";

  // Load the inbox, then subscribe to new notifications in real time.
  useEffect(() => {
    let mounted = true;
    let unsubscribe = () => {};

    const loadNotifications = async () => {
      const userNotifications = await getUserNotifications(userId);
      if (!mounted) return;
      setNotifications(userNotifications);
      setUnreadCount(userNotifications.filter((item) => !item.isRead).length);
      unsubscribe = subscribeToNotifications(userId, (incoming) => {
        if (!mounted) return;
        setNotifications((current) => {
          if (current.some((item) => item.id === incoming.id)) return current;
          return [incoming, ...current].slice(0, 50);
        });
        if (!incoming.isRead) {
          setUnreadCount((count) => count + 1);
          toast({ title: incoming.title, description: incoming.message });
        }
      });
    };

    void loadNotifications();
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [userId]);

  // Handle marking a notification as read
  const handleMarkAsRead = async (id: string) => {
    await markNotificationAsRead(id);

    // Update local state
    setNotifications((prevNotifications) =>
      prevNotifications.map((notif) =>
        notif.id === id ? { ...notif, isRead: true } : notif,
      ),
    );

    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  // Handle marking all notifications as read
  const handleMarkAllAsRead = async () => {
    await markAllNotificationsAsRead(userId);

    // Update local state
    setNotifications((prevNotifications) =>
      prevNotifications.map((notif) => ({ ...notif, isRead: true })),
    );

    setUnreadCount(0);
  };

  // Get icon based on notification type
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "subscription_expiry":
      case "subscription_payment":
      case "subscription_payment_required":
      case "subscription_payment_submitted":
      case "subscription_activated":
      case "subscription_payment_rejected":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case "ad_expiry":
      case "ad_performance":
      case "campaign_update":
      case "ad_payment_review":
        return <BarChart3 className="h-4 w-4 text-blue-500" />;
      case "admin_message":
      case "subscription_rejected":
      case "account_update":
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <Bell className="h-4 w-4 text-gray-500" />;
    }
  };

  // Format date for display
  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString(isRTL ? "ar-MA" : "fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center"
              variant="destructive"
            >
              {unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-0"
        align={isRTL ? "end" : "start"}
        dir={isRTL ? "rtl" : "ltr"}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-medium">
            {isRTL ? "الإشعارات" : "Notifications"}
          </h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="text-xs"
            >
              {isRTL ? "تعيين الكل كمقروء" : "Tout marquer comme lu"}
            </Button>
          )}
        </div>

        <ScrollArea className="h-[300px]">
          {notifications.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              {isRTL ? "لا توجد إشعارات جديدة" : "Aucune nouvelle notification"}
            </div>
          ) : (
            <div>
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 ${notification.isRead ? "" : "bg-muted/30"}`}
                >
                  <div className="flex gap-3">
                    <div className="mt-1">
                      {getNotificationIcon(notification.type)}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h4 className="font-medium text-sm">
                          {notification.title}
                        </h4>
                        {!notification.isRead && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleMarkAsRead(notification.id)}
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDate(notification.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Separator className="mt-3" />
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};

export default InAppNotifications;
