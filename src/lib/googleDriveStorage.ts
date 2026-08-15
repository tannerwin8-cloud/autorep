import { google } from 'googleapis';
import { Readable } from 'stream';

// Khởi tạo Google Drive API client dùng OAuth2
const getDriveService = () => {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
      throw new Error("Missing OAuth2 credentials in environment variables.");
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    "https://developers.google.com/oauthplayground"
  );

  oauth2Client.setCredentials({
    refresh_token: refreshToken
  });

  return google.drive({ version: 'v3', auth: oauth2Client });
};

/**
 * Lấy folder ID hoặc tạo folder mới
 */
export async function getOrCreateFolder(folderName: string, parentFolderId: string): Promise<string> {
  const drive = getDriveService();
  try {
    // Kiểm tra folder đã tồn tại chưa
    const query = `name='${folderName}' and '${parentFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const response = await drive.files.list({
      q: query,
      fields: 'files(id, name)',
      spaces: 'drive',
    });

    if (response.data.files && response.data.files.length > 0 && response.data.files[0].id) {
      return response.data.files[0].id;
    }

    // Tạo folder mới
    const folder = await drive.files.create({
      requestBody: {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId],
      },
      fields: 'id',
    });

    if (!folder.data.id) {
      throw new Error('Failed to create folder on Google Drive');
    }

    return folder.data.id;
  } catch (error) {
    console.error('Error in getOrCreateFolder:', error);
    throw error;
  }
}

/**
 * Upload ảnh lên Drive
 */
export async function uploadImageToDrive(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  folderId: string
): Promise<string> {
  const drive = getDriveService();
  try {
    const stream = new Readable();
    stream.push(fileBuffer);
    stream.push(null);

    const response = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [folderId],
      },
      media: {
        mimeType,
        body: stream,
      },
      fields: 'id, webViewLink, webContentLink',
    });

    const fileId = response.data.id;
    if (!fileId) throw new Error('Failed to upload file to Google Drive');

    // Cấp quyền public để xem ảnh
    await drive.permissions.create({
      fileId,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    // Trả về link trực tiếp hiển thị ảnh
    return `https://drive.google.com/uc?export=view&id=${fileId}`;
  } catch (error) {
    console.error('Error uploading image to drive:', error);
    throw error;
  }
}

/**
 * Upload tài liệu (PDF, DOCX, XLSX, ...) lên Drive
 * Trả về đầy đủ thông tin để lưu vào Supabase
 */
export async function uploadDocumentToDrive(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
  folderId: string
): Promise<{
  fileId: string
  viewLink: string
  downloadLink: string
  thumbnailLink: string
}> {
  const drive = getDriveService();
  try {
    const stream = new Readable();
    stream.push(fileBuffer);
    stream.push(null);

    const response = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [folderId],
      },
      media: {
        mimeType,
        body: stream,
      },
      fields: 'id, webViewLink, webContentLink, thumbnailLink',
    });

    const fileId = response.data.id;
    if (!fileId) throw new Error('Failed to upload document to Google Drive');

    // Cấp quyền public read (anyone with link)
    await drive.permissions.create({
      fileId,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    // Lấy lại thông tin file sau khi set permission
    const fileInfo = await drive.files.get({
      fileId,
      fields: 'id, webViewLink, webContentLink, thumbnailLink',
    });

    return {
      fileId,
      viewLink: fileInfo.data.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
      downloadLink: fileInfo.data.webContentLink || `https://drive.google.com/uc?export=download&id=${fileId}`,
      thumbnailLink: fileInfo.data.thumbnailLink || '',
    };
  } catch (error) {
    console.error('Error uploading document to drive:', error);
    throw error;
  }
}

/**
 * Xoá file trên Google Drive
 */
export async function deleteFileFromDrive(fileId: string): Promise<void> {
  const drive = getDriveService();
  try {
    await drive.files.delete({ fileId });
  } catch (error) {
    console.error('Error deleting file from drive:', error);
    throw error;
  }
}
