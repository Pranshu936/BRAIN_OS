"use client";

import { usePathname } from "next/navigation";
import LayoutWrapper from "@/components/layoutWrapper";

export default function HomeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    const hideSidebar = pathname === "/profile";

    if (hideSidebar) {
        return <div className="flex min-h-screen bg-[#09090b]">{children}</div>;
    }

    return <LayoutWrapper>{children}</LayoutWrapper>;
}