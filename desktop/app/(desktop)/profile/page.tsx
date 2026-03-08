"use client";

import React from "react";
import {
    User, Shield, Activity, HardDrive,
    Settings, LogOut, ChevronRight, Fingerprint
} from "lucide-react";
import { Button } from "@/components/ui/button";

// --- Components ---

// A simple card container to keep the UI consistent
const Card = ({ children, title, icon: Icon }: { children: React.ReactNode, title: string, icon: any }) => (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6 backdrop-blur-md">
        <div className="mb-6 flex items-center gap-2 border-b border-zinc-800 pb-4">
            <Icon className="h-4 w-4 text-cyan-500" />
            <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">{title}</h3>
        </div>
        {children}
    </div>
);

// A simple data row for details
const InfoRow = ({ label, value }: { label: string, value: string }) => (
    <div className="flex justify-between py-2 text-sm">
        <span className="text-zinc-500">{label}</span>
        <span className="font-medium text-zinc-200">{value}</span>
    </div>
);

const UserProfile = () => {
    return (
        <div className="min-h-screen flex-1 items-center justify-center bg-[#09090b] p-8 text-zinc-300">

            {/* Header Section */}
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">System Profile</h1>
                    <p className="text-zinc-500">Manage your neural identity and system permissions.</p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" className="border-zinc-800 hover:bg-zinc-800">
                        <Settings className="mr-2 h-4 w-4" /> Edit Profile
                    </Button>
                    <Button className="bg-cyan-500 text-black hover:bg-cyan-400 font-bold">
                        <LogOut className="mr-2 h-4 w-4" /> Terminate
                    </Button>
                </div>
            </header>

            {/* Main Grid Layout */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

                {/* Left Column: Identity (4/12) */}
                <div className="lg:col-span-4">
                    <Card title="Neural Identity" icon={User}>
                        <div className="flex flex-col items-center text-center">
                            <div className="relative mb-4 h-28 w-28 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 p-1 shadow-[0_0_30px_rgba(6,182,212,0.2)]">
                                <div className="h-full w-full rounded-full bg-[#09090b] flex items-center justify-center overflow-hidden">
                                    <User className="h-12 w-12 text-zinc-700" />
                                </div>
                            </div>
                            <h2 className="text-xl font-bold text-white">Alex Rivera</h2>
                            <p className="text-cyan-500 text-sm font-mono mb-6">ID: BOS-992-ALPHA</p>

                            <div className="w-full space-y-1">
                                <InfoRow label="Access Level" value="Administrator" />
                                <InfoRow label="Region" value="North America" />
                                <InfoRow label="Status" value="Online" />
                            </div>
                        </div>
                    </Card>
                </div>

                {/* Center Column: System Stats (5/12) */}
                <div className="lg:col-span-5">
                    <Card title="System Performance" icon={Activity}>
                        <div className="space-y-8">
                            {/* Progress Bar Item */}
                            <div>
                                <div className="mb-2 flex justify-between text-xs font-mono">
                                    <span>NEURAL SYNC COHERENCE</span>
                                    <span className="text-cyan-400">94%</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-zinc-800">
                                    <div className="h-full w-[94%] rounded-full bg-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.4)]" />
                                </div>
                            </div>

                            {/* Memory Usage Item */}
                            <div>
                                <div className="mb-2 flex justify-between text-xs font-mono">
                                    <span>MEMORY LOAD (2.4TB)</span>
                                    <span className="text-purple-400">62%</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-zinc-800">
                                    <div className="h-full w-[62%] rounded-full bg-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]" />
                                </div>
                            </div>

                            {/* Grid of Mini-Stats */}
                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <div className="rounded-lg bg-zinc-800/20 p-4 border border-zinc-800/50">
                                    <div className="flex items-center gap-2 text-zinc-500 text-[10px] font-bold uppercase mb-1">
                                        <HardDrive className="h-3 w-3" /> Storage
                                    </div>
                                    <p className="text-lg font-bold text-zinc-100 italic">Optimized</p>
                                </div>
                                <div className="rounded-lg bg-zinc-800/20 p-4 border border-zinc-800/50">
                                    <div className="flex items-center gap-2 text-zinc-500 text-[10px] font-bold uppercase mb-1">
                                        <Fingerprint className="h-3 w-3" /> Biometrics
                                    </div>
                                    <p className="text-lg font-bold text-zinc-100 italic">Secure</p>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>

                {/* Right Column: Quick Links (3/12) */}
                <div className="lg:col-span-3">
                    <Card title="Security Protocols" icon={Shield}>
                        <div className="flex flex-col gap-2">
                            <SecurityButton label="Two-Factor Auth" active />
                            <SecurityButton label="Neural Encryption" active />
                            <SecurityButton label="Auto-Wipe Mode" active={false} />
                        </div>
                        <div className="mt-6 rounded-lg bg-cyan-500/5 p-4 border border-cyan-500/10 text-xs text-cyan-500/80 leading-relaxed">
                            <strong>Tip:</strong> Your system sync was last verified 14 minutes ago.
                        </div>
                    </Card>
                </div>

            </div>
        </div>
    );
};

// Sub-component for security buttons
const SecurityButton = ({ label, active }: { label: string, active: boolean }) => (
    <button className="flex w-full items-center justify-between rounded-md p-3 text-left transition-colors hover:bg-zinc-800 group">
        <span className="text-sm font-medium">{label}</span>
        <div className="flex items-center gap-2">
            <span className={`text-[10px] ${active ? 'text-emerald-500' : 'text-zinc-600'}`}>
                {active ? 'ON' : 'OFF'}
            </span>
            <ChevronRight className="h-3 w-3 text-zinc-600 group-hover:text-zinc-400" />
        </div>
    </button>
);

export default UserProfile;