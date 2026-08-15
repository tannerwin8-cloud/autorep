import { NextResponse } from 'next/server';
import { getOrCreateFolder, uploadImageToDrive } from '@/lib/googleDriveStorage';
import { adminDb } from '@/lib/firebaseAdmin'; 
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

export async function POST(request: Request) {
  try {
    const formData = await request.formData() as any;
    const files = formData.getAll('files') as unknown as File[];
    const repairId = formData.get('repairId') as string | null;
    const ticketCode = formData.get('ticketCode') as string | null;

    if (!files || files.length === 0) {
      return NextResponse.json({ error: 'No files provided' }, { status: 400 });
    }

    if (!repairId) {
      return NextResponse.json({ error: 'Missing repairId' }, { status: 400 });
    }

    const parentFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (!parentFolderId) {
      return NextResponse.json({ error: 'Google Drive root folder ID not configured' }, { status: 500 });
    }

    const empName = formData.get('empName') as string || 'Không rõ tên';
    const empCode = formData.get('empCode') as string || 'N/A';
    const project = formData.get('project') as string || 'Chưa xác định dự án';

    // Tạo cấu trúc thư mục lồng nhau
    const pgvId = await getOrCreateFolder("Phiếu Giao Việc", parentFolderId);
    
    // Format ngày DD-MM-YYYY
    const today = new Date();
    const dateStr = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
    const dateId = await getOrCreateFolder(dateStr, pgvId);
    
    const projectId = await getOrCreateFolder(project, dateId);
    // Upload tất cả ảnh đồng thời (Concurrent upload) để tăng tốc tối đa
    const uploadPromises = files.map(async (file, index) => {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Đổi tên file: Mã nhân viên-Họ và tên
      const extension = file.name.split('.').pop() || 'jpg';
      const suffix = files.length > 1 ? `-${index + 1}` : '';
      const newFileName = `${empCode}-${empName}${suffix}.${extension}`;

      return uploadImageToDrive(
        buffer,
        file.type,
        newFileName,
        projectId // Lưu thẳng vào thư mục dự án
      );
    });

    const uploadedLinks = await Promise.all(uploadPromises);

    // Cập nhật links vào Firebase (Tuỳ chọn: Nếu muốn lưu lại vào DB)
    try {
        if (adminDb) {
            const ticketRef = adminDb.collection('repair_tickets').doc(repairId);
            
            // Thêm các link mới vào mảng image_urls
            await ticketRef.update({
                image_urls: FieldValue.arrayUnion(...uploadedLinks)
            });
        }
    } catch (dbError) {
        console.warn('Lưu vào DB gặp lỗi, có thể do chưa cấu hình Firebase Admin:', dbError);
        // Có thể không return error ngay vì ảnh đã upload thành công lên Drive
    }

    return NextResponse.json({ 
        success: true, 
        message: 'Images uploaded successfully',
        links: uploadedLinks 
    });

  } catch (error: any) {
    console.error('API Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload images', details: error.message },
      { status: 500 }
    );
  }
}
