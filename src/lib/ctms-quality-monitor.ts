/**
 * CTMS Data Quality Monitoring & Metrics
 * Tracks sync success rates and data quality
 */

export interface SyncMetric {
    vehicleCode: string;
    timestamp: Date;
    success: boolean;
    hoursReported: number;
    error?: string;
}

export interface QualityReport {
    totalSyncs: number;
    successRate: number;
    averageHours: number;
    suspiciousData: Array<{
        vehicleCode: string;
        reason: string;
        value: any;
    }>;
    recommendations: string[];
}

class CTMSDataQualityMonitor {
    private metrics: SyncMetric[] = [];
    private readonly MAX_METRICS = 1000; // Keep last 1000 syncs

    /**
     * Record a sync attempt
     */
    recordSync(metric: SyncMetric) {
        this.metrics.push(metric);

        // Keep only recent metrics
        if (this.metrics.length > this.MAX_METRICS) {
            this.metrics = this.metrics.slice(-this.MAX_METRICS);
        }

        // Persist to localStorage (client-side only)
        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem('ctms_metrics', JSON.stringify(this.metrics.slice(-100)));
            } catch {
                // Ignore storage errors
            }
        }
    }

    /**
     * Get success rate for a specific vehicle
     */
    getVehicleSuccessRate(vehicleCode: string): number {
        const vehicleMetrics = this.metrics.filter(m => m.vehicleCode === vehicleCode);
        if (vehicleMetrics.length === 0) return 0;

        const successful = vehicleMetrics.filter(m => m.success).length;
        return (successful / vehicleMetrics.length) * 100;
    }

    /**
     * Detect suspicious data patterns
     */
    detectAnomalies(vehicleCode: string, hours: number): string[] {
        const issues: string[] = [];

        // Check 1: Zero hours
        if (hours === 0) {
            issues.push('Báo cáo 0 giờ - có thể xe không hoạt động hoặc lỗi GPS');
        }

        // Check 2: Unrealistically high hours
        if (hours > 24) {
            issues.push(`Giờ máy quá cao (${hours}h/ngày) - kiểm tra lại dữ liệu`);
        }

        // Check 3: Compared to historical average
        const vehicleMetrics = this.metrics
            .filter(m => m.vehicleCode === vehicleCode && m.success && m.hoursReported > 0)
            .slice(-30); // Last 30 syncs

        if (vehicleMetrics.length >= 5) {
            const avg = vehicleMetrics.reduce((sum, m) => sum + m.hoursReported, 0) / vehicleMetrics.length;
            const deviation = Math.abs(hours - avg) / avg;

            if (deviation > 0.5) { // 50% deviation
                issues.push(`Khác biệt ${Math.round(deviation * 100)}% so với trung bình (${avg.toFixed(1)}h)`);
            }
        }

        return issues;
    }

    /**
     * Generate quality report
     */
    generateReport(timeframeHours: number = 24): QualityReport {
        const cutoff = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
        const recentMetrics = this.metrics.filter(m => m.timestamp >= cutoff);

        const totalSyncs = recentMetrics.length;
        const successful = recentMetrics.filter(m => m.success).length;
        const successRate = totalSyncs > 0 ? (successful / totalSyncs) * 100 : 0;

        const successfulHours = recentMetrics
            .filter(m => m.success && m.hoursReported > 0)
            .map(m => m.hoursReported);

        const averageHours = successfulHours.length > 0
            ? successfulHours.reduce((a, b) => a + b, 0) / successfulHours.length
            : 0;

        // Detect suspicious data
        const suspiciousData = recentMetrics
            .filter(m => {
                const anomalies = this.detectAnomalies(m.vehicleCode, m.hoursReported);
                return anomalies.length > 0;
            })
            .map(m => ({
                vehicleCode: m.vehicleCode,
                reason: this.detectAnomalies(m.vehicleCode, m.hoursReported).join(', '),
                value: m.hoursReported
            }));

        // Generate recommendations
        const recommendations: string[] = [];
        if (successRate < 80) {
            recommendations.push('⚠️ Tỷ lệ thành công thấp - kiểm tra kết nối hoặc credentials');
        }
        if (suspiciousData.length > totalSyncs * 0.2) {
            recommendations.push('⚠️ Nhiều dữ liệu bất thường - cần kiểm tra thiết bị GPS');
        }
        if (averageHours < 1) {
            recommendations.push('ℹ️ Giờ máy trung bình thấp - xe có thể ít hoạt động');
        }

        return {
            totalSyncs,
            successRate,
            averageHours,
            suspiciousData,
            recommendations
        };
    }

    /**
     * Load metrics from localStorage
     */
    loadFromStorage() {
        if (typeof window !== 'undefined') {
            try {
                const stored = localStorage.getItem('ctms_metrics');
                if (stored) {
                    this.metrics = JSON.parse(stored).map((m: any) => ({
                        ...m,
                        timestamp: new Date(m.timestamp)
                    }));
                }
            } catch {
                // Ignore parse errors
            }
        }
    }

    /**
     * Clear all metrics
     */
    clear() {
        this.metrics = [];
        if (typeof window !== 'undefined') {
            localStorage.removeItem('ctms_metrics');
        }
    }
}

// Singleton instance
export const qualityMonitor = new CTMSDataQualityMonitor();

// Load metrics on initialization (client-side only)
if (typeof window !== 'undefined') {
    qualityMonitor.loadFromStorage();
}
