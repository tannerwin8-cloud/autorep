'use server'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY; // SECURITY FIX: Removed NEXT_PUBLIC_ to prevent client leak
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

export async function searchDocumentsWithGemini(query: string) {

    // --- OPTION 1: DEEPSEEK API (Priority 1 - Intelligence) ---
    if (DEEPSEEK_API_KEY) {
        try {
            const prompt = `
            Role: Heavy Equipment Chief Mechanic (Expert in Sany, Howo, XCMG).
            User Query: "${query}"
            Task:
            1. Identify potential technical root causes (e.g., specific sensors, hydraulic pressure, ECU).
            2. Suggest 2-3 immediate inspection points.
            3. List 5 precise search keywords for finding Schematics/Manuals.
            
            Output JSON: { 
                "reasoning": "Direct technical advice in Vietnamese (max 20 words).", 
                "solution_steps": ["Step 1: Check...", "Step 2: Replace..."],
                "keywords": ["k1", "k2"] 
            }
            `;

            const response = await fetch('https://api.deepseek.com/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
                },
                body: JSON.stringify({
                    model: "deepseek-chat",
                    messages: [{ role: "user", content: prompt }],
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) throw new Error(`DeepSeek Error ${response.status}`);
            const data = await response.json();
            return JSON.parse(data.choices[0].message.content);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("DeepSeek Failed:", error);
            // Fall through to other providers or return error
            return { reasoning: `Lỗi DeepSeek (${errorMessage}).`, keywords: [query] };
        }
    }

    // --- OPTION 2: GROQ API (Priority 2 - Speed / Free Beta) ---
    if (GROQ_API_KEY) {
        try {
            const prompt = `
            Role: Heavy Equipment Chief Mechanic.
            User Query: "${query}"
            Task: Provide brief technical diagnosis & listing 5 keywords for finding manuals.
            
            Output JSON: { 
                "reasoning": "Direct technical directive in Vietnamese.", 
                "solution_steps": ["Step 1 (Vietnamese)", "Step 2", "Step 3"],
                "keywords": ["k1", "k2"] 
            }
            `;

            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${GROQ_API_KEY}`
                },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile",
                    messages: [{ role: "user", content: prompt }],
                    response_format: { type: "json_object" }
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Groq Error ${response.status}: ${errText}`);
            }

            const data = await response.json();
            return JSON.parse(data.choices[0].message.content);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Groq Failed:", error);
            return { reasoning: `Lỗi Groq (${errorMessage}).`, keywords: [query] };
        }
    }

    // --- OPTION 3: GOOGLE GEMINI API (Fallback/Default) ---
    if (GEMINI_API_KEY) {
        try {
            const prompt = `
            Role: Expert Mechanic.
            User Query: "${query}"
            Output JSON: { 
                "reasoning": "Technical diagnosis in Vietnamese.", 
                "solution_steps": ["Step 1 (Vietnamese)", "Step 2", "Step 3"],
                "keywords": ["tag1", "tag2"] 
            }
            `;

            // Use 'gemini-pro' -> The reliable Free Tier model
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Gemini Error ${response.status}: ${errText}`);
            }

            const data = await response.json();
            if (!data.candidates?.length) throw new Error("No Gemini candidates");

            const text = data.candidates[0].content.parts[0].text.replace(/^```json\n|\n```$/g, '').trim();
            return JSON.parse(text);

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            console.error("Gemini Failed:", error);
            return {
                reasoning: `Lỗi kết nối Gemini: ${errorMessage} -> Đang tìm kiếm cơ bản.`,
                keywords: [query]
            };
        }
    }

    // --- OPTION 4: NO KEY PROVIDED ---
    return {
        reasoning: "Chưa cấu hình API Key (DeepSeek / Groq / Gemini). Vui lòng thêm vào .env.local",
        keywords: [query]
    };
}
