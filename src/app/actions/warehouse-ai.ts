'use server'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY; // SECURITY FIX: Removed NEXT_PUBLIC_ to prevent client leak

export async function extractMaterialsFromText(text: string, knownMaterials: { code: string, name: string }[]) {
    if (!GEMINI_API_KEY) {
        throw new Error("Chưa cấu hình Gemini API Key");
    }

    try {
        const materialListString = knownMaterials.map(m => `${m.code}: ${m.name}`).join('\n');

        const prompt = `
        Bạn là hệ thống AI quản lý kho hàng thông minh. Dưới đây là dữ liệu văn bản được trích xuất từ một "Biên bản giao nhận hàng hóa" hoặc "Phiếu xuất kho".
        
        Nhiệm vụ của bạn:
        1. Nhận diện các vật tư trong văn bản. Chú trọng vào cột "Mã hàng hóa" (thường bắt đầu bằng ký tự như VI...) và "Mã vật tư".
        2. Tìm số lượng tương ứng trong cột "Số lượng thực nhận" hoặc "Số lượng giao".
        3. Đối soát các mã tìm được với danh sách "Danh mục vật tư hệ thống" dưới đây.
        4. Nếu mã trong file không giống hệt (thiếu ký tự đầu/cuối), hãy cố gắng tìm mã gần đúng nhất trong danh mục hệ thống.
        5. Trả về kết quả dưới dạng JSON array: [{"code": "MÃ_VẬT_TƯ", "quantity": SỐ_LƯỢNG}]
        
        QUY TẮC:
        - CHỈ TRẢ VỀ JSON.
        - Nếu số lượng không có, mặc định là 1.
        - Bỏ qua các dòng không phải vật tư (như STT, Tổng cộng, Ký tên).
        
        Danh mục vật tư hệ thống:
        ${materialListString.slice(0, 4000)}
        
        Văn bản trích xuất:
        ${text.slice(0, 12000)}
        `;

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    response_mime_type: "application/json"
                }
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error("Gemini API Error Response:", errText);
            throw new Error(`Gemini Error: ${errText}`);
        }

        const data = await response.json();
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

        console.log("Gemini Output:", content);

        if (!content) return [];

        try {
            return JSON.parse(content);
        } catch (e) {
            console.error("Failed to parse Gemini JSON:", content);
            return [];
        }
    } catch (error) {
        console.error("AI Extraction Failed:", error);
        return [];
    }
}
