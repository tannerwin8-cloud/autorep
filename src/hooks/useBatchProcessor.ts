import { useState, useCallback } from 'react';

interface BatchProcessorOptions<T, R> {
    batchSize: number;
    delayBetweenBatches?: number;
    onProgress?: (current: number, total: number) => void;
    onBatchComplete?: (batchIndex: number, results: R[]) => void;
}

interface BatchProcessorResult<R> {
    results: R[];
    errors: Array<{ index: number; error: any }>;
    totalProcessed: number;
}

export function useBatchProcessor<T, R>() {
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0 });

    const processBatch = useCallback(
        async (
            items: T[],
            processor: (item: T, index: number) => Promise<R>,
            options: BatchProcessorOptions<T, R>
        ): Promise<BatchProcessorResult<R>> => {
            const {
                batchSize,
                delayBetweenBatches = 1000,
                onProgress,
                onBatchComplete
            } = options;

            setIsProcessing(true);
            setProgress({ current: 0, total: items.length });

            const results: R[] = [];
            const errors: Array<{ index: number; error: any }> = [];

            try {
                // Chia thành batches
                for (let i = 0; i < items.length; i += batchSize) {
                    const batch = items.slice(i, i + batchSize);
                    const batchIndex = Math.floor(i / batchSize);

                    // Process batch in parallel
                    const batchPromises = batch.map((item, idx) =>
                        processor(item, i + idx)
                            .then(result => ({ success: true, result, index: i + idx } as { success: boolean, result?: R, error?: any, index: number }))
                            .catch(error => ({ success: false, error, index: i + idx } as { success: boolean, result?: R, error?: any, index: number }))
                    );

                    const batchResults = await Promise.all(batchPromises);

                    // Collect results and errors
                    batchResults.forEach(r => {
                        if (r.success && r.result !== undefined) {
                            results.push(r.result);
                        } else {
                            errors.push({ index: r.index, error: r.error });
                        }
                    });

                    // Update progress
                    const currentProgress = Math.min(i + batchSize, items.length);
                    setProgress({ current: currentProgress, total: items.length });
                    onProgress?.(currentProgress, items.length);
                    onBatchComplete?.(batchIndex, results);

                    // Delay between batches (except last one)
                    if (i + batchSize < items.length) {
                        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
                    }
                }

                return {
                    results,
                    errors,
                    totalProcessed: results.length
                };
            } finally {
                setIsProcessing(false);
                setProgress({ current: 0, total: 0 });
            }
        },
        []
    );

    return {
        processBatch,
        isProcessing,
        progress
    };
}
