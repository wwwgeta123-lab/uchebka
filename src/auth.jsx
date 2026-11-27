import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", user: null });

  const refresh = useCallback(async () => {
    try {
      const data = await api.auth.me();
      setState({ status: "ready", user: data.user });
      return data.user;
    } catch {
      setState({ status: "ready", user: null });
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (loginValue, password) => {
    const data = await api.auth.login(loginValue, password);
    setState({ status: "ready", user: data.user });
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.auth.register(payload);
    setState({ status: "ready", user: data.user });
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setState({ status: "ready", user: null });
    }
  }, []);

  const updateUser = useCallback((user) => {
    setState((current) => ({ ...current, user }));
  }, []);

  const value = useMemo(
    () => ({
      status: state.status,
      user: state.user,
      isAuthenticated: Boolean(state.user),
      login,
      register,
      logout,
      refresh,
      updateUser,
    }),
    [state.status, state.user, login, register, logout, refresh, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth должен использоваться внутри AuthProvider");
  return context;
}
