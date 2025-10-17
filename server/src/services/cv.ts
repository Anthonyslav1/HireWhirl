import fs from 'fs';
import path from 'path';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export async function parseResume(filePath: string, mimeType?: string): Promise<string> {
  const ext = path.extname(filePath).toLowerCase();
  if (mimeType?.includes('pdf') || ext === '.pdf') {
    const data = await pdf(fs.readFileSync(filePath));
    return data.text.trim();
  }
  if (mimeType?.includes('word') || ext === '.docx') {
    const { value } = await mammoth.extractRawText({ path: filePath });
    return value.trim();
  }
  // Fallback: read as text
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return raw.trim();
  } catch {
    return '';
  }
}
