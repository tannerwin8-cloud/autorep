"use client"

import React, { useState, Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { User, Lock, LogIn, Eye, EyeOff, Truck, HardHat, Building2, Wrench, Cloud, Sun, CloudRain, Loader2 } from 'lucide-react'

const WeatherAndTime = () => {
    const [time, setTime] = useState<Date | null>(null)
    const [weather, setWeather] = useState<{ temp: number, code: number } | null>(null)

    useEffect(() => {
        setTime(new Date())
        const timer = setInterval(() => setTime(new Date()), 1000)
        fetch('https://api.open-meteo.com/v1/forecast?latitude=21.13&longitude=105.85&current=temperature_2m,weather_code&timezone=auto')
            .then(res => res.json())
            .then(data => {
                if (data.current) {
                    setWeather({
                        temp: Math.round(data.current.temperature_2m),
                        code: data.current.weather_code
                    })
                }
            })
            .catch(err => console.error("Weather fetch error:", err))

        return () => clearInterval(timer)
    }, [])

    if (!time) return null

    const getWeatherIcon = (code: number) => {
        if (code <= 3) return <Sun className="w-5 h-5 text-yellow-500" />
        if (code <= 67) return <CloudRain className="w-5 h-5 text-blue-500" />
        return <Cloud className="w-5 h-5 text-slate-400" />
    }

    return (
        <div className="absolute top-4 right-4 flex items-center gap-4 z-20">
            <div className="flex items-center gap-2">
                <div className="text-right leading-tight">
                    <div className="text-lg font-bold font-mono text-slate-700">
                        {time.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                        {time.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                    </div>
                </div>
            </div>
            <div className="h-8 w-px bg-slate-200"></div>
            <div className="flex items-center gap-2">
                <div className="text-right leading-tight">
                    <div className="text-lg font-bold text-slate-700">
                        {weather ? `${weather.temp}°` : '--'}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Hà Nội</div>
                </div>
                <div>
                    {weather ? getWeatherIcon(weather.code) : <Loader2 className="w-5 h-5 animate-spin text-slate-400" />}
                </div>
            </div>
        </div>
    )
}

function LoginForm() {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const router = useRouter()
    const searchParams = useSearchParams()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            // GỌI API LOGIN
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await res.json();

            if (res.ok) {
                // Lưu thông tin vào localStorage để các module cũ vẫn chạy được
                localStorage.setItem('vincons_user', JSON.stringify(data.user));

                const redirectUrl = searchParams.get('redirect') || '/'
                router.push(redirectUrl)
                router.refresh()
            } else {
                setError(data.error || 'Đăng nhập thất bại')
            }
        } catch (err) {
            console.error(err)
            setError('Lỗi kết nối máy chủ')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex bg-slate-50 overflow-hidden">
            {/* Left side: Image */}
            <div className="hidden lg:flex lg:w-1/2 relative bg-white shadow-[20px_0_40px_-15px_rgba(0,0,0,0.3)] z-10">
                <div className="relative w-full h-full pointer-events-none">
                    <Image
                        src="/cat.jpg"
                        alt="Login Graphic"
                        fill
                        className="object-cover object-center"
                        priority
                    />
                </div>
            </div>

            {/* Right side: Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-gradient-to-br from-slate-50 to-blue-50 relative z-0">
                <WeatherAndTime />
                
                {/* First Cat image at bottom right */}
                <div className="absolute bottom-0 right-0 z-0 w-48 h-48 md:w-72 md:h-72 opacity-100 pointer-events-none">
                    <Image
                        src="/cat1.png"
                        alt="Cat 1"
                        fill
                        className="object-contain object-right-bottom"
                        priority
                    />
                </div>

                <div className="w-full max-w-md relative z-10 mt-32">
                    {/* Second Cat image resting on top of the form */}
                    <div className="absolute left-1/2 -translate-x-1/2 z-20 w-[280px] h-[280px] pointer-events-none" style={{ top: '-215px' }}>
                        <Image
                            src="/cat2.png"
                            alt="Cat Top"
                            fill
                            className="object-contain object-bottom drop-shadow-2xl"
                            priority
                        />
                    </div>

                    <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl px-8 pb-8 pt-20 border border-white/50 relative z-10">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="group">
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Tên đăng nhập</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                        <User className="w-5 h-5" />
                                    </div>
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-blue-500"
                                        placeholder="Nhập tên đăng nhập"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="group">
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Mật khẩu</label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                        <Lock className="w-5 h-5" />
                                    </div>
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full pl-12 pr-12 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-blue-500"
                                        placeholder="Nhập mật khẩu"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                                    >
                                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                            </div>
                            {error && (
                                <div className="bg-red-50 border-2 border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
                                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                                    <span className="font-medium">{error}</span>
                                </div>
                            )}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-gradient-to-r from-[#123788] to-blue-800 text-white py-4 rounded-xl font-semibold hover:from-blue-900 shadow-lg"
                            >
                                {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50">Loading...</div>}>
            <LoginForm />
        </Suspense>
    )
}
