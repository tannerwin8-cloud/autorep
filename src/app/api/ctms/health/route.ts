import { NextResponse } from 'next/server';
import { existsSync } from 'fs';
import { resolve } from 'path';

/**
 * Health check endpoint for CTMS integration
 * Tests basic connectivity without running full sync
 */
export async function GET() {
    try {
        const startTime = Date.now();

        // Test 1: Check if CTMS website is reachable
        const ctmsReachable = await fetch('https://www.ctms.vn', {
            method: 'HEAD',
            signal: AbortSignal.timeout(5000) // 5s timeout
        })
            .then(res => res.ok)
            .catch(() => false);

        const responseTime = Date.now() - startTime;

        // Test 2: Check Puppeteer availability
        let puppeteerAvailable = false;
        try {
            const isVercel = process.env.VERCEL || process.env.VERCEL_ENV;
            if (isVercel) {
                // Check if chromium layer exists using dynamic import
                try {
                    await import('@sparticuz/chromium');
                    puppeteerAvailable = true;
                } catch {
                    puppeteerAvailable = false;
                }
            } else {
                // Check if local Chrome exists
                const chromePaths = [
                    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
                    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
                ];
                puppeteerAvailable = chromePaths.some(p => existsSync(p));
            }
        } catch {
            puppeteerAvailable = false;
        }

        const health = {
            status: ctmsReachable && puppeteerAvailable ? 'healthy' : 'degraded',
            timestamp: new Date().toISOString(),
            checks: {
                ctms_reachable: ctmsReachable,
                puppeteer_available: puppeteerAvailable,
                response_time_ms: responseTime
            },
            environment: process.env.VERCEL ? 'production' : 'development'
        };

        return NextResponse.json(health, {
            status: health.status === 'healthy' ? 200 : 503
        });

    } catch (error: any) {
        return NextResponse.json({
            status: 'unhealthy',
            timestamp: new Date().toISOString(),
            error: error.message,
            checks: {
                ctms_reachable: false,
                puppeteer_available: false,
                response_time_ms: -1
            }
        }, { status: 503 });
    }
}
