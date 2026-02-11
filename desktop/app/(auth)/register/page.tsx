"use client";
import React, { useState } from 'react';
import { Lock, User, ArrowRight, EyeOff, Eye, ShieldCheck, Fingerprint, Globe, Github } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

interface RegisterInput {
    name: string;
    email: string;
    password: string;
}

const EnhancedRegister = () => {
    const router = useRouter();
    const [user, setUser] = useState<RegisterInput>({
        name: '',
        email: '',
        password: '',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        try {
            setLoading(true);
            const res = await fetch("http://localhost:8082/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(user)
            });

            const data = await res.json();

            if (!data.success) {
                throw new Error("Failed to Register");
            }

            router.push("/login");
        } catch (error) {
            console.log(error);
        } finally {
            setLoading(false);
            setUser({
                name: '',
                email: '',
                password: '',
            });
        }
    }

    return (
        <div className="flex h-screen w-full bg-[#020203] text-zinc-400 overflow-hidden font-sans">
            {/* --- GLOBAL BACKGROUND EFFECTS --- */}
            <div className="absolute inset-0 z-0 opacity-20 [background-image:linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] [background-size:60px_60px]" />
            <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_-20%,#06b6d415,transparent_50%)]" />
            <div className="pointer-events-none absolute inset-0 z-20 opacity-[0.03] mix-blend-overlay [background-image:url('https://grainy-gradients.vercel.app/noise.svg')]" />

            {/* --- LEFT SIDE: SYSTEM CORE --- */}
            <div className="relative hidden w-[45%] flex-col justify-between p-12 lg:flex border-r border-zinc-900/30">
                <div className="z-30">
                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-cyan-500 animate-pulse shadow-[0_0_10px_#06b6d4]" />
                        <h2 className="text-sm font-black tracking-[0.5em] text-white uppercase">Brain OS // System_Init</h2>
                    </motion.div>

                    <div className="mt-16 space-y-4">
                        <h1 className="text-5xl font-black text-white tracking-tighter leading-[0.9]">
                            NEURAL <br />
                            <span className="text-zinc-700">EXPANSION.</span>
                        </h1>
                        <p className="max-w-xs text-xs uppercase tracking-[0.2em] text-zinc-500 leading-relaxed font-bold">
                            Level 04 Authentication Required for Node Deployment.
                        </p>
                    </div>
                </div>

                <div className="z-30 grid grid-cols-2 gap-4">
                    <div className="group rounded-xl border border-zinc-800/50 bg-zinc-900/10 p-5 backdrop-blur-sm transition-all hover:border-cyan-500/30">
                        <div className="flex justify-between items-start mb-4">
                            <ShieldCheck className="h-6 w-6 text-cyan-500" />
                            <span className="text-[10px] text-zinc-600 font-mono">01</span>
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Security</p>
                        <p className="text-sm text-zinc-200 font-semibold">End-to-End Vault</p>
                    </div>
                    <div className="rounded-xl border border-zinc-800/50 bg-zinc-900/10 p-5 backdrop-blur-sm transition-all hover:border-cyan-500/30">
                        <div className="flex justify-between items-start mb-4">
                            <Fingerprint className="h-6 w-6 text-cyan-500 opacity-50" />
                            <span className="text-[10px] text-zinc-600 font-mono">02</span>
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Identity</p>
                        <p className="text-sm text-zinc-200 font-semibold">Biometric Sync</p>
                    </div>
                    <div className="col-span-2 rounded-xl border border-zinc-800/50 bg-gradient-to-br from-cyan-500/5 to-transparent p-5">
                        <div className="flex items-center gap-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-500/20 bg-cyan-500/10">
                                <Globe className="h-5 w-5 text-cyan-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Network Status</p>
                                <p className="text-xs text-cyan-500 font-mono uppercase tracking-tighter">Nodes active in 24 clusters</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="z-30 flex items-center gap-4 text-[10px] font-mono text-zinc-600 uppercase">
                    <span>Build 4.0.2</span>
                    <span className="h-1 w-1 rounded-full bg-zinc-800" />
                    <span className="animate-pulse text-cyan-900 font-bold">Encrypted Link</span>
                </div>
            </div>

            {/* --- RIGHT SIDE: GLASS FORM --- */}
            <div className="relative flex w-full flex-col items-center justify-center lg:w-[55%] overflow-y-auto py-10">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative w-full max-w-md p-[1px] rounded-2xl bg-gradient-to-b from-zinc-700/50 to-transparent shadow-2xl"
                >
                    <div className="relative rounded-2xl bg-[#09090b] p-10">
                        <div className="mb-8">
                            <h2 className="text-2xl font-black tracking-tight text-white uppercase">Initialize Node</h2>
                            <p className="text-xs text-zinc-500 uppercase tracking-[0.1em] mt-1 font-medium italic">Assign unique identity to neural cluster</p>
                        </div>

                        {/* Social Auth Buttons */}
                        <div className="grid grid-cols-2 gap-3 mb-8">
                            <button className="flex cursor-pointer items-center justify-center gap-2 py-3 px-4 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-all group">
                                <svg className="h-4 w-4 fill-zinc-500 group-hover:fill-white transition-colors" viewBox="0 0 24 24">
                                    <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.908 3.152-1.896 4.136-1.128 1.128-2.88 2.344-6.144 2.344-5.32 0-9.44-4.32-9.44-9.68s4.12-9.68 9.44-9.68c2.856 0 5.144 1.112 6.856 2.728l2.328-2.328c-2.432-2.32-5.592-3.712-9.184-3.712-7.64 0-13.92 6.28-13.92 13.92s6.28 13.92 13.92 13.92c4.176 0 7.32-1.376 9.776-3.92 2.536-2.536 3.336-6.104 3.336-8.992 0-.872-.072-1.712-.208-2.528h-12.896z" />
                                </svg>
                                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-white">Google</span>
                            </button>
                            <button className="flex cursor-pointer items-center justify-center gap-2 py-3 px-4 rounded-md border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 transition-all group">
                                <Github className="h-4 w-4 text-zinc-500 group-hover:text-white transition-colors" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-white">GitHub</span>
                            </button>
                        </div>

                        <div className="relative mb-8 flex items-center">
                            <div className="flex-grow border-t border-zinc-900"></div>
                            <span className="flex-shrink mx-4 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-700">Or Manual Entry</span>
                            <div className="flex-grow border-t border-zinc-900"></div>
                        </div>

                        <form className="space-y-5" onSubmit={handleRegister}>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Full Identity</label>
                                <div className="group relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-700 group-focus-within:text-cyan-500 transition-colors" />
                                    <input
                                        type='text'
                                        value={user.name}
                                        onChange={(e) => setUser({ ...user, name: e.target.value })}
                                        className="w-full border-b border-zinc-800 bg-transparent py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-cyan-500 transition-all placeholder:text-zinc-800"
                                        placeholder="JOHN_DOE"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Access Email</label>
                                <div className="group relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-700 group-focus-within:text-cyan-500 transition-colors" />
                                    <input
                                        type="email"
                                        value={user.email}
                                        onChange={(e) => setUser({ ...user, email: e.target.value })}
                                        className="w-full border-b border-zinc-800 bg-transparent py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-cyan-500 transition-all placeholder:text-zinc-800"
                                        placeholder="JOHN_DOE@GMAIL.COM"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Access Key</label>
                                <div className="group relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-700 group-focus-within:text-cyan-500 transition-colors" />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={user.password}
                                        onChange={(e) => setUser({ ...user, password: e.target.value })}
                                        className="w-full border-b border-zinc-800 bg-transparent py-3 pl-10 pr-10 text-sm text-white focus:outline-none focus:border-cyan-500 transition-all placeholder:text-zinc-800"
                                        placeholder="••••••••"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-800 hover:text-cyan-500"
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <button className="relative cursor-pointer w-full group overflow-hidden bg-white py-4 rounded-md mt-6 transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]">
                                <div className="absolute inset-0 bg-cyan-500 translate-y-[100%] group-hover:translate-y-0 transition-transform duration-300" />
                                <span className="relative z-10 text-[11px] font-black uppercase tracking-[0.3em] text-black group-hover:text-white transition-colors flex items-center justify-center gap-2">
                                    Finalize Protocol <ArrowRight size={14} />
                                </span>
                            </button>

                            <p className="text-center text-[10px] text-zinc-600 uppercase tracking-widest mt-8 font-bold">
                                Existing session? <span className="text-zinc-300 cursor-pointer hover:text-cyan-500 underline decoration-cyan-500/30 underline-offset-4 ml-1 transition-colors" onClick={() => router.push("/login")}>Authorize</span>
                            </p>
                        </form>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default EnhancedRegister;