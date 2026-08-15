const isVercel = process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === 'production';
let puppeteerModule;
let chromium;

try {
    if (isVercel) {
        puppeteerModule = require('puppeteer-core');
        chromium = require('@sparticuz/chromium');
    } else {
        puppeteerModule = require('puppeteer');
    }
} catch (e) {
    puppeteerModule = require('puppeteer');
}

// Lấy tham số từ dòng lệnh
const [, , companyCode, username, password] = process.argv;

if (!companyCode || !username || !password) {
    console.error(JSON.stringify({ error: "Thiếu thông tin đăng nhập: Company, User, Pass" }));
    process.exit(1);
}

// ============ CONFIGURATION ============
const CONFIG = {
    MAX_WAIT_TIME: 30000, // 30 seconds
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 2000, // 2 seconds
    DATA_WAIT_INTERVAL: 1000, // 1 second
    MIN_VEHICLES_REQUIRED: 1, // Minimum vehicles to consider valid data
};

// ============ VALIDATION HELPERS ============
function validateVehicleData(data) {
    if (!data) return { valid: false, error: "No data received" };

    if (!Array.isArray(data)) {
        return { valid: false, error: "Data is not an array" };
    }

    if (data.length < CONFIG.MIN_VEHICLES_REQUIRED) {
        return { valid: false, error: `Insufficient data: only ${data.length} vehicles found` };
    }

    // Validate each vehicle has required fields
    const invalidVehicles = data.filter(v => !v.Plate && !v.VehicleID);
    if (invalidVehicles.length > 0) {
        return { valid: false, error: `${invalidVehicles.length} vehicles missing required fields` };
    }

    return { valid: true, data };
}

function isValidApiResponse(url, text) {
    // More specific API endpoint detection
    const validEndpoints = [
        '/GetVehicleList',
        '/GetLiveData',
        '/MonitorData',
        '/VehicleStatus',
        'SOAP/GetVehicles'
    ];

    const hasValidEndpoint = validEndpoints.some(endpoint => url.includes(endpoint));
    const hasVehicleData = text.includes('"Plate"') && text.includes('"VehicleID"');

    return hasValidEndpoint || hasVehicleData;
}

// ============ RETRY HELPER ============
async function retryOperation(operation, maxAttempts = CONFIG.RETRY_ATTEMPTS) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            console.log(`🔄 Attempt ${attempt}/${maxAttempts}...`);
            return await operation();
        } catch (error) {
            if (attempt === maxAttempts) {
                throw new Error(`Failed after ${maxAttempts} attempts: ${error.message}`);
            }
            console.log(`⚠️ Attempt ${attempt} failed, retrying in ${CONFIG.RETRY_DELAY}ms...`);
            await new Promise(r => setTimeout(r, CONFIG.RETRY_DELAY));
        }
    }
}

// ============ MAIN EXECUTION ============
(async () => {
    const fs = require('fs');
    const path = require('path');

    let launchOptions = {};

    if (isVercel) {
        launchOptions = {
            args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
            defaultViewport: chromium.defaultViewport,
            executablePath: await chromium.executablePath(),
            headless: chromium.headless,
        };
    } else {
        const chromePaths = [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
        ];
        const executablePath = chromePaths.find(p => fs.existsSync(p));

        launchOptions = {
            headless: true,
            executablePath: executablePath,
            defaultViewport: null,
            args: ['--start-maximized', '--no-sandbox', '--disable-setuid-sandbox']
        };
    }

    const browser = await puppeteerModule.launch(launchOptions);

    try {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        let capturedData = null;
        let dataValidation = null;

        // Setup network interception with improved filtering
        page.on('response', async (response) => {
            const url = response.url();

            try {
                const contentType = response.headers()['content-type'];
                if (!contentType || (!contentType.includes('application/json') && !contentType.includes('text/plain'))) {
                    return;
                }

                const text = await response.text();

                // Use improved validation
                if (!isValidApiResponse(url, text)) {
                    return;
                }

                console.log("🎯 Detected potential vehicle data API: ", url);

                try {
                    const json = JSON.parse(text);
                    const list = json.result || json.data || json.Vehicles || json;

                    const validation = validateVehicleData(list);

                    if (validation.valid) {
                        capturedData = validation.data;
                        dataValidation = validation;
                        console.log(`🔥 CAPTURED ${capturedData.length} VEHICLES!`);
                    } else {
                        console.log(`⚠️ Invalid data: ${validation.error}`);
                    }
                } catch (parseError) {
                    console.log(`⚠️ JSON parse error: ${parseError.message}`);
                }
            } catch (err) {
                // Silent fail for network errors
            }
        });

        // Login with retry logic
        await retryOperation(async () => {
            console.log("⏳ Accessing ctms.vn...");
            await page.goto('https://www.ctms.vn/#elogin.html', {
                waitUntil: 'networkidle0',
                timeout: CONFIG.MAX_WAIT_TIME
            });

            // Wait for login form
            await page.waitForSelector('input:not([type="hidden"])', {
                timeout: 10000
            });

            const inputs = await page.$$('input:not([type="hidden"])');
            if (inputs.length < 3) {
                throw new Error("Login form not found or incomplete");
            }

            // Clear and type credentials
            await inputs[0].click({ clickCount: 3 });
            await inputs[0].type(companyCode, { delay: 50 });

            await inputs[1].click({ clickCount: 3 });
            await inputs[1].type(username, { delay: 50 });

            await inputs[2].click({ clickCount: 3 });
            await inputs[2].type(password, { delay: 50 });
            await inputs[2].press('Enter');

            console.log("🔐 Login submitted...");
        });

        // Wait for data with timeout
        console.log("⏳ Waiting for vehicle data...");
        const startTime = Date.now();
        let lastUrl = page.url();

        while (!capturedData && (Date.now() - startTime) < CONFIG.MAX_WAIT_TIME) {
            await new Promise(r => setTimeout(r, CONFIG.DATA_WAIT_INTERVAL));

            const currentUrl = page.url();

            // Detect successful login (URL change)
            if (currentUrl !== lastUrl && (currentUrl.includes('main') || currentUrl.includes('home') || currentUrl.includes('#'))) {
                console.log("🖱️ Login successful, activating monitor...");
                lastUrl = currentUrl;

                // Try to activate monitor view
                try {
                    const monitorBtn = await page.$('a[href*="monitor"], div[title="Giám sát"], button[data-action="monitor"]');
                    if (monitorBtn) {
                        await monitorBtn.click();
                        await new Promise(r => setTimeout(r, 3000));
                    }
                } catch (e) {
                    console.log("⚠️ Could not click monitor button, data may load automatically");
                }
            }
        }

        // Final validation
        if (capturedData && dataValidation && dataValidation.valid) {
            console.log("✅ SUCCESS! Data validated.");
            console.log("___DATA_START___");
            console.log(JSON.stringify(capturedData));
            console.log("___DATA_END___");
        } else {
            // Take screenshot for debugging
            const screenshotPath = isVercel ? '/tmp/error.png' : 'public/debug-ctms/error.png';
            const fullPath = isVercel ? screenshotPath : path.join(process.cwd(), screenshotPath);

            if (!isVercel) {
                const dir = path.dirname(fullPath);
                if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            }

            await page.screenshot({ path: fullPath, fullPage: true });
            console.log(`📸 Screenshot saved: ${fullPath}`);

            const errorMsg = dataValidation ? dataValidation.error : "Timeout waiting for data";
            throw new Error(`Data capture failed: ${errorMsg}`);
        }

    } catch (error) {
        // Emergency screenshot on crash
        try {
            const pages = await browser.pages();
            if (pages.length > 0) {
                const crashPath = isVercel ? '/tmp/crash.png' : 'public/debug-ctms/crash.png';
                const fullCrashPath = isVercel ? crashPath : path.join(process.cwd(), crashPath);

                if (!isVercel) {
                    const dir = path.dirname(fullCrashPath);
                    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                }

                await pages[0].screenshot({ path: fullCrashPath, fullPage: true });
                console.log(`📸 Crash screenshot saved: ${fullCrashPath}`);
            }
        } catch (e) {
            // Silent fail
        }

        console.error(JSON.stringify({
            error: error.message,
            timestamp: new Date().toISOString()
        }));
        process.exit(1);
    } finally {
        await browser.close();
    }
})();
