// src/lib/fileUtils.ts
import { invoke } from "@tauri-apps/api/core";
import { FileInfo } from "../types/documentTypes";

/**
 * 获取文件夹中的文件列表
 */
export async function getFiles(folderPath: string): Promise<FileInfo[]> {
  return await invoke<FileInfo[]>("get_files", { folderPath });
}

/**
 * 读取文件内容
 */
export async function readFile(filePath: string): Promise<Uint8Array> {
  return await invoke<Uint8Array>("read_file", { filePath });
}

/**
 * 获取ZIP文件结构
 */
export async function getZipStructure(zipPath: string): Promise<ZipEntry[]> {
  return await invoke<ZipEntry[]>("get_zip_structure", { zipPath });
}

/**
 * 读取ZIP文件条目内容
 */
export async function readZipEntry(zipPath: string, entryPath: string): Promise<Uint8Array> {
  return await invoke<Uint8Array>("read_zip_entry", { zipPath, entryPath });
}