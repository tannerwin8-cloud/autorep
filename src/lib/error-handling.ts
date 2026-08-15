export enum ErrorCode {
    NOT_FOUND = 'NOT_FOUND',
    UNAUTHORIZED = 'UNAUTHORIZED',
    FORBIDDEN = 'FORBIDDEN',
    VALIDATION_ERROR = 'VALIDATION_ERROR',
    DATABASE_ERROR = 'DATABASE_ERROR',
    NETWORK_ERROR = 'NETWORK_ERROR',
    UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class AppError extends Error {
    public code: ErrorCode;
    public details?: any;

    constructor(message: string, code: ErrorCode = ErrorCode.UNKNOWN_ERROR, details?: any) {
        super(message);
        this.code = code;
        this.details = details;
        this.name = 'AppError';
    }

    static fromSupabase(error: any): AppError {
        // Map Supabase errors to AppErrors
        if (error.code === 'PGRST116') return new AppError('Không tìm thấy dữ liệu', ErrorCode.NOT_FOUND);
        if (error.status === 401) return new AppError('Chưa đăng nhập', ErrorCode.UNAUTHORIZED);
        if (error.status === 403) return new AppError('Không có quyền truy cập', ErrorCode.FORBIDDEN);

        return new AppError(
            error.message || 'Lỗi cơ sở dữ liệu',
            ErrorCode.DATABASE_ERROR,
            error
        );
    }
}

export type Result<T> = {
    data: T | null;
    error: AppError | null;
    meta?: any;
};

export function createSuccess<T>(data: T, meta?: any): Result<T> {
    return { data, error: null, meta };
}

export function createError<T>(message: string, code?: ErrorCode, details?: any): Result<T> {
    return { data: null, error: new AppError(message, code, details) };
}

export function handleServiceError<T>(error: any): Result<T> {
    // Log detailed error information
    try {
        console.error('[Service Error]:', error ? JSON.stringify(error, Object.getOwnPropertyNames(error), 2) : 'Unknown Error');
    } catch (e) {
        console.error('[Service Error] (Log Failed):', error);
    }
    if (error instanceof AppError) return { data: null, error };
    return { data: null, error: AppError.fromSupabase(error) };
}
