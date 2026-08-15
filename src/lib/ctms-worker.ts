import path from 'path';
import fs from 'fs';

// Khai báo kiểu cho Puppeteer
let puppeteer: any;
let chromium: any;

const isVercel = process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === 'production';

// ============ CONFIGURATION ============
const CONFIG = {
    MAX_WAIT_TIME: 30000, // 30 seconds
    RETRY_ATTEMPTS: 2,
    RETRY_DELAY: 2000, // 2 seconds
    MIN_ROWS_REQUIRED: 1,
};

// ============ VALIDATION HELPERS ============
function validateTableData(data: any): { valid: boolean; error?: string; data?: any } {
    if (!data) {
        return { valid: false, error: "No data returned from page" };
    }

    if (data.error) {
        return { valid: false, error: data.error };
    }

    const vehicleCount = Object.keys(data).filter(k => !k.startsWith('_')).length;

    // Debug logging
    console.log('🔍 Validation check:', {
        totalKeys: Object.keys(data).length,
        vehicleCount,
        allKeys: Object.keys(data),
        minRequired: CONFIG.MIN_ROWS_REQUIRED,
        dataPreview: JSON.stringify(data).substring(0, 500)
    });

    if (vehicleCount < CONFIG.MIN_ROWS_REQUIRED) {
        console.error('❌ Validation failed:', {
            vehicleCount,
            required: CONFIG.MIN_ROWS_REQUIRED,
            availableKeys: Object.keys(data)
        });
        return { valid: false, error: `Insufficient data: only ${vehicleCount} vehicles found (required: ${CONFIG.MIN_ROWS_REQUIRED})` };
    }

    console.log('✅ Validation passed:', vehicleCount, 'vehicles found');
    return { valid: true, data };
}

// ============ RETRY HELPER ============
async function retryOperation<T>(
    operation: () => Promise<T>,
    operationName: string,
    maxAttempts = CONFIG.RETRY_ATTEMPTS
): Promise<T> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            console.log(`🔄 ${operationName} - Attempt ${attempt}/${maxAttempts}...`);
            return await operation();
        } catch (error: any) {
            if (attempt === maxAttempts) {
                throw new Error(`${operationName} failed after ${maxAttempts} attempts: ${error.message}`);
            }
            console.log(`⚠️ Attempt ${attempt} failed, retrying in ${CONFIG.RETRY_DELAY}ms...`);
            await new Promise(r => setTimeout(r, CONFIG.RETRY_DELAY));
        }
    }
    throw new Error(`${operationName} failed unexpectedly`);
}

async function getBrowser() {
    if (isVercel) {
        puppeteer = require('puppeteer-core');
        chromium = require('@sparticuz/chromium');

        return await puppeteer.launch({
            args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
            defaultViewport: chromium.defaultViewport,
            executablePath: await chromium.executablePath(),
            headless: chromium.headless,
            userDataDir: '/tmp/.puppeteer_user_data'
        });
    } else {
        puppeteer = require('puppeteer');
        const chromePaths = [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
        ];
        const executablePath = chromePaths.find(p => fs.existsSync(p));

        // Headless mode: true (chạy ẩn) hoặc false (hiện browser để debug)
        // Set PUPPETEER_HEADLESS=false trong .env.local để debug
        const headlessMode = process.env.PUPPETEER_HEADLESS !== 'false';

        console.log(`🤖 Puppeteer mode: ${headlessMode ? 'HEADLESS (ẩn)' : 'DEBUG (hiện browser)'}`);

        return await puppeteer.launch({
            headless: headlessMode,
            executablePath: executablePath,
            userDataDir: path.resolve(process.cwd(), '.puppeteer_user_data'),
            defaultViewport: headlessMode ? { width: 1920, height: 1080 } : null,
            args: headlessMode
                ? ['--no-sandbox', '--disable-setuid-sandbox']
                : ['--start-maximized', '--no-sandbox']
        });
    }
}

const humanDelay = (min: number, max: number) =>
    new Promise(resolve => setTimeout(resolve, Math.floor(Math.random() * (max - min + 1)) + min));

export async function runCtmsBulkSync(
    customerCode: string,
    username: string,
    password: string,
    vehicleCodes: string[],
    startDate?: string,
    endDate?: string
) {
    const browser = await getBrowser();
    const logs: string[] = ["📊 VinCons CTMS Sync Worker V2 Started"];

    const log = (msg: string) => {
        console.log(msg);
        logs.push(msg);
    };

    try {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');

        // ============ LOGIN PHASE ============
        log("🔐 Đang kiểm tra phiên làm việc...");

        await retryOperation(async () => {
            await page.goto('https://www.ctms.vn/#vincons_daily_report.html', {
                waitUntil: 'networkidle2',
                timeout: CONFIG.MAX_WAIT_TIME
            });
        }, "Navigate to CTMS");

        // Wait for page to stabilize
        await page.waitForSelector('body', { timeout: 10000 });
        await humanDelay(2000, 3000);

        const isReportLoaded = await page.evaluate(() => {
            return !!document.querySelector('#select_date_range1_start_date') || !!document.querySelector('#q-filter-cars');
        }).catch(() => false);

        if (!isReportLoaded) {
            log("🛑 Chưa đăng nhập hoặc hết phiên. Đang đăng nhập...");

            await retryOperation(async () => {
                await page.waitForSelector('input:not([type="hidden"])', { timeout: 10000 });

                const inputs = await page.$$('input:not([type="hidden"])');
                if (inputs.length < 3) {
                    throw new Error("Login form incomplete");
                }

                // Clear and type credentials
                await inputs[0].click({ clickCount: 3 });
                await inputs[0].type(customerCode, { delay: 50 });

                await inputs[1].click({ clickCount: 3 });
                await inputs[1].type(username, { delay: 50 });

                await inputs[2].click({ clickCount: 3 });
                await inputs[2].type(password, { delay: 50 });
                await inputs[2].press('Enter');

                log("⏳ Chờ chuyển hướng sau đăng nhập...");
                await humanDelay(5000, 7000);
            }, "Login");
        } else {
            log("✨ PHÁT HIỆN COOKIE CŨ: ĐÃ ĐĂNG NHẬP!");
        }

        // ============ ENSURE ON REPORT PAGE ============
        const currentUrl = page.url();
        if (!currentUrl.includes('daily_report')) {
            log("🔄 Điều hướng lại tới trang báo cáo...");
            await page.goto('https://www.ctms.vn/#vincons_daily_report.html', { waitUntil: 'networkidle2' });
            await humanDelay(2000, 3000);
        }

        // Wait for report UI to be ready
        try {
            await page.waitForSelector('#q-filter-cars', { timeout: 15000 });
        } catch (e) {
            log("⚠️ Cảnh báo: Không thấy ô chọn xe, có thể trang tải chậm.");
        }

        // ============ DATE SELECTION ============
        if (startDate && endDate) {
            log(`📅 Chọn ngày: ${startDate} -> ${endDate}`);
            const formatDate = (iso: string) => iso.split('-').reverse().join('/');
            const s = formatDate(startDate);
            const e = formatDate(endDate);

            const dateInput = await page.$('#select_date_range1_start_date');
            if (dateInput) {
                await dateInput.click();

                // Wait for datepicker to appear
                await page.waitForSelector('.drp-selected-date', { timeout: 5000 }).catch(() => {
                    log("⚠️ Datepicker không xuất hiện");
                });

                await humanDelay(1000, 1500);

                await page.evaluate((start, end) => {
                    const sInput = document.querySelector('.drp-selected-date[data-index="start_date"]') as HTMLInputElement;
                    const eInput = document.querySelector('.drp-selected-date[data-index="end_date"]') as HTMLInputElement;
                    if (sInput) { sInput.value = start; sInput.dispatchEvent(new Event('change', { bubbles: true })); }
                    if (eInput) { eInput.value = end; eInput.dispatchEvent(new Event('change', { bubbles: true })); }
                    const applyBtn = document.querySelector('.applyBtn') as HTMLButtonElement;
                    if (applyBtn) applyBtn.click();
                }, s, e);

                await humanDelay(1500, 2000);
            }
        }

        // ============ VEHICLE SELECTION ============
        const carSelector = '#q-filter-cars';
        const searchInput = await page.$(carSelector);

        if (searchInput && vehicleCodes.length > 0) {
            for (const code of vehicleCodes) {
                log(`🚗 Đang chọn xe: ${code}`);

                // Clear search box
                await page.evaluate((sel) => {
                    const input = document.querySelector(sel) as HTMLInputElement;
                    if (input) {
                        input.value = '';
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                        input.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }, carSelector);

                await searchInput.type(code, { delay: 100 });
                await humanDelay(1500, 2000);

                // Select vehicle
                const selected = await page.evaluate((targetCode) => {
                    const target = targetCode.toUpperCase();
                    const labels = Array.from(document.querySelectorAll('.css-label.wrap_text'));
                    let best = null, bestScore = 0;

                    for (const label of labels) {
                        const txt = (label.textContent || '').toUpperCase();
                        let score = -1;

                        // PRIORITY 1: Starts with code + comma (exact: "XC0052,EUPVN")
                        if (txt.startsWith(target + ',')) {
                            score = 100;
                        }
                        // PRIORITY 2: Exact match ("XC0052")
                        else if (txt === target) {
                            score = 95;
                        }
                        // PRIORITY 3: Starts with code + space ("XC0052 EUP")
                        else if (txt.startsWith(target + ' ')) {
                            score = 90;
                        }
                        // PRIORITY 4: Starts with code + hyphen ("XC0052-...")
                        else if (txt.startsWith(target + '-')) {
                            score = 85;
                        }
                        // PRIORITY 5: Contains code with clear delimiter
                        else if (txt.includes(' ' + target + ',') || txt.includes(' ' + target + ' ')) {
                            // Reject if it's a plate number pattern (T-XC0052)
                            if (!txt.includes('T-' + target)) {
                                score = 70;
                            }
                        }

                        // REJECT: Unwanted patterns like "T-XC0052" (plate number, not vehicle code)
                        if (txt.includes('T-' + target) && !txt.startsWith(target)) {
                            score = -1;
                        }

                        if (score > bestScore) { bestScore = score; best = label; }
                    }

                    if (best) {
                        const matchedText = best.textContent || '';
                        const parent = best.closest('li') || best.parentElement;
                        const cb = (parent?.querySelector('input[type="checkbox"]') || best.querySelector('input')) as HTMLInputElement;
                        if (cb && !cb.checked) cb.click();
                        else (best as HTMLElement).click();
                        return { success: true, matched: matchedText, score: bestScore };
                    }
                    return { success: false };
                }, code);

                if (selected.success) {
                    log(`  ✅ Đã chọn: ${code} → "${selected.matched}" (score: ${selected.score})`);
                } else {
                    log(`  ⚠️ Không tìm thấy: ${code}`);
                }

                await humanDelay(800, 1200);
            }
        }

        await page.mouse.click(10, 10); // Blur dropdown
        await humanDelay(1500, 2500);

        // ============ DISABLE DETAIL REPORT ============
        log("📋 Đang tắt 'Hiển thị báo cáo chi tiết'...");
        const detailStatus = await page.evaluate(() => {
            const cb = document.querySelector('#show-detail') as HTMLInputElement;
            if (cb) {
                if (cb.checked) {
                    cb.click();
                    return 'unchecked';
                }
                return 'already_unchecked';
            }
            return 'not_found';
        });
        log(`  ✅ Checkbox status: ${detailStatus}`);
        await humanDelay(500, 800);

        // ============ SEARCH EXECUTION ============
        log("🔍 Bấm nút Tìm kiếm...");
        const clickResult = await page.evaluate(() => {
            // 1.🎯 Priority: data-tid="Query"
            const spanQuery = document.querySelector('span[data-tid="Query"]');
            if (spanQuery) {
                const parentBtn = spanQuery.closest('button') as HTMLButtonElement;
                if (parentBtn) {
                    parentBtn.click();
                    return "Clicked Button via span[data-tid='Query']";
                }
            }

            // 2. Try ID
            const btnID = document.querySelector('#btn_search') as HTMLButtonElement;
            if (btnID) {
                btnID.click();
                return "Clicked #btn_search";
            }

            // 3. Exact Text Match
            const btns = Array.from(document.querySelectorAll('button'));
            const searchBtn = btns.find(b => {
                const txt = (b.innerText || b.textContent || '').toUpperCase().trim();
                return txt.includes('TÌM KIẾM') || txt.includes('QUERY');
            });

            if (searchBtn) {
                searchBtn.click();
                return `Clicked Generic Button: ${searchBtn.innerText}`;
            }

            return "NOT_FOUND";
        });

        log(`  👉 Kết quả click: ${clickResult}`);
        if (clickResult === "NOT_FOUND") {
            log("  ⚠️ CẢNH BÁO: Không tìm thấy nút Tìm kiếm. Thử phím Enter...");
            await page.keyboard.press('Enter');
        }

        log("⏳ Đang đợi kết quả từ CTMS...");

        // Wait for table to appear with data
        try {
            await page.waitForFunction(() => {
                const table = document.querySelector('table');
                const rows = table?.querySelectorAll('tbody tr');
                return rows && rows.length > 0;
            }, { timeout: CONFIG.MAX_WAIT_TIME });
            log("✅ Bảng dữ liệu đã xuất hiện");
        } catch (e) {
            log("⚠️ Timeout chờ bảng dữ liệu, sẽ thử scrape dù sao");
        }

        await humanDelay(2500, 3500);

        // ============ DATA SCRAPING ============
        log("📊 Đang cào dữ liệu...");
        const result = await page.evaluate((targets) => {
            const data: any = {};
            const table = document.querySelector('table');

            if (!table) {
                return { error: "Table not found" };
            }

            // 1. Identify columns based on headers
            let colIndexPlate = -1;
            let colIndexTime = -1;

            const headers = Array.from(table.querySelectorAll('thead th'));
            headers.forEach((th, idx) => {
                const txt = ((th as HTMLElement).innerText || '').toUpperCase();
                if (txt.includes('BIỂN SỐ') || txt.includes('MÃ XE') || txt.includes('PLATE') || txt.includes('CAR')) colIndexPlate = idx;
                if (txt.includes('THỜI GIAN') || txt.includes('TIME') || txt.includes('HOẠT ĐỘNG') || txt.includes('WORKING')) colIndexTime = idx;
            });

            // Default indices if headers not found
            if (colIndexPlate === -1) colIndexPlate = 1;
            if (colIndexTime === -1) colIndexTime = 6;

            const rows = Array.from(table.querySelectorAll('tbody tr'));
            const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const targetNorms = targets.map(normalize);

            let matchedCount = 0;
            let debugRows: string[] = [];

            rows.forEach((row, idx) => {
                const isFilter = row.classList.contains('filter');
                const isHidden = (row as HTMLElement).style.display === 'none';
                if (isFilter || isHidden) return;

                const cells = Array.from(row.querySelectorAll('td')) as HTMLElement[];
                if (cells.length === 0) return;

                // Extraction logic
                let plate = '', time = '';
                const plateCell = row.querySelector('td[_field="Car_Number"]') as HTMLElement;
                const timeCell = row.querySelector('td[_field="WorkingTime"]') as HTMLElement;

                if (plateCell) plate = plateCell.innerText.trim();
                else if (cells[colIndexPlate]) plate = (cells[colIndexPlate] as HTMLElement).innerText.trim();

                if (timeCell) time = timeCell.innerText.trim();
                else if (cells[colIndexTime]) time = (cells[colIndexTime] as HTMLElement).innerText.trim();
                else {
                    // Fallback to last numeric cell
                    for (let i = cells.length - 1; i >= 0; i--) {
                        const txt = (cells[i] as HTMLElement).innerText.trim();
                        if (txt.includes(':') || (!isNaN(parseFloat(txt)) && txt.length < 10)) {
                            time = txt;
                            break;
                        }
                    }
                }

                // Matching logic
                let isMatch = false;
                let matchedTarget = '';

                if (plate) {
                    const normPlate = normalize(plate);
                    targets.forEach((target, i) => {
                        if (normPlate.includes(targetNorms[i]) || targetNorms[i].includes(normPlate)) {
                            isMatch = true;
                            matchedTarget = target;
                        }
                    });
                }

                // Last resort: scan all cells for the code
                if (!isMatch) {
                    cells.forEach(cell => {
                        const cellText = normalize((cell as HTMLElement).innerText);
                        targets.forEach((target, i) => {
                            if (cellText === targetNorms[i]) {
                                isMatch = true;
                                matchedTarget = target;
                            }
                        });
                    });
                }

                if (isMatch && matchedTarget) {
                    data[matchedTarget] = {
                        vehicleCode: matchedTarget,
                        originalPlate: plate,
                        workingTime: time || '0',
                        success: true,
                        data: [{ TotalTime: time || '0' }]
                    };
                    matchedCount++;
                }

                if (idx < 5) {
                    debugRows.push(`Row ${idx}: Plate=[${plate}] Time=[${time}] Cells=${cells.length} Match=${isMatch}`);
                }
            });

            data['_matched_count'] = matchedCount;
            data['_total_rows'] = rows.length;
            data['_debug_rows'] = debugRows;
            data['_debug_headers'] = headers.map(h => (h as HTMLElement).innerText).join('|');

            return data;
        }, vehicleCodes);

        // ============ VALIDATION ============
        const validation = validateTableData(result);

        if (!validation.valid) {
            log(`❌ Validation failed: ${validation.error}`);
            log(`📊 Debug Headers: ${result._debug_headers}`);
            log(`📋 Debug Rows:\n${result._debug_rows?.join('\n')}`);

            return {
                success: false,
                error: validation.error,
                results: result,
                logs: logs.join('\n')
            };
        }

        log(`✅ Thành công! Tìm thấy ${result._matched_count || 0}/${vehicleCodes.length} xe`);

        // Clean up debug fields
        delete result._matched_count;
        delete result._total_rows;
        delete result._debug_rows;
        delete result._debug_headers;

        return {
            success: true,
            results: result,
            logs: logs.join('\n')
        };

    } catch (e: any) {
        log(`❌ Lỗi Worker: ${e.message}`);

        // Take screenshot on error
        try {
            const pages = await browser.pages();
            if (pages.length > 0) {
                const errorPath = isVercel ? '/tmp/ctms_error.png' : 'public/debug-ctms/worker_error.png';
                const fullPath = isVercel ? errorPath : path.join(process.cwd(), errorPath);

                if (!isVercel) {
                    const dir = path.dirname(fullPath);
                    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                }

                await pages[0].screenshot({ path: fullPath, fullPage: true });
                log(`📸 Screenshot saved: ${fullPath}`);
            }
        } catch (screenshotError) {
            // Silent fail
        }

        return {
            success: false,
            error: e.message,
            logs: logs.join('\n')
        };
    } finally {
        await browser.close();
    }
}
