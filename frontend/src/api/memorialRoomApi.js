import API from "./api";

export const getRooms = (params = {}) => API.get("/memorial-rooms", { params });

export const createRoom = (data) => {
  const formData = new FormData();
  formData.append("title", data.title);
  formData.append("description", data.description);
  if (data.ownerUserId) {
    formData.append("owner_user_id", data.ownerUserId);
  }

  if (data.image) {
    formData.append("image", data.image);
  }

  return API.post("/memorial-rooms", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const deleteRoom = (id) => API.delete(`/memorial-rooms/${id}`);

export const updateRoomWithAuthentication = (id, data) => {
  const formData = new FormData();
  formData.append("title", data.title);
  formData.append("description", data.description);
  formData.append("actor_user_id", data.actorUserId);
  if (data.template) {
    formData.append("template", data.template);
  }
  if (data.actorPassword) {
    formData.append("actor_password", data.actorPassword);
  }
  if (data.actorVerificationMethod) {
    formData.append("actor_verification_method", data.actorVerificationMethod);
  }
  if (data.actorVerificationCode) {
    formData.append("actor_verification_code", data.actorVerificationCode);
  }
  formData.append("actor_verification_confirmed", data.actorVerificationConfirmed ? "true" : "false");

  if (data.image) {
    formData.append("image", data.image);
  }

  return API.put(\`/memorial-rooms/${id}\`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const getRoomChangeLogs = (id) => API.get(`/memorial-rooms/${id}/change-logs`);

export const getRoomSmsNotifications = (id) => API.get(`/memorial-rooms/${id}/sms-notifications`);

export const uploadRoomImage = (id, image, authentication = {}) => {
  const formData = new FormData();
  formData.append("image", image);
  if (authentication.actorUserId) {
    formData.append("actor_user_id", authentication.actorUserId);
  }
  if (authentication.actorVerificationMethod) {
    formData.append("actor_verification_method", authentication.actorVerificationMethod);
  }
  if (authentication.actorVerificationCode) {
    formData.append("actor_verification_code", authentication.actorVerificationCode);
  }
  formData.append("actor_verification_confirmed", authentication.actorVerificationConfirmed ? "true" : "false");

  return API.post(`/memorial-rooms/${id}/image`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const registerRoomImageUrl = (id, imageUrl, authentication = {}) =>
  API.post(`/memorial-rooms/${id}/image-url`, {
    image_url: imageUrl,
    actor_user_id: authentication.actorUserId,
    actor_verification_method: authentication.actorVerificationMethod,
    actor_verification_code: authentication.actorVerificationCode,
    actor_verification_confirmed: Boolean(authentication.actorVerificationConfirmed),
  });

export const updateVisitorMessage = (id, data) =>
  API.post(`/memorial-rooms/${id}/visitor-message`, {
    visitor_message: data.visitorMessage,
    actor_user_id: data.actorUserId,
    actor_verification_method: data.actorVerificationMethod,
    actor_verification_code: data.actorVerificationCode,
    actor_verification_confirmed: Boolean(data.actorVerificationConfirmed),
  });
