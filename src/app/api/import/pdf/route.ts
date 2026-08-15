import { NextResponse } from 'next/server';
import PDFParser from 'pdf2json';

export async function POST(req: Request) {
    try {
        const formData = (await req.formData()) as any;
        const file = formData.get('file');

        if (!file || !(file instanceof Blob)) {
            return NextResponse.json({ error: 'Không tìm thấy file' }, { status: 400 });
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // pdf2json is more stable in Node.js environments
        const pdfParser = new PDFParser(null, true); // true = text only mode

        const text = await new Promise<string>((resolve, reject) => {
            pdfParser.on("pdfParser_dataError", (errData: any) => reject(errData.parserError));
            pdfParser.on("pdfParser_dataReady", () => {
                // Get raw text from the parser and decode it
                let rawText = pdfParser.getRawTextContent();
                try {
                    rawText = decodeURIComponent(rawText);
                } catch (e) {
                    console.warn("Failed to decode PDF text:", e);
                }
                resolve(rawText);
            });

            pdfParser.parseBuffer(buffer);
        });

        return NextResponse.json({ text });
    } catch (e: any) {
        console.error('POST /api/import/pdf Error (pdf2json):', e);
        return NextResponse.json({
            error: `Lỗi xử lý PDF: ${e.message}`,
            details: e.stack
        }, { status: 500 });
    }
}
