import API from "./api";

export async function loginWithPassword({ userId, email, password }) {
  const payload = { password };

  if (userId) {
    payload.login_id = userId;
  } else {
    payload.email = email;
  }

  const response = await API.post("/auth/login", payload);
  return response.data.user;
}

export async function signupUser(data) {
  const response = await API.post("/auth/signup", {
    login_id: data.loginId,
    password: data.password,
    password_confirm: data.passwordConfirm,
    name: data.name,
    phone: data.phone,
    email: data.email,
    provider: data.provider || "local",
    provider_id: data.providerId || data.loginId,
    user_type: data.userType || "visitor",
    verification_level: data.verificationLevel || "level1_view",
    relation_to_deceased: data.relationToDeceased || "",
  });
  return response.data.user;
}

export const findLoginId = (data) =>
  API.post("/auth/find-id", {
    name: data.name,
    phone: data.phone,
  });

export const findPassword = (data) =>
  API.post("/auth/find-password", {
    login_id: data.loginId,
    name: data.name,
    phone: data.phone,
  });
