import Navbar from "@/components/Navbar"
import ChatInput from "@/components/ChatInput"

export default function HomePage() {
    return (
        <div className="min-h-screen flex flex-col">
            <Navbar />
            <div className="flex-1 w-full px-4">
                <ChatInput />
            </div>
        </div>
    )
}