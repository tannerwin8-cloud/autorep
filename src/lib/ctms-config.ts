/**
 * CTMS Website Selectors Configuration
 * Centralized location for all CSS selectors used in Puppeteer automation
 * 
 * 🔧 MAINTENANCE: Update these selectors if CTMS website structure changes
 * 📅 Last verified: 2026-02-08
 * 🌐 Target URL: https://www.ctms.vn
 */

export const CTMS_SELECTORS = {
    // ===== LOGIN PAGE =====
    login: {
        customerCodeInput: 'input:not([type="hidden"]):nth-of-type(1)',
        usernameInput: 'input:not([type="hidden"]):nth-of-type(2)',
        passwordInput: 'input:not([type="hidden"]):nth-of-type(3)',
        submitButton: 'button[type="submit"]',
    },

    // ===== DAILY REPORT PAGE =====
    report: {
        // Vehicle selection
        vehicleSearchInput: '#q-filter-cars',
        vehicleCheckboxLabel: '.css-label.wrap_text',
        vehicleCheckbox: 'input[type="checkbox"]',

        // Date picker
        dateRangeInput: '#select_date_range1_start_date',
        datePickerStartInput: '.drp-selected-date[data-index="start_date"]',
        datePickerEndInput: '.drp-selected-date[data-index="end_date"]',
        datePickerApplyBtn: '.applyBtn',

        // Filters
        showDetailCheckbox: '#show-detail',

        // Actions
        searchButton: 'span[data-tid="Query"]',
        searchButtonFallback: '#btn_search, .btn-search',

        // Results table
        dataTable: 'table',
        tableRows: 'tbody tr',
        plateNumberCell: 'td[_field="Car_Number"]',
        workingTimeCell: 'td[_field="WorkingTime"]',
    },

    // ===== GENERAL =====
    general: {
        body: 'body',
        loadingIndicator: '.loading, .spinner',
    }
} as const;

/**
 * CTMS Configuration Constants
 */
export const CTMS_CONFIG = {
    baseUrl: 'https://www.ctms.vn',
    reportUrl: 'https://www.ctms.vn/#vincons_daily_report.html',

    timeouts: {
        navigation: 30000,      // 30s for page navigation
        element: 10000,         // 10s for element to appear
        datepicker: 5000,       // 5s for datepicker
        tableLoad: 30000,       // 30s for table data
    },

    delays: {
        afterLogin: [5000, 7000],           // Wait after login
        afterVehicleSelect: [800, 1200],    // Wait after selecting a vehicle
        afterDateSelect: [1500, 2000],      // Wait after setting date
        afterSearch: [2000, 3000],          // Wait after clicking search
        humanTyping: 50,                    // Delay between keystrokes
    },

    limits: {
        maxVehiclesPerBatch: 10,    // Maximum vehicles to process in one request
        maxRetryAttempts: 2,        // Number of retry attempts for failed operations
        minRowsRequired: 1,         // Minimum data rows to consider valid
    }
} as const;

/**
 * Helper to get selector with fallback
 */
export function getSelectorWithFallback(primary: string, fallback: string): string {
    return `${primary}, ${fallback}`;
}

/**
 * Validate if selectors are still working
 * Run this periodically to check if CTMS website structure changed
 */
export async function validateSelectors(page: any): Promise<{
    valid: boolean;
    missingSelectors: string[];
}> {
    const criticalSelectors = [
        CTMS_SELECTORS.report.vehicleSearchInput,
        CTMS_SELECTORS.report.dateRangeInput,
        CTMS_SELECTORS.report.dataTable,
    ];

    const missingSelectors: string[] = [];

    for (const selector of criticalSelectors) {
        const exists = await page.$(selector).catch(() => null);
        if (!exists) {
            missingSelectors.push(selector);
        }
    }

    return {
        valid: missingSelectors.length === 0,
        missingSelectors
    };
}
