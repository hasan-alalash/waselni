"use client";

import { createContext, useContext, useEffect, useState } from "react";

const UserContext = createContext(null);

export default function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    try {
      const response = await fetch("/api/profile", { cache: "no-store" });
      const data = await response.json();
      setUser(response.ok ? data.user : null);
    } catch (error) {
      console.error(error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        const data = await response.json();
        if (!cancelled) setUser(response.ok ? data.user : null);
      } catch (error) {
        console.error(error);
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUser();

    function handleAuthChanged() {
      refreshUser();
    }

    window.addEventListener("waselni-auth-changed", handleAuthChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("waselni-auth-changed", handleAuthChanged);
    };
  }, []);

  return (
    <UserContext.Provider value={{ user, loading, setUser, refreshUser }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
