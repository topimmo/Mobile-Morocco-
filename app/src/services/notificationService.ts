import { supabase } from "@/lib/supabase/client";

// Types for notification management
export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedId?: string; // ID of related entity (subscription, ad, etc.)
  isRead: boolean;
  channel: NotificationChannel;
  createdAt: Date;
  scheduledFor?: Date; // For scheduled notifications
}

export type NotificationType =
  | "subscription_expiry"
  | "subscription_payment"
  | "ad_expiry"
  | "ad_performance"
  | "admin_message"
  | "new_message"
  | "job_request"
  | "support_ticket"
  | "product_update"
  | "listing_status"
  | "account_update"
  | "review_received"
  | "campaign_update"
  | "job_update"
  | "subscription_payment_required"
  | "subscription_rejected"
  | "subscription_payment_submitted"
  | "subscription_activated"
  | "subscription_payment_rejected"
  | "ad_payment_review";

export type NotificationChannel = "in_app" | "email" | "whatsapp";

// Fallback mock data for development and offline mode
let notifications: Notification[] = [
  {
    id: "notif1",
    userId: "user1",
    title: "Subscription Expiring Soon",
    message:
      "Your premium subscription will expire in 3 days. Renew now to maintain your benefits.",
    type: "subscription_expiry",
    relatedId: "1", // Subscription ID
    isRead: false,
    channel: "in_app",
    createdAt: new Date("2023-06-25"),
    scheduledFor: new Date("2023-06-28"),
  },
  {
    id: "notif2",
    userId: "user2",
    title: "Ad Campaign Ending",
    message:
      "Your ad 'New Accessories Collection' will end in 2 days. Extend it to maintain visibility.",
    type: "ad_expiry",
    relatedId: "ad2", // Ad ID
    isRead: true,
    channel: "in_app",
    createdAt: new Date("2023-07-10"),
    scheduledFor: new Date("2023-07-13"),
  },
];

/**
 * Subscribe to real-time notifications for a user
 */
export const subscribeToNotifications = (
  userId: string,
  callback: (notification: Notification) => void,
) => {
  // Subscribe to notifications table changes for this user
  const subscription = supabase
    .channel(`notifications-${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        // Convert the payload to a Notification object
        const newNotification = mapDatabaseNotificationToModel(payload.new);
        callback(newNotification);
      },
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    supabase.removeChannel(subscription);
  };
};

/**
 * Get all notifications for a user
 */
export const getUserNotifications = async (
  userId: string,
): Promise<Notification[]> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []).map(mapDatabaseNotificationToModel);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    // Fallback to mock data in case of error
    return notifications.filter((notif) => notif.userId === userId);
  }
};

/**
 * Get unread notifications for a user
 */
export const getUnreadNotifications = async (
  userId: string,
): Promise<Notification[]> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .eq("is_read", false)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []).map(mapDatabaseNotificationToModel);
  } catch (error) {
    console.error("Error fetching unread notifications:", error);
    // Fallback to mock data
    return notifications.filter(
      (notif) => notif.userId === userId && !notif.isRead,
    );
  }
};

/**
 * Mark a notification as read
 */
export const markNotificationAsRead = async (
  id: string,
): Promise<Notification | undefined> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) throw error;
    return data ? mapDatabaseNotificationToModel(data) : undefined;
  } catch (error) {
    console.error("Error marking notification as read:", error);
    // Fallback to mock implementation
    const index = notifications.findIndex((notif) => notif.id === id);
    if (index === -1) return undefined;
    notifications[index] = { ...notifications[index], isRead: true };
    return notifications[index];
  }
};

/**
 * Mark all notifications as read for a user
 */
export const markAllNotificationsAsRead = async (
  userId: string,
): Promise<number> => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false)
      .select();

    if (error) throw error;
    return data?.length || 0;
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    // Fallback to mock implementation
    let count = 0;
    notifications = notifications.map((notif) => {
      if (notif.userId === userId && !notif.isRead) {
        count++;
        return { ...notif, isRead: true };
      }
      return notif;
    });
    return count;
  }
};

/**
 * Create a new notification
 */
export const createNotification = async (
  notification: Omit<Notification, "id" | "createdAt">,
): Promise<Notification> => {
  try {
    const dbNotification = {
      user_id: notification.userId,
      title: notification.title,
      message: notification.message,
      type: notification.type,
      related_id: notification.relatedId,
      is_read: notification.isRead,
      channel: notification.channel,
      scheduled_for: notification.scheduledFor instanceof Date ? notification.scheduledFor.toISOString() : notification.scheduledFor,
    };

    const { data, error } = await supabase
      .from("notifications")
      .insert([dbNotification])
      .select()
      .single();

    if (error) throw error;
    return mapDatabaseNotificationToModel(data);
  } catch (error) {
    console.error("Error creating notification:", error);
    // Fallback to mock implementation
    const mockNotification = {
      ...notification,
      id: `notif_${Date.now()}`,
      createdAt: new Date(),
    };
    notifications.push(mockNotification);
    return mockNotification;
  }
};

/**
 * Delete a notification
 */
export const deleteNotification = async (id: string, userId: string): Promise<boolean> => {
  const { data, error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Error deleting notification:", error);
    return false;
  }
  return Boolean(data?.id);
};

/** Delete all notifications belonging to the signed-in account. */
export const deleteAllUserNotifications = async (userId: string): Promise<boolean> => {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", userId);

  if (error) {
    console.error("Error deleting user notifications:", error);
    return false;
  }
  return true;
};

type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  related_id: string | null;
  is_read: boolean;
  channel: NotificationChannel;
  created_at: string;
  scheduled_for: string | null;
};

const notificationTypes: readonly string[] = [
  "subscription_expiry", "subscription_payment", "ad_expiry", "ad_performance",
  "admin_message", "new_message", "job_request", "support_ticket", "product_update",
  "listing_status", "account_update", "review_received", "campaign_update", "job_update",
  "subscription_payment_required", "subscription_rejected", "subscription_payment_submitted",
  "subscription_activated", "subscription_payment_rejected", "ad_payment_review",
];

const isNotificationRow = (value: unknown): value is NotificationRow => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && typeof row.user_id === "string" &&
    typeof row.title === "string" && typeof row.message === "string" &&
    typeof row.type === "string" && notificationTypes.includes(row.type) &&
    (row.related_id === null || typeof row.related_id === "string") &&
    typeof row.is_read === "boolean" &&
    (row.channel === "in_app" || row.channel === "email" || row.channel === "whatsapp") &&
    typeof row.created_at === "string" &&
    (row.scheduled_for === null || typeof row.scheduled_for === "string");
};

const mapDatabaseNotificationToModel = (value: unknown): Notification => {
  if (!isNotificationRow(value)) throw new Error('Invalid notification row received from database');
  const dbNotif = value;
  return {
    id: dbNotif.id,
    userId: dbNotif.user_id,
    title: dbNotif.title,
    message: dbNotif.message,
    type: dbNotif.type,
    relatedId: dbNotif.related_id,
    isRead: dbNotif.is_read,
    channel: dbNotif.channel,
    createdAt: new Date(dbNotif.created_at),
    scheduledFor: dbNotif.scheduled_for ? new Date(dbNotif.scheduled_for) : undefined,
  };
};

/**
 * Schedule a notification for future delivery
 */
export const scheduleNotification = async (
  notification: Omit<Notification, "id" | "createdAt">,
  scheduledDate: Date,
): Promise<Notification> => {
  return createNotification({
    ...notification,
    scheduledFor: scheduledDate,
  });
};

/**
 * Send an in-app notification
 */
export const sendInAppNotification = async (
  userId: string,
  title: string,
  message: string,
  type: NotificationType,
  relatedId?: string,
): Promise<Notification> => {
  return createNotification({
    userId,
    title,
    message,
    type,
    relatedId,
    isRead: false,
    channel: "in_app",
  });
};

/**
 * Send an email notification
 */
export const sendEmailNotification = async (
  userId: string,
  title: string,
  message: string,
  type: NotificationType,
  relatedId?: string,
): Promise<Notification> => {
  // In a real app, this would use an email service
  console.log(`Sending email to user ${userId}: ${title}`);

  return createNotification({
    userId,
    title,
    message,
    type,
    relatedId,
    isRead: false,
    channel: "email",
  });
};

/**
 * Send a WhatsApp notification
 */
export const sendWhatsAppNotification = async (
  userId: string,
  title: string,
  message: string,
  type: NotificationType,
  relatedId?: string,
): Promise<Notification> => {
  // In a real app, this would use a WhatsApp Business API
  console.log(`Sending WhatsApp message to user ${userId}: ${title}`);

  return createNotification({
    userId,
    title,
    message,
    type,
    relatedId,
    isRead: false,
    channel: "whatsapp",
  });
};

/**
 * Get notification statistics
 */
export const getNotificationStats = async (userId: string) => {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId);

    if (error) throw error;

    const notifs = (data || []).map(mapDatabaseNotificationToModel);
    return {
      total: notifs.length,
      unread: notifs.filter((n) => !n.isRead).length,
      inApp: notifs.filter((n) => n.channel === "in_app").length,
      email: notifs.filter((n) => n.channel === "email").length,
      whatsApp: notifs.filter((n) => n.channel === "whatsapp").length,
    };
  } catch (error) {
    console.error("Error getting notification stats:", error);
    // Fallback to mock implementation
    const userNotifications = notifications.filter((n) => n.userId === userId);
    return {
      total: userNotifications.length,
      unread: userNotifications.filter((n) => !n.isRead).length,
      inApp: userNotifications.filter((n) => n.channel === "in_app").length,
      email: userNotifications.filter((n) => n.channel === "email").length,
      whatsApp: userNotifications.filter((n) => n.channel === "whatsapp")
        .length,
    };
  }
};
