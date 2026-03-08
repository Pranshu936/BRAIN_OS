"use client";
import React, { useEffect, useState } from "react";
import { Bell, Search, Settings, Loader2 } from "lucide-react";
import { Input } from "./ui/input";
import { ProfileDropDown } from "./home/profileDropDown";

interface UserData {
  name: string;
  email: string;
}

const Navbar = () => {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  const getUser = async () => {
    try {
      const data = await window.electronAPI.user.get();
      console.log("user from store", data.user)
      setUser(data.user!);
    } catch (error) {
      console.error("Failed to fetch user:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getUser();
  }, []);

  return (
    <nav className="fixed top-0 right-0 w-[calc(100%-16rem)] h-16 bg-[#09090B] border-b border-[#27272A] px-6 flex items-center justify-between z-50">

      {/* Left: Search Bar Area */}
      <div className="flex-1 flex items-center">
        <div className="relative w-full max-w-md">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]"
          />
          <Input
            placeholder="Search core memories..."
            className="w-full bg-[#18181B] border-[#27272A] pl-10 pr-4 py-2 text-zinc-100 placeholder:text-[#71717A] focus:ring-1 focus:ring-cyan-500/50 transition-all focus-visible:ring-cyan-500/50"
          />
        </div>
      </div>

      <div className="flex items-center gap-6">
        <button className="text-[#A1A1AA] hover:text-white transition-colors cursor-pointer">
          <Bell size={20} />
        </button>

        <button className="text-[#A1A1AA] hover:text-white transition-colors cursor-pointer">
          <Settings size={20} />
        </button>

        <ProfileDropDown user={user} loading={loading} />
      </div>
    </nav>
  );
};

export default Navbar;