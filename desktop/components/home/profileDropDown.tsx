import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useRouter } from "next/navigation";

interface ProfileDropDownProps {
    user: { name: string; email: string } | null;
    loading: boolean;
}

export function ProfileDropDown({ user, loading }: ProfileDropDownProps) {

    const router = useRouter();

    const handleLogout = async () => {
        const res = await window.electronAPI.auth.logout()
        if (res.success) {
            router.push("/login")
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                {/* Wrapped in a button/div for layout consistency in the Navbar */}
                <div className="flex cursor-pointer items-center gap-3 pl-2 border-l border-[#27272A] hover:opacity-80 transition-opacity">
                    <div className="text-right hidden sm:block">
                        <p className="text-sm font-medium text-zinc-100 leading-none">
                            {loading ? "Initializing..." : user?.name?.toUpperCase() || "Guest Operator"}
                        </p>
                        <p className="text-[10px] mt-1 font-medium text-zinc-500 uppercase tracking-tight leading-none">
                            {loading ? "Syncing..." : user?.email || "Offline Mode"}
                        </p>
                    </div>

                    <Avatar className="h-9 w-9 border border-zinc-800">
                        <AvatarImage src="https://github.com/shadcn.png" alt="User Profile" />
                        <AvatarFallback className="bg-zinc-900 text-cyan-500 text-xs font-bold">
                            {loading ? "--" : user?.name?.substring(0, 2).toUpperCase() || "??"}
                        </AvatarFallback>
                    </Avatar>
                </div>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                className="w-56 border-zinc-800 bg-[#09090b] text-zinc-400"
                align="end"
            >
                <DropdownMenuLabel className="text-zinc-100">My Account</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-zinc-800" />
                <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => router.push("/profile")} className="focus:bg-zinc-800 focus:text-zinc-100">
                        Profile
                        <DropdownMenuShortcut className="text-zinc-600">⇧⌘P</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="focus:bg-zinc-800 focus:text-zinc-100">
                        Settings
                        <DropdownMenuShortcut className="text-zinc-600">⌘S</DropdownMenuShortcut>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="bg-zinc-800" />
                <DropdownMenuItem onClick={handleLogout} className="text-red-400 focus:bg-red-500/10 focus:text-red-400">
                    Log out
                    <DropdownMenuShortcut className="text-red-400/50">⇧⌘Q</DropdownMenuShortcut>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    )
}