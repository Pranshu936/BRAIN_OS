"use client"; // This allows state
import { useState } from "react";
import Sidebar from "./SideNavbar";

export default function LayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState("chat");

  return (
    <div className="flex min-h-screen bg-[#09090b]">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="flex-1 lg:ml-64 transition-all duration-300">
        {children}
      </main>
    </div>
  );
}
