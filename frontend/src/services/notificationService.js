
import api from "./api";

export const getNotifications = async () => {
  const response = await api.get("/notifications");
  return response.data;
};

export const getUnreadCount = async () => {
  const response = await api.get("/notifications/unread-count");
  return response.data;
};

export const markNotificationAsRead = async (notificationId) => {
  await api.put(`/notifications/${notificationId}/read`);
};

export const markAllNotificationsAsRead = async () => {
  await api.put("/notifications/read-all");
};

export const deleteNotification = async (notificationId) => {
  await api.delete(`/notifications/${notificationId}`);
};
