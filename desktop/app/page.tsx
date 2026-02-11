"use client";

import { useEffect, useState } from "react";
import { redirect, /*useRouter */ } from "next/navigation";

export default function HomeClient() {
  // const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const checkUser = async () => {
      // const { user, error } = await window.electronAPI.getUser();

      // if (error || !user) {
      //   router.push("/login");
      //   return;
      // }

      setUser(user);
      setLoading(false);
    };

    checkUser();
  }, []);

  if (loading) return <div>Loading...</div>;

  redirect("/home")
}
