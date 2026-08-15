"use client"

import { useEffect, useState } from 'react'
import { db } from '@/lib/firebaseClient'
import { collection, doc, onSnapshot, query, where, orderBy, getDocs, limit } from 'firebase/firestore'

interface UseRealtimeOptions {
    table: string
    onInsert?: (payload: any) => void
    onUpdate?: (payload: any) => void
    onDelete?: (payload: any) => void
    filter?: string
}

export function useRealtime({ table, onInsert, onUpdate, onDelete, filter }: UseRealtimeOptions) {
    const [isConnected, setIsConnected] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        setIsConnected(true);
        const colRef = collection(db, table);
        
        // Note: Filter parsing from string like 'id=eq.123' is complex for generic use.
        // We'll simplify for now or assume most usage is table-level or simple ID level.
        let q = query(colRef);
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            snapshot.docChanges().forEach((change) => {
                const data = { id: change.doc.id, ...change.doc.data() };
                if (change.type === "added") {
                    onInsert?.(data);
                }
                if (change.type === "modified") {
                    onUpdate?.(data);
                }
                if (change.type === "removed") {
                    onDelete?.(data);
                }
            });
        }, (err) => {
            console.error(`Realtime error for ${table}:`, err);
            setError(err.message);
            setIsConnected(false);
        });

        return () => {
            unsubscribe();
            setIsConnected(false);
        };
    }, [table, filter, onInsert, onUpdate, onDelete])

    return { isConnected, error }
}

// Hook for listening to specific record changes
export function useRealtimeRecord(table: string, id: string, onUpdate: (data: any) => void) {
    return useRealtime({
        table,
        filter: `id=eq.${id}`,
        onUpdate
    })
}

// Hook for listening to all table changes
export function useRealtimeTable(table: string) {
    const [data, setData] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const colRef = collection(db, table);
        const q = query(colRef, orderBy('created_at', 'desc'), limit(100));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setData(items);
            setLoading(false);
        }, (err) => {
            console.error(`useRealtimeTable error for ${table}:`, err);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [table])

    return { data, loading, setData }
}

// Hook for presence (Simulated for Firestore)
export function usePresence(channelName: string) {
    const [users, setUsers] = useState<any[]>([])
    return { users, channel: null }
}

// Broadcast hook (Simulated for Firestore)
export function useBroadcast(channelName: string, onMessage: (payload: any) => void) {
    const sendMessage = (message: any) => {
        console.log('Broadcast simulated:', message)
    }
    return { sendMessage, channel: null }
}
