
import api from "./api";

const register = async (userData) => {
  // Ensure registration does not reuse an existing login session.
  localStorage.removeItem("token");

  const response = await api.post("/auth/register", userData);

  // Do not save any token returned by registration.
  return response.data;
};

const login = async (credentials) => {
  const response = await api.post("/auth/login", credentials);

  if (response.data.token) {
    localStorage.setItem("token", response.data.token);
  }

  return response.data;
};

const logout = () => {
  localStorage.removeItem("token");
};

const authService = {
  register,
  login,
  logout,
};

export default authService;
