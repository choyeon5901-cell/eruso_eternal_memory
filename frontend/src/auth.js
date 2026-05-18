const AUTH_STORAGE_KEY = "eruso_auth_user";

export function getCurrentUser() {
  const rawUser = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!rawUser) return null;

  try {
    return JSON.parse(rawUser);
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function loginUser(userPayload) {
  const user = {
    id: userPayload.id,
    loginId: userPayload.login_id,
    email: userPayload.email,
    role: userPayload.role,
    name: userPayload.name || userPayload.email?.split("@")[0] || "user",
    userType: userPayload.user_type,
    verificationLevel: userPayload.verification_level,
    loggedInAt: new Date().toISOString(),
  };

  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  return user;
}

export function logoutUser() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function isAdmin(user = getCurrentUser()) {
  return user?.role === "admin" || user?.role === "super_admin";
}
