
import api from "./api";

export const getLinkPreview = async (url) => {
  const response = await api.get("/link-previews", {
    params: { url },
  });

  return response.data;
};
