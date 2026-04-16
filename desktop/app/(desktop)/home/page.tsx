'use client';
import ChatInput from "@/components/ChatInput";

export default function HomePage() {
    return (
        <div className="flex-1 flex flex-col bg-[#0a0c10]/50 backdrop-blur-md overflow-y-auto">
            <ChatInput />
        </div>
    )
}