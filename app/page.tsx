import ChatInput from "@/components/ChatInput";
import Navbar from "@/components/Navbar";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 w-full px-4">
        <ChatInput />
      </div>
    </div>
  );
}
