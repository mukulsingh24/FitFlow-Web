"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/client";
import { Loading } from "./shared";
import { Welcome } from "./welcome";
import type { AuthMode } from "./auth";

const Journal = dynamic(() => import("./journal"), { loading: Loading });

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [initialMode, setInitialMode] = useState<AuthMode | null>(null);

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("open");
    if (requested || location.hash === "#coach") {
      const mode =
        requested === "forgot" || requested === "register"
          ? requested
          : "login";
      const timer = setTimeout(() => setInitialMode(mode), 0);
      return () => clearTimeout(timer);
    }
  }, []);
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_FITFLOW_KEY?.trim()) return;
    return onAuthStateChanged(auth(), (account) => {
      if (account) setInitialMode(null);
      setUser(account);
    });
  }, []);

  if (user) return <Journal key={user.uid} user={user} />;
  return <Welcome key={initialMode ?? "welcome"} initialMode={initialMode} />;
}
