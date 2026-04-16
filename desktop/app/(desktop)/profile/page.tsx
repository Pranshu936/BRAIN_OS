"use client";

import React, { useState, useEffect } from "react";
import {
    User, Mail, Fingerprint, Calendar, Key,
    Database, FileText, Activity, Zap, Loader2,
    Bell, RefreshCw, LogOut, Copy, Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
    const [mounted, setMounted] = useState(false);
    const [copied, setCopied] = useState(false);
    const [edit, setEdit] = useState(false)


    // --- Sync States ---
    const [isSyncing, setIsSyncing] = useState(false);
    const [isSynced, setIsSynced] = useState(false);


    useEffect(() => {
        setMounted(true);
    }, []);

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // --- Sync Logic ---
    const handleSync = async () => {
        if (isSynced || isSyncing) return;

        setIsSyncing(true);
        // Simulate a neural data sync (2 seconds)
        await new Promise(resolve => setTimeout(resolve, 2000));

        setIsSyncing(false);
        setIsSynced(true);

        // Reset sync status after 5 seconds to allow re-syncing new data
        setTimeout(() => setIsSynced(false), 5000);
    };

    if (!mounted) return null;

    return (
        <div className="min-h-screen bg-[#0a0a0b] text-zinc-400 p-8 md:p-12 overflow-y-auto selection:bg-cyan-500/30">
            <div className="max-w-4xl mx-auto space-y-8">

                {/* Header Section */}
                <header className="flex items-end gap-6 mb-12">
                    <div className="relative group">
                        <div className="absolute inset-0 bg-cyan-500/20 blur-2xl rounded-full group-hover:bg-cyan-500/30 transition-all" />
                        <div className="relative w-24 h-24 rounded-[32px] bg-[#12141a] border border-white/10 flex items-center justify-center overflow-hidden">
                            <User size={40} className="text-zinc-700" />
                        </div>
                        <button className="absolute bottom-0 right-0 p-2 bg-cyan-400 rounded-xl text-black shadow-lg hover:scale-110 transition-transform">
                            <Plus size={14} strokeWidth={3} />
                        </button>
                    </div>
                    <div className="pb-2">
                        <h1 className="text-3xl font-bold text-white tracking-tight">System Profile</h1>
                        <p className="text-zinc-500 font-mono text-xs uppercase tracking-[0.2em] mt-1">Configuration & Neural Identity</p>
                    </div>
                </header>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <QuickStat icon={<Database />} label="Memories" value="12,402" color="text-cyan-400" />
                    <QuickStat icon={<FileText />} label="Docs Indexed" value="842" color="text-blue-400" />
                    <QuickStat icon={<Activity />} label="Queries" value="3,105" color="text-emerald-400" />
                    <QuickStat icon={<Zap />} label="Last Active" value="Just now" color="text-amber-400" />
                </div>

                {/* Main Configuration Card */}
                <div className="rounded-[32px] bg-[#12141a]/50 border border-white/5 p-8 shadow-2xl backdrop-blur-xl">

                    <div className="grid md:grid-cols-2 gap-12">
                        {/* Left Column: Personal & Account */}
                        <div className="space-y-10">
                            <section className="space-y-6">
                                <h3 className="text-[10px] font-bold text-zinc-600 tracking-[0.3em] uppercase">Personal Identity</h3>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-xs text-zinc-500 ml-1">Full Name</label>
                                        <input
                                            type="text"
                                            disabled={!edit}
                                            defaultValue="Alex Rivera"
                                            className={`w-full bg-white/[0.03] border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 focus:ring-1 focus:ring-cyan-500/20 transition-all ${!edit ? "cursor-not-allowed" : ""}`}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs text-zinc-500 ml-1">Email Address</label>
                                        <div className="relative">
                                            <input
                                                type="email"
                                                readOnly
                                                defaultValue="alex.rivera@synapse.io"
                                                className={`w-full bg-white/[0.01] border border-white/5 rounded-xl px-4 py-3 text-zinc-500 cursor-not-allowed`}
                                            />
                                            <Mail className="absolute right-4 top-3.5 text-zinc-700" size={16} />
                                        </div>
                                    </div>
                                </div>
                            </section>

                            <section className="space-y-6">
                                <h3 className="text-[10px] font-bold text-zinc-600 tracking-[0.3em] uppercase">Technical Details</h3>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                                        <div className="flex items-center gap-3">
                                            <Fingerprint size={18} className="text-zinc-600" />
                                            <div>
                                                <p className="text-xs text-zinc-500 uppercase font-mono">User ID</p>
                                                <p className="text-sm text-zinc-300 font-mono">BRN-8829-XQ</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleCopy("BRN-8829-XQ")}
                                            className="p-2 hover:bg-white/5 rounded-lg transition-colors"
                                        >
                                            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                                        <Calendar size={18} className="text-zinc-600" />
                                        <div>
                                            <p className="text-xs text-zinc-500 uppercase font-mono">Joined</p>
                                            <p className="text-sm text-zinc-300">October 14, 2025</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Right Column: Settings & Security */}
                        <div className="space-y-10">
                            <section className="space-y-6">
                                <h3 className="text-[10px] font-bold text-zinc-600 tracking-[0.3em] uppercase">Neural Preferences</h3>
                                <div className="space-y-2">
                                    <ToggleItem icon={<Bell size={18} />} label="Notifications" description="Neural sync alerts" />
                                    {/* Updated Sync Section */}
                                    <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="text-zinc-600"><RefreshCw size={18} /></div>
                                            <div className="flex-1">
                                                <p className="text-sm font-medium text-zinc-200">Cloud Sync</p>
                                                <p className="text-[11px] text-zinc-600">Manual neural backup to encrypted cloud</p>
                                            </div>
                                        </div>
                                        <Button
                                            onClick={handleSync}
                                            disabled={isSyncing || isSynced}
                                            className={cn(
                                                "w-full h-10 rounded-xl transition-all duration-300 font-bold text-xs uppercase tracking-widest",
                                                isSynced
                                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                    : "bg-cyan-400 text-black hover:bg-cyan-300 disabled:opacity-50"
                                            )}
                                        >
                                            {isSyncing ? (
                                                <span className="flex items-center gap-2">
                                                    <Loader2 size={14} className="animate-spin" />
                                                    Syncing Synapses...
                                                </span>
                                            ) : isSynced ? (
                                                <span className="flex items-center gap-2">
                                                    <Check size={14} />
                                                    Data Encrypted & Synced
                                                </span>
                                            ) : (
                                                "Initiate Sync"
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </section>

                            <section className="space-y-6">
                                <h3 className="text-[10px] font-bold text-zinc-600 tracking-[0.3em] uppercase">Security</h3>
                                <div className="grid grid-cols-1 gap-3">
                                    <button className="flex items-center justify-between w-full p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] transition-all group">
                                        <div className="flex items-center gap-3">
                                            <Key size={18} className="text-zinc-500 group-hover:text-cyan-400 transition-colors" />
                                            <span className="text-sm font-medium text-zinc-300">Rotate Access Key</span>
                                        </div>
                                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-800 group-hover:bg-cyan-400" />
                                    </button>
                                    <button className="flex items-center gap-3 w-full p-4 rounded-2xl bg-red-500/5 border border-red-500/10 text-red-400 hover:bg-red-500/10 transition-all text-sm font-medium">
                                        <LogOut size={18} />
                                        Terminate All Sessions
                                    </button>
                                </div>
                            </section>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Helper Sub-components
function QuickStat({ icon, label, value, color }: any) {
    return (
        <div className="bg-[#12141a] border border-white/5 p-5 rounded-2xl flex flex-col gap-3 group hover:border-white/10 transition-all">
            <div className={cn("p-2 bg-white/5 w-fit rounded-lg", color)}>{React.cloneElement(icon, { size: 16 })}</div>
            <div>
                <p className="text-2xl font-bold text-white tracking-tight">{value}</p>
                <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mt-1">{label}</p>
            </div>
        </div>
    );
}

interface ToggleProps {
    icon: React.ReactNode;
    label: string;
    description: string;
    initialState?: boolean;
    onChange?: (enabled: boolean) => void;
}

function ToggleItem({ icon, label, description, initialState = false, onChange }: ToggleProps) {
    const [enabled, setEnabled] = useState(initialState);

    const toggle = () => {
        const newState = !enabled;
        setEnabled(newState);
        if (onChange) {
            onChange(newState);
        }
    };

    return (
        <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all">
            <div className="flex items-center gap-4">
                <div className="text-zinc-600">{icon}</div>
                <div>
                    <p className="text-sm font-medium text-zinc-200">{label}</p>
                    <p className="text-[11px] text-zinc-600">{description}</p>
                </div>
            </div>

            {/* Switch Button */}
            <button
                onClick={toggle}
                type="button"
                role="switch"
                aria-checked={enabled}
                className={cn(
                    "w-10 h-5 rounded-full relative transition-all duration-300 outline-none focus:ring-2 focus:ring-cyan-500/20",
                    enabled ? "bg-cyan-500/20" : "bg-zinc-800"
                )}
            >
                <div
                    className={cn(
                        "absolute top-1 w-3 h-3 rounded-full transition-all duration-300 ease-in-out",
                        enabled
                            ? "bg-cyan-400 left-[24px] shadow-[0_0_8px_#22d3ee]"
                            : "bg-zinc-600 left-1"
                    )}
                />
            </button>
        </div>
    );
}

function Plus({ size, strokeWidth }: any) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
    );
}