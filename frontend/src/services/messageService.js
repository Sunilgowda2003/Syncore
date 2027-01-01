
import api from "./api";

// Edit an existing message
export const editMessage = async (messageId, content) => {
  const response = await api.put(`/messages/${messageId}`, {
    content,
  });

  return response.data;
};

// Delete an existing message
export const deleteMessage = async (messageId) => {
  await api.delete(`/messages/${messageId}`);
};
