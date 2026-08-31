"use client";
import React, { useEffect, useState } from "react";
import { Bell, Search, Settings, Loader2 } from "lucide-react";
import { ProfileDropDown } from "./home/profileDropDown";

interface UserData {
  name: string;
  email: string;
}

const Navbar = () => {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function fetchUser() {
      try {
        // Fetch fresh user data from API
        const meRes = await window.electronAPI.auth.me();
        if (meRes.success && meRes.user) {
          if (isMounted) setUser(meRes.user);
          return;
        }
        
        // Fallback to store if /me fails
        const data = await window.electronAPI.user.get();
        if (data?.success && data.user) {
          if (isMounted) setUser(data.user);
        }
      } catch (error) {
        console.error("Failed to fetch user:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchUser();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <header className="flex justify-between items-center px-8 py-4 bg-[#0a0c10]/50 backdrop-blur-md border-b border-white/5">
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" size={16} />
        <input
          className="w-full bg-white/5 border border-white/5 rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-cyan-500/30 transition-all text-white"
          placeholder="Search across consciousness..."
        />
      </div>

      <div className="flex items-center gap-6">
        <div className="relative cursor-pointer group">
          <Bell size={20} className="text-gray-400 group-hover:text-white transition-colors" />
          <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full border border-[#0a0c10]" />
        </div>
        <Settings size={20} className="text-gray-400 cursor-pointer hover:text-white transition-colors" />
        <ProfileDropDown user={user} loading={loading} />
      </div>
    </header>
  );
};

export default Navbar;