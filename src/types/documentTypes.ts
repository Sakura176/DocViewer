// src/types/documentTypes.ts

// 文件信息类型
export interface FileInfo {
  path: string;
  name: string;
  ext: string;
  size: number;
  lastModified?: Date;
}

// ZIP条目信息
export interface ZipEntry {
  path: string;
  is_dir: boolean;
  size: number;
  content_type: string;
}

// 预览模式
// export type PreviewMode = 'preview' | 'explorer';