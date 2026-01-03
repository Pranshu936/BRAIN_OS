import ChatInput from "@/components/ChatInput";
import Navbar from "@/components/Navbar";

export default function Home() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="flex justify-center items-center">
        <ChatInput />
      </div>
    </div>
  );
}
