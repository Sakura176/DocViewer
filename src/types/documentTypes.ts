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

/**
 * 树节点接口（用于构建文件夹层次结构）
 *
 * @interface TreeNode
 * @property {string} path - 节点的完整路径
 * @property {string} name - 节点名称（路径的最后一部分）
 * @property {boolean} is_dir - 是否为目录
 * @property {number} size - 文件大小（字节），目录为0
 * @property {string} content_type - 文件类型
 * @property {TreeNode[]} children - 子节点数组
 */
export interface TreeNode {
  path: string;
  name: string;
  is_dir: boolean;
  size: number;
  content_type: string;
  children: TreeNode[];
}

// 预览模式
// export type PreviewMode = 'preview' | 'explorer';
