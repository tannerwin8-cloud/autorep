import { NextRequest, NextResponse } from 'next/server'
import { getOrCreateFolder, uploadDocumentToDrive } from '@/lib/googleDriveStorage'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Mime type → file type label
function getFileTypeLabel(mimeType: string, fileName: string): string {
    const ext = fileName.split('.').pop()?.toUpperCase() || ''
    const map: Record<string, string> = {
        'application/pdf': 'PDF',
        'application/msword': 'DOC',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
        'application/vnd.ms-excel': 'XLS',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
        'application/vnd.ms-powerpoint': 'PPT',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
        'image/jpeg': 'JPG',
        'image/png': 'PNG',
        'image/webp': 'WEBP',
        'text/plain': 'TXT',
    }
    return map[mimeType] || ext || 'FILE'
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData()
        const file = formData.get('file') as File | null

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 })
        }

        const title = (formData.get('title') as string) || file.name.replace(/\.[^/.]+$/, '')
        const description = (formData.get('description') as string) || ''
        const category = (formData.get('category') as string) || 'Chung'
        const brand = (formData.get('brand') as string) || 'Vincons'
        const language = (formData.get('language') as string) || 'Vietnamese'
        const tagsRaw = (formData.get('tags') as string) || ''
        const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : []
        const uploadedByName = (formData.get('uploadedByName') as string) || 'Team'

        const parentFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID
        if (!parentFolderId) {
            return NextResponse.json({ error: 'Google Drive folder not configured' }, { status: 500 })
        }

        // Upload lên Drive: Vincons/Thư viện Tài liệu/[category]
        const libraryFolderId = await getOrCreateFolder('Thư viện Tài liệu', parentFolderId)
        const categoryFolderId = await getOrCreateFolder(category, libraryFolderId)

        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        // Đặt tên file có timestamp để tránh trùng
        const timestamp = Date.now()
        const safeName = file.name.replace(/[^\w\-_.]/g, '_')
        const fileName = `${timestamp}_${safeName}`

        const driveResult = await uploadDocumentToDrive(buffer, file.type, fileName, categoryFolderId)

        const fileTypeLabel = getFileTypeLabel(file.type, file.name)
        const fileSizeLabel = formatFileSize(file.size)

        // Lưu metadata vào Supabase
        const { data, error } = await supabaseAdmin
            .from('drive_documents')
            .insert({
                title,
                description,
                tags,
                category,
                brand,
                language,
                file_type: fileTypeLabel,
                file_size_bytes: file.size,
                file_size_label: fileSizeLabel,
                drive_file_id: driveResult.fileId,
                view_link: driveResult.viewLink,
                download_link: driveResult.downloadLink,
                thumbnail_link: driveResult.thumbnailLink || null,
                uploaded_by_name: uploadedByName,
            })
            .select()
            .single()

        if (error) throw error

        return NextResponse.json({ success: true, document: data })

    } catch (error: any) {
        console.error('Drive doc upload error:', error)
        return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 })
    }
}
