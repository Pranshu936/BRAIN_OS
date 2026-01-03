import React from "react";
import { Bell, Search, Settings } from "lucide-react";
import { Input } from "./ui/input";

const Navbar = () => {
  return (
    <nav className="fixed top-0 w-10/12 h-16 bg-[#09090B] border-b border-[#27272A] px-6 flex items-center justify-between">
      
      {/* Left: Search Bar Area */}
      <div className="flex-1 flex items-center">
        <div className="relative w-full max-w-md">
          <Search 
            size={18} 
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" 
          />
          <Input
            placeholder="Search core memories..."
            className="w-full bg-[#18181B] border-[#27272A] pl-10 pr-4 py-2 text-zinc-100 placeholder:text-[#71717A] focus:ring-1 focus:ring-red-500/50 transition-all"
          />
        </div>
      </div>

      {/* Right: Actions & Profile */}
      <div className="flex items-center gap-6">
        <button className="text-[#A1A1AA] hover:text-white transition-colors">
          <Bell size={20} />
        </button>
        
        <button className="text-[#A1A1AA] hover:text-white transition-colors">
          <Settings size={20} />
        </button>

        <div className="flex items-center gap-3 pl-2 border-l border-[#27272A]">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-zinc-100 leading-none">Rahul Singh</p>
          </div>
          <div className="w-9 h-9 bg-linear-to-tr from-red-500 to-orange-400 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-lg">
            RS
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;