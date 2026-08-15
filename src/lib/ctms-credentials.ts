/**
 * Secure credential storage utility for CTMS
 * Uses base64 encoding for basic obfuscation (not encryption)
 * For production, consider using encrypted storage
 */

const STORAGE_KEYS = {
    USER: 'ctms_u',
    PASS: 'ctms_p',
    CODE: 'ctms_c',
    REMEMBER: 'ctms_r'
} as const;

// Simple obfuscation (NOT encryption - just prevents casual viewing)
const encode = (str: string): string => {
    try {
        return btoa(encodeURIComponent(str));
    } catch {
        return str;
    }
};

const decode = (str: string): string => {
    try {
        return decodeURIComponent(atob(str));
    } catch {
        return str;
    }
};

export const ctmsCredentials = {
    /**
     * Save credentials to localStorage with obfuscation
     */
    save: (username: string, password: string, customerCode: string, remember: boolean = true) => {
        if (typeof window === 'undefined') return;

        try {
            if (remember) {
                localStorage.setItem(STORAGE_KEYS.USER, encode(username));
                localStorage.setItem(STORAGE_KEYS.PASS, encode(password));
                localStorage.setItem(STORAGE_KEYS.CODE, encode(customerCode));
                localStorage.setItem(STORAGE_KEYS.REMEMBER, 'true');
            } else {
                // Clear if not remembering
                ctmsCredentials.clear();
            }
        } catch (error) {
            console.error('Failed to save credentials:', error);
        }
    },

    /**
     * Load credentials from localStorage
     */
    load: (): { username: string; password: string; customerCode: string; remember: boolean } => {
        if (typeof window === 'undefined') {
            return { username: '', password: '', customerCode: 'VINCONS', remember: false };
        }

        try {
            const remember = localStorage.getItem(STORAGE_KEYS.REMEMBER) === 'true';

            if (!remember) {
                return { username: '', password: '', customerCode: 'VINCONS', remember: false };
            }

            const username = decode(localStorage.getItem(STORAGE_KEYS.USER) || '');
            const password = decode(localStorage.getItem(STORAGE_KEYS.PASS) || '');
            const customerCode = decode(localStorage.getItem(STORAGE_KEYS.CODE) || 'VINCONS');

            return { username, password, customerCode, remember };
        } catch (error) {
            console.error('Failed to load credentials:', error);
            return { username: '', password: '', customerCode: 'VINCONS', remember: false };
        }
    },

    /**
     * Clear all credentials from localStorage
     */
    clear: () => {
        if (typeof window === 'undefined') return;

        try {
            localStorage.removeItem(STORAGE_KEYS.USER);
            localStorage.removeItem(STORAGE_KEYS.PASS);
            localStorage.removeItem(STORAGE_KEYS.CODE);
            localStorage.removeItem(STORAGE_KEYS.REMEMBER);
        } catch (error) {
            console.error('Failed to clear credentials:', error);
        }
    },

    /**
     * Check if credentials are saved
     */
    hasSaved: (): boolean => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem(STORAGE_KEYS.REMEMBER) === 'true';
    }
};
