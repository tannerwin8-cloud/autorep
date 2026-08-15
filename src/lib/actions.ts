'use server'

import { revalidatePath, revalidateTag } from 'next/cache'

/**
 * Revalidates a specific path or tag
 * This is used to clear Next.js server-side cache after mutations
 */
export async function refreshPath(path: string, type: 'page' | 'layout' = 'page') {
    try {
        revalidatePath(path, type)
        return { success: true }
    } catch (error) {
        console.error('Revalidation error:', error)
        return { success: false, error }
    }
}

/**
 * Targeted revalidation helpers to avoid clearing the entire app cache
 */
export async function refreshRepairs() {
    return refreshPath('/repairs')
}

export async function refreshVehicles() {
    return refreshPath('/vehicles')
}

export async function refreshProjects() {
    return refreshPath('/settings/projects')
}

/**
 * Revalidates by tag (Recommended for fine-grained control)
 */
export async function refreshTag(tag: string) {
    try {
        revalidateTag(tag, undefined as any)
        return { success: true }
    } catch (error) {
        console.error('Revalidation tag error:', error)
        return { success: false, error }
    }
}
