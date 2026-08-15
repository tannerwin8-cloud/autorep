type LogLevel = 'info' | 'warn' | 'error' | 'debug';

class Logger {
    private isProd = process.env.NODE_ENV === 'production';

    private log(level: LogLevel, message: string, context?: any) {
        if (this.isProd && level === 'debug') return;

        const timestamp = new Date().toISOString();
        const prefix = `[${timestamp}] [${level.toUpperCase()}]`;

        // Safe serialization for Error objects which normally stringify to {}
        const safeContext = context ? JSON.stringify(context, (key, value) => {
            if (value instanceof Error) {
                return {
                    name: value.name,
                    message: value.message,
                    stack: value.stack,
                    // @ts-ignore
                    code: value.code,
                    // @ts-ignore
                    details: value.details
                };
            }
            return value;
        }, 2) : '';

        const logMsg = `${prefix} ${message} ${safeContext}`;

        switch (level) {
            case 'info':
                console.log(logMsg);
                break;
            case 'warn':
                console.warn(logMsg);
                break;
            case 'error':
                console.error(logMsg);
                break;
            case 'debug':
                console.debug(logMsg);
                break;
        }
    }

    info(message: string, context?: any) { this.log('info', message, context); }
    warn(message: string, context?: any) { this.log('warn', message, context); }
    error(message: string, context?: any) { this.log('error', message, context); }
    debug(message: string, context?: any) { this.log('debug', message, context); }
}

export const logger = new Logger();
