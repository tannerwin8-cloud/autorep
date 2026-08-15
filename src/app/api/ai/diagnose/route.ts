import { NextResponse } from 'next/server';
import { searchDocumentsWithGemini } from '@/app/actions/gemini-search';

export async function POST(request: Request) {
    try {
        const { errorCode, symptoms } = await request.json();

        if (!errorCode) {
            return NextResponse.json({ error: 'Mã lỗi là bắt buộc' }, { status: 400 });
        }

        const query = symptoms ? `Mã lỗi: ${errorCode}, Triệu chứng: ${symptoms}` : `Mã lỗi: ${errorCode}`;
        const result = await searchDocumentsWithGemini(query);

        return NextResponse.json(result);
    } catch (error: any) {
        console.error('API Error (AI Diagnose):', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
