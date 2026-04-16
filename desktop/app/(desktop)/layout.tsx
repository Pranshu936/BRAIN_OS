'use client';
import Sidebar from "@/components/SideNavbar";
import Navbar from "@/components/Navbar";

export default function DesktopLayout({
    children,
}: {
    children: React.ReactNode;
}) {


    return (
        <div className="flex h-screen bg-[#0a0c10] overflow-hidden">
            <Sidebar />
            <div className="flex-1 flex flex-col">
                <Navbar />
                {children}
            </div>
        </div>
    )
}