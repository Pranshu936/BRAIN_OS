"use client";
import React, { useState, useEffect } from 'react';
import { Lock, User, ArrowRight, EyeOff, Eye, Cpu, ShieldCheck, Terminal, Activity, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';

const LoginPage = () => {
    const router = useRouter();
    const [user, setUser] = useState({ email: "", password: "" });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState("System ready. Awaiting operator input.");

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            setLoading(true);
            setStatusMsg("Running decryption protocol... 0x821");

            // login request
            const res = await window.electronAPI.auth.login(user);

            if (!res.success) {
                setStatusMsg("Access Denied: Invalid Credentials");
                throw new Error(res.error || "Login failed");
            }

            setStatusMsg("Identity Verified. Synchronizing...");

            const meRes = await window.electronAPI.auth.me();
            if (!meRes.success) {
                throw new Error("Failed to fetch user data");
            }
            console.log("user from store", meRes)
            router.push("/home");

        } catch (error: any) {
            setStatusMsg(error.message);
        } finally {
            setLoading(false);
            setUser({ email: "", password: "" });
        }
    };

    const handleGoogleAuth = async () => {
        const res = await window.electronAPI.Oauth.google();
        // console.log("res from google", res)
    }

    useEffect(() => {
        // const code = new URLSearchParams(window.location.search).get("code");
        // if (code) {
        //     console.log("code from google", code)
        //     window.electronAPI.Oauth.googleCallback(code);
        // }
    }, [])

    return (
        <div className="flex h-screen w-full bg-[#020203] text-zinc-400 overflow-hidden font-sans">
            {/* --- GLOBAL BACKGROUND EFFECTS --- */}
            <div className="absolute inset-0 z-0 opacity-20 [background-image:linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] [background-size:60px_60px]" />
            <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_-20%,#06b6d415,transparent_50%)]" />
            <div className="pointer-events-none absolute inset-0 z-20 opacity-[0.03] mix-blend-overlay [background-image:url('https://grainy-gradients.vercel.app/noise.svg')]" />

            {/* --- LEFT SIDE: SYSTEM CORE --- */}
            <div className="relative hidden w-[45%] flex-col justify-between p-12 lg:flex border-r border-zinc-900/50">
                <div className="z-30">
                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-cyan-500 animate-pulse shadow-[0_0_10px_#06b6d4]" />
                        <h2 className="text-sm font-black tracking-[0.5em] text-white uppercase">Brain OS // Auth_V4</h2>
                    </motion.div>

                    <div className="mt-16 space-y-4">
                        <h1 className="text-5xl font-black text-white tracking-tighter leading-[0.9]">
                            SYSTEM <br />
                            <span className="text-zinc-700">RECALL.</span>
                        </h1>
                        <p className="max-w-xs text-[10px] uppercase tracking-[0.2em] text-zinc-500 leading-relaxed font-bold">
                            Level 04 Authentication required for neural synchronization.
                        </p>
                    </div>
                </div>

                {/* SYSTEM DIAGNOSTICS BENTO */}
                <div className="z-30 grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-zinc-800/30 bg-zinc-900/10 p-5 backdrop-blur-sm">
                        <Activity className="h-5 w-5 text-cyan-500 mb-4" />
                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-600">Core Status</p>
                        <p className="text-xs text-zinc-200 font-mono">STABLE // 36°C</p>
                    </div>
                    <div className="rounded-xl border border-zinc-800/30 bg-zinc-900/10 p-5 backdrop-blur-sm">
                        <Zap className="h-5 w-5 text-yellow-500/50 mb-4" />
                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-600">Uplink</p>
                        <p className="text-xs text-zinc-200 font-mono">ENCRYPTED</p>
                    </div>
                    <div className="col-span-2 rounded-xl border border-zinc-800/30 bg-black/40 p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-2 w-2 rounded-full bg-green-500 animate-ping" />
                            <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-tighter">
                                {statusMsg}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="z-30 flex items-center gap-4 text-[10px] font-mono text-zinc-700 uppercase">
                    <span>Node: 77-BOS-ALPHA</span>
                    <span className="h-1 w-1 rounded-full bg-zinc-800" />
                    <span>Build 4.0.2</span>
                </div>
            </div>

            {/* --- RIGHT SIDE: LOGIN FORM --- */}
            <div className="relative flex w-full flex-col items-center justify-center lg:w-[55%]">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative w-full max-w-md p-[1px] rounded-2xl bg-gradient-to-b from-zinc-800 to-transparent"
                >
                    <div className="relative rounded-2xl bg-[#09090b] p-10">
                        <div className="mb-10">
                            <h2 className="text-2xl font-black tracking-tight text-white uppercase italic">Authorize Access</h2>
                            <p className="text-[10px] text-zinc-500 uppercase tracking-[0.2em] mt-1 font-bold">
                                Enter credentials for operator clearance
                            </p>
                        </div>

                        {/* Primary Action: Google Auth Styled as 'External Uplink' */}
                        <button
                            onClick={handleGoogleAuth}
                            type="button"
                            className="group relative flex w-full items-center justify-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 py-3.5 transition-all hover:bg-zinc-800 hover:border-zinc-700"
                        >
                            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-[radial-gradient(circle_at_center,#4285F410,transparent_70%)]" />
                            <svg className="h-4 w-4 z-10" viewBox="0 0 24 24">
                                <path
                                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    fill="#4285F4"
                                />
                                <path
                                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    fill="#34A853"
                                />
                                <path
                                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                                    fill="#FBBC05"
                                />
                                <path
                                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    fill="#EA4335"
                                />
                            </svg>
                            <span className="z-10 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 group-hover:text-white">
                                Establish Google Uplink
                            </span>
                        </button>

                        {/* The Separator */}
                        <div className="relative my-8 flex items-center justify-center">
                            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
                            <span className="absolute bg-[#09090b] px-4 text-[9px] font-black uppercase tracking-[0.3em] text-zinc-700">
                                OR MANUAL OVERRIDE
                            </span>
                        </div>

                        <form className="space-y-6" onSubmit={handleLogin}>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Operator Identity</label>
                                <div className="group relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-700 group-focus-within:text-cyan-500 transition-colors" />
                                    <input
                                        type="email"
                                        required
                                        className="w-full border-b border-zinc-800 bg-transparent py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-cyan-500 transition-all placeholder:text-zinc-800"
                                        placeholder="root@brain.local"
                                        value={user.email}
                                        onChange={(e) => setUser({ ...user, email: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center pr-1">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Access Key</label>
                                    <span className="text-[9px] text-zinc-700 uppercase font-bold hover:text-zinc-400 cursor-pointer transition-colors">Recover?</span>
                                </div>
                                <div className="group relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-700 group-focus-within:text-cyan-500 transition-colors" />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        required
                                        className="w-full border-b border-zinc-800 bg-transparent py-3 pl-10 pr-10 text-sm text-white focus:outline-none focus:border-cyan-500 transition-all placeholder:text-zinc-800"
                                        placeholder="••••••••"
                                        value={user.password}
                                        onChange={(e) => setUser({ ...user, password: e.target.value })}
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

                            <button
                                type="submit"
                                disabled={loading}
                                className="relative cursor-pointer w-full group overflow-hidden bg-white py-4 rounded-md mt-6 transition-all disabled:opacity-50 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]"
                            >
                                <div className="absolute inset-0 bg-cyan-600 translate-y-[100%] group-hover:translate-y-0 transition-transform duration-300" />
                                <span className="relative z-10 text-[11px] font-black uppercase tracking-[0.3em] text-black group-hover:text-white transition-colors flex items-center justify-center gap-2">
                                    {loading ? "Decrypting..." : "Authorize Link"}
                                    {!loading && <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />}
                                </span>
                            </button>

                            <p className="text-center text-[10px] text-zinc-600 uppercase tracking-widest mt-8 font-bold">
                                No Identity Found? <span className="text-zinc-300 cursor-pointer hover:text-cyan-500 underline decoration-cyan-500/30 underline-offset-4 ml-1 transition-colors" onClick={() => router.push("/register")}>Initialize</span>
                            </p>
                        </form>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default LoginPage;