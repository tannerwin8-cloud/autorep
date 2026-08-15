"use client"

import { useState, useEffect, useCallback } from "react"
import { db } from "@/lib/firebaseClient"
import { collection, getDocs, query, where, limit } from "firebase/firestore"
import { getAllReportConfigsAction, saveReportConfigAction, deleteReportConfigAction } from "@/app/actions/settingsActions"

export interface ReportConfig {
    project_key: string         // "GLOBAL" | specific project/company name
    display_name?: string       // Human-readable label, e.g. "Vincons - Hà Nội"
    // Company Info
    company_name: string
    department_name: string
    logo_url: string
    // BM01
    bm01_title: string
    bm01_form_code: string
    bm01_project_label: string
    // BM02
    bm02_title: string
    bm02_form_code: string
    // Display options
    hide_signature?: boolean
    hide_name?: boolean
    // Meta
    updated_at?: string
    signer_overrides?: Record<string, { hide_signature?: boolean; hide_name?: boolean }>
}

export const DEFAULT_CONFIG: ReportConfig = {
    project_key: "GLOBAL",
    display_name: "Mặc định (tất cả dự án)",
    company_name: "CÔNG TY CỔ PHẦN PHÁT TRIỂN\nVÀ ĐẦU TƯ XÂY DỰNG VINCONS",
    department_name: "PHÒNG KỸ THUẬT SỬA CHỮA",
    logo_url: "/logo_vincons.png",
    bm01_title: "ĐỀ NGHỊ CẤP VẬT TƯ SỬA CHỮA & BẢO DƯỠNG",
    bm01_form_code: "BM01-ĐNCVT",
    bm01_project_label: "DA: HN - Cổ Loa",
    bm02_title: "ĐỀ NGHỊ SỬA CHỮA/ BẢO DƯỠNG",
    bm02_form_code: "BM02-ĐNSCNT",
    hide_signature: false,
    hide_name: false,
    signer_overrides: {},
}

// ─── In-memory cache (avoids re-fetching across hook instances) ───
let _configsCache: ReportConfig[] | null = null
let _cacheListeners: Array<(configs: ReportConfig[]) => void> = []
let _fetchPromise: PromiseLike<any> | null = null

const notifyListeners = (configs: ReportConfig[]) => {
    _cacheListeners.forEach(fn => fn(configs))
}

// ─── All Configs Hook (for admin dialog) ───
export function useAllReportConfigs() {
    const [configs, setConfigs] = useState<ReportConfig[]>(_configsCache || [])
    const [loading, setLoading] = useState(!_configsCache)

    useEffect(() => {
        // Subscribe to cache
        const listener = (newConfigs: ReportConfig[]) => setConfigs(newConfigs)
        _cacheListeners.push(listener)
        return () => { _cacheListeners = _cacheListeners.filter(l => l !== listener) }
    }, [])

    const fetchAll = useCallback(async () => {
        setLoading(true)

        // Always read localStorage first (instant, no network)
        const lsKeys = Object.keys(localStorage).filter(k => k.startsWith('vincons_rconfig_'))
        const local: ReportConfig[] = lsKeys.map(k => {
            try { return JSON.parse(localStorage.getItem(k) || '') } catch { return null }
        }).filter(Boolean)
        if (local.length > 0) {
            _configsCache = local
            setConfigs(local)
            notifyListeners(local)
        }

        // Then try Firebase Server Action sync
        if (_fetchPromise) {
            await _fetchPromise;
            if (_configsCache) {
                setConfigs(_configsCache);
                setLoading(false);
                return;
            }
        }

        try {
            _fetchPromise = getAllReportConfigsAction();
            const result = await _fetchPromise;

            if (result.success && result.data) {
                const parsed: ReportConfig[] = result.data.map((config: any) => ({
                    ...DEFAULT_CONFIG,
                    ...config
                }));
                // Merge: Server takes priority, but keep any local-only keys
                const merged = [...parsed]
                local.forEach(lc => {
                    if (!merged.find(m => m.project_key === lc.project_key)) {
                        merged.push(lc)
                    }
                })
                _configsCache = merged
                setConfigs(merged)
                notifyListeners(merged)
            }
        } catch (error) {
            console.error('[ReportConfig] Fetch error:', error);
            _fetchPromise = null
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (!_configsCache) fetchAll()
    }, [fetchAll])

    const saveConfig = useCallback(async (config: ReportConfig): Promise<boolean> => {
        const key = `report_config_${config.project_key}`
        const lsKey = `vincons_rconfig_${config.project_key}`

        // 1. Save to localStorage immediately (always works, offline-safe)
        localStorage.setItem(lsKey, JSON.stringify(config))

        // 2. Update in-memory cache optimistically
        const optimistic = _configsCache
            ? _configsCache.some(c => c.project_key === config.project_key)
                ? _configsCache.map(c => c.project_key === config.project_key ? config : c)
                : [..._configsCache, config]
            : [config]
        _configsCache = optimistic
        setConfigs(optimistic)
        notifyListeners(optimistic)

        // 3. Attempt Firebase sync
        try {
            await saveReportConfigAction(config);
        } catch (error) {
            console.warn('[ReportConfig] Firebase sync error:', error)
        }

        return true // localStorage always succeeds
    }, [])

    const deleteConfig = useCallback(async (projectKey: string): Promise<boolean> => {
        if (projectKey === 'GLOBAL') return false // Can't delete default

        const updated = (_configsCache || []).filter(c => c.project_key !== projectKey)
        _configsCache = updated
        setConfigs(updated)
        notifyListeners(updated)

        localStorage.removeItem(`vincons_rconfig_${projectKey}`)
        try {
            const result = await deleteReportConfigAction(projectKey);
            return result.success;
        } catch {
            return true
        }
    }, [])

    return { configs, loading, saveConfig, deleteConfig, refetch: fetchAll }
}

// ─── Single Config Hook (for templates/pages) ───
// Returns the best config for a given project name
// Priority: exact project match → GLOBAL → DEFAULT_CONFIG
export function useReportConfig(projectName?: string) {
    const [config, setConfig] = useState<ReportConfig>(DEFAULT_CONFIG)
    const [loading, setLoading] = useState(true)

    const resolve = useCallback((configs: ReportConfig[], proj?: string): ReportConfig => {
        if (!proj) {
            return configs.find(c => c.project_key === 'GLOBAL') || DEFAULT_CONFIG
        }
        // Try exact match first
        const exact = configs.find(c => c.project_key === proj)
        if (exact) return exact

        // Try partial/substring match
        const partial = configs.find(c =>
            c.project_key !== 'GLOBAL' && (
                proj.toLowerCase().includes(c.project_key.toLowerCase()) ||
                c.project_key.toLowerCase().includes(proj.toLowerCase())
            )
        )
        if (partial) return partial

        // Fallback to GLOBAL
        return configs.find(c => c.project_key === 'GLOBAL') || DEFAULT_CONFIG
    }, [])

    useEffect(() => {
        const load = async () => {
            if (_configsCache) {
                setConfig(resolve(_configsCache, projectName))
                setLoading(false)
                return
            }

            try {
                if (_fetchPromise) {
                    await _fetchPromise;
                    if (_configsCache) {
                        setConfig(resolve(_configsCache, projectName));
                        setLoading(false);
                        return;
                    }
                }

                _fetchPromise = getAllReportConfigsAction();
                const result = await _fetchPromise;

                if (result.success && result.data && result.data.length > 0) {
                    const parsed: ReportConfig[] = result.data.map((config: any) => ({
                        ...DEFAULT_CONFIG,
                        ...config
                    }));
                    _configsCache = parsed
                    setConfig(resolve(parsed, projectName))
                } else {
                    // Try localStorage
                    const keys = Object.keys(localStorage).filter(k => k.startsWith('vincons_rconfig_'))
                    if (keys.length > 0) {
                        const local: ReportConfig[] = keys.map(k => {
                            try { return JSON.parse(localStorage.getItem(k) || '') } catch { return null }
                        }).filter(Boolean)
                        _configsCache = local
                        setConfig(resolve(local, projectName))
                    }
                }
                _fetchPromise = null
            } catch { }
            finally {
                setLoading(false)
            }
        }
        load()
    }, [projectName, resolve])

    // Listen to cache updates from useAllReportConfigs
    useEffect(() => {
        const listener = (configs: ReportConfig[]) => {
            setConfig(resolve(configs, projectName))
        }
        _cacheListeners.push(listener)
        return () => { _cacheListeners = _cacheListeners.filter(l => l !== listener) }
    }, [projectName, resolve])

    return { config, loading }
}
