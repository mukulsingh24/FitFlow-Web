"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/client";
import { Loading } from "./shared";
import { Welcome } from "./welcome";

const Journal = dynamic(() => import("./journal"), { loading: Loading });

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_FITFLOW_KEY?.trim()) return;
    return onAuthStateChanged(auth(), setUser);
  }, []);

  if (user) return <Journal key={user.uid} user={user} />;
  return <Welcome />;
}
