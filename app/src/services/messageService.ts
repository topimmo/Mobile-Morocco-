import { supabase } from '@/lib/supabase/client';

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  relatedToType?: string;
  relatedToId?: string;
  createdAt: string;
}

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('User not authenticated');
  return data.user;
};

export const getConversation = async (userId1: string, userId2: string) => {
  try {
    const user = await getCurrentUser();
    if (!isUuid(userId1) || !isUuid(userId2) || userId1 === userId2 ||
        (user.id !== userId1 && user.id !== userId2)) {
      return { messages: [], error: 'Invalid conversation participants' };
    }

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId1},receiver_id.eq.${userId2}),and(sender_id.eq.${userId2},receiver_id.eq.${userId1})`)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Get conversation error:', error);
      return { messages: [], error: error.message };
    }
    return { messages: (data || []).map(mapDatabaseMessageToModel), error: null };
  } catch (error) {
    console.error('Get conversation error:', error);
    return { messages: [], error: error instanceof Error ? error.message : 'Failed to get conversation' };
  }
};

export const getUserMessages = async (userId: string) => {
  try {
    const user = await getCurrentUser();
    if (!isUuid(userId) || user.id !== userId) {
      return { messages: [], error: 'Not authorized to read these messages' };
    }
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get user messages error:', error);
      return { messages: [], error: error.message };
    }
    return { messages: (data || []).map(mapDatabaseMessageToModel), error: null };
  } catch (error) {
    console.error('Get user messages error:', error);
    return { messages: [], error: error instanceof Error ? error.message : 'Failed to get user messages' };
  }
};

export const sendMessage = async (messageData: Omit<Message, 'id' | 'createdAt'>) => {
  try {
    const user = await getCurrentUser();
    const receiverId = messageData.receiverId;
    const content = typeof messageData.content === 'string' ? messageData.content.trim() : '';
    if (!isUuid(receiverId) || receiverId === user.id) {
      return { message: null, error: 'Invalid message recipient' };
    }
    if (!content || content.length > 5000) {
      return { message: null, error: 'Message must contain between 1 and 5000 characters' };
    }

    const dbMessageData = {
      sender_id: user.id,
      receiver_id: receiverId,
      content,
      is_read: false,
      related_to_type: messageData.relatedToType?.slice(0, 80) || null,
      related_to_id: messageData.relatedToId?.slice(0, 128) || null,
    };

    const { data, error } = await supabase
      .from('messages')
      .insert(dbMessageData)
      .select()
      .single();

    if (error) {
      console.error('Send message error:', error);
      return { message: null, error: error.message };
    }
    return { message: mapDatabaseMessageToModel(data), error: null };
  } catch (error) {
    console.error('Send message error:', error);
    return { message: null, error: error instanceof Error ? error.message : 'Failed to send message' };
  }
};

export const markMessageAsRead = async (id: string) => {
  try {
    const user = await getCurrentUser();
    if (!isUuid(id)) return { success: false, error: 'Invalid message id' };
    const { data, error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('id', id)
      .eq('receiver_id', user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      console.error('Mark message as read error:', error);
      return { success: false, error: error.message };
    }
    return { success: Boolean(data), error: data ? null : 'Message not found or not owned by current user' };
  } catch (error) {
    console.error('Mark message as read error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Failed to mark message as read' };
  }
};

export const markConversationAsRead = async (userId: string, otherUserId: string) => {
  try {
    const user = await getCurrentUser();
    if (user.id !== userId || !isUuid(otherUserId) || otherUserId === user.id) {
      return { success: false, error: 'Not authorized to mark this conversation as read' };
    }
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('sender_id', otherUserId)
      .eq('receiver_id', user.id)
      .eq('is_read', false);

    if (error) {
      console.error('Mark conversation as read error:', error);
      return { success: false, error: error.message };
    }
    return { success: true, error: null };
  } catch (error) {
    console.error('Mark conversation as read error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Failed to mark conversation as read' };
  }
};

export const getUnreadCount = async (userId: string) => {
  try {
    const user = await getCurrentUser();
    if (user.id !== userId) return { count: 0, error: 'Not authorized to read this inbox' };
    const { count, error } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('receiver_id', user.id)
      .eq('is_read', false);

    if (error) {
      console.error('Get unread count error:', error);
      return { count: 0, error: error.message };
    }
    return { count: count || 0, error: null };
  } catch (error) {
    console.error('Get unread count error:', error);
    return { count: 0, error: error instanceof Error ? error.message : 'Failed to get unread count' };
  }
};

export const subscribeToMessages = (userId: string, callback: (message: Message) => void) => {
  let active = true;
  const subscription = supabase
    .channel(`messages-channel:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `receiver_id=eq.${userId}`,
      },
      (payload) => {
        if (active && payload.new?.receiver_id === userId) {
          callback(mapDatabaseMessageToModel(payload.new));
        }
      },
    )
    .subscribe();

  return () => {
    active = false;
    void supabase.removeChannel(subscription);
  };
};

type MessageRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  related_to_type: string | null;
  related_to_id: string | null;
  created_at: string;
};

const isMessageRow = (value: unknown): value is MessageRow => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && typeof row.sender_id === 'string' &&
    typeof row.receiver_id === 'string' && typeof row.content === 'string' &&
    typeof row.is_read === 'boolean' &&
    (row.related_to_type === null || typeof row.related_to_type === 'string') &&
    (row.related_to_id === null || typeof row.related_to_id === 'string') &&
    typeof row.created_at === 'string';
};

const mapDatabaseMessageToModel = (value: unknown): Message => {
  if (!isMessageRow(value)) throw new Error('Invalid message row received from database');
  const dbMessage = value;
  return ({
  id: dbMessage.id,
  senderId: dbMessage.sender_id,
  receiverId: dbMessage.receiver_id,
  content: dbMessage.content,
  isRead: dbMessage.is_read,
  relatedToType: dbMessage.related_to_type,
  relatedToId: dbMessage.related_to_id,
  createdAt: dbMessage.created_at,
  });
};
