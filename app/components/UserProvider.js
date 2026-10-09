"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { identifyUser } from "@/app/lib/analytics";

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

  const userId = user?._id;
  const userRole = user?.role;

  useEffect(() => {
    if (!loading) identifyUser(userId ? { _id: userId, role: userRole } : null);
  }, [loading, userId, userRole]);

  return (
    <UserContext.Provider value={{ user, loading, setUser, refreshUser }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
