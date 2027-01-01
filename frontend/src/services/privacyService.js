import api from "./api";

// Fetch the logged-in user's privacy settings
export const getPrivacySettings = async () => {
  const response = await api.get("/users/me/privacy");
  return response.data;
};

// Update the logged-in user's privacy settings
export const updatePrivacySettings = async (settings) => {
  const response = await api.put("/users/me/privacy", settings);
  return response.data;
};