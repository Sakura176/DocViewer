use quick_xml::Reader;
use quick_xml::{events::Event, Writer};
// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::Serialize;
use std::{
    fs::{self},
    io::{Cursor, Read},
    path::Path,
};
use zip::ZipArchive;

#[derive(Serialize)]
struct FileInfo {
    name: String,
    path: String,
    is_dir: bool,
    size: u64,
    ext: String,
}

#[derive(Serialize)]
pub struct ZipEntry {
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub content_type: String,
}

#[tauri::command]
fn get_files(folder_path: String) -> Vec<FileInfo> {
    let mut files = Vec::new();

    if let Ok(entries) = fs::read_dir(folder_path) {
        for entry in entries {
            if let Ok(entry) = entry {
                if let Ok(metadata) = entry.metadata() {
                    let file_name = entry
                        .file_name()
                        .into_string()
                        .unwrap_or_else(|_| "未知文件".to_string());

                    files.push(FileInfo {
                        name: file_name,
                        path: entry
                            .path()
                            .as_mut_os_string()
                            .to_string_lossy()
                            .to_lowercase(),
                        is_dir: metadata.is_dir(),
                        size: metadata.len(),
                        ext: entry
                            .path()
                            .extension()
                            .and_then(|ext| ext.to_str())
                            .map(|ext| ext.to_lowercase())
                            .unwrap_or("".to_string()),
                    });
                }
            }
        }

        // 按文件夹优先排序
        files.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then_with(|| a.name.cmp(&b.name)));
    }

    files
}

#[tauri::command]
fn read_file(file_path: &str) -> Result<Vec<u8>, String> {
    // 1. 检查文件是否存在
    let path = std::path::Path::new(file_path);
    if !path.exists() {
        return Err(format!("文件不存在：{}", file_path));
    }

    // 2. 检查是否为文件（避免读取文件夹）
    if !path.is_file() {
        return Err(format!("路径不是文件：{}", file_path));
    }

    // 读取文件为字节数组
    let bytes = fs::read(file_path).map_err(|err| format!("读取文件失败: {}", err))?;
    println!("读取文件：{}（大小：{}字节）", file_path, bytes.len()); // 调试用

    // // 获取文件扩展名
    // let ext = path
    //     .extension()
    //     .and_then(|ext| ext.to_str())
    //     .unwrap_or("")
    //     .to_lowercase();

    Ok(bytes)

    // 根据文件类型处理
    // match ext.as_str() {
    //     // 文本文件直接返回字符串
    //     "txt" | "json" | "html" | "css" | "js" | "ts" | "rs" | "xml" => {
    //         String::from_utf8(bytes)
    //             .map_err(|_| "文件包含无效的 UTF-8 字符".to_string())
    //     }

    //     // 图像文件转换为 Base64
    //     "png" | "jpg" | "jpeg" | "gif" | "bmp" | "webp" | "svg" => {
    //         let base64 = general_purpose::STANDARD.encode(&bytes);
    //         Ok(format!("data:image/{};base64,{}", ext, base64))
    //     },

    //     // PDF、DOCX 等二进制文件返回 Base64
    //     "pdf" | "docx" | "xlsx" | "pptx" | "zip" | "rar" => {
    //         let base64 = general_purpose::STANDARD.encode(&bytes);
    //         Ok(base64)
    //     },

    //     // 其他未知类型返回 Base64
    //     _ => {
    //         let base64 = general_purpose::STANDARD.encode(&bytes);
    //         Ok(base64)
    //     }
    // }
}

#[tauri::command]
fn get_zip_structure(zip_path: &str) -> Result<Vec<ZipEntry>, String> {
    let file = std::fs::File::open(zip_path);
    let file = match file {
        Ok(f) => f,
        Err(e) => return Err(format!("无法打开 ZIP 文件：{}", e)),
    };
    let file = std::io::BufReader::new(file);
    let mut archive =
        ZipArchive::new(file).map_err(|e| format!("无法解析ZIP文件 `{}`：{}", zip_path, e))?;
    let entry_num = archive.len();

    let mut entries = Vec::new();

    for i in 0..entry_num {
        let file = archive
            .by_index(i)
            .map_err(|e| format!("读取 ZIP 条目失败：{}", e))?;
        let path = file.name().to_string();

        entries.push(ZipEntry {
            path: path.clone(),
            is_dir: file.is_dir(),
            size: file.size(),
            content_type: detect_content_type(&path),
        });
    }

    entries.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(entries)
}

#[tauri::command]
fn read_zip_entry(zip_path: &str, entry_path: &str) -> Result<Vec<u8>, String> {
    let file = std::fs::File::open(zip_path);
    let file = match file {
        Ok(f) => f,
        Err(e) => return Err(format!("无法打开 ZIP 文件：{}", e)),
    };
    let file = std::io::BufReader::new(file);
    let mut archive =
        ZipArchive::new(file).map_err(|e| format!("无法解析ZIP文件 `{}`：{}", zip_path, e))?;

    let mut entry = archive
        .by_name(entry_path)
        .map_err(|e| format!("读取 ZIP 条目失败：{}", e))?;
    let mut buffer = Vec::new();
    entry
        .read_to_end(&mut buffer)
        .map_err(|e| format!("读取 ZIP 条目内容失败：{}", e))?;
    // vec 转str
    let content =
        String::from_utf8(buffer.clone()).map_err(|e| format!("无法将内容转换为字符串：{}", e))?;
    //
    let formatted_xml = pretty_print_xml(content.as_str());
    // String 转 vec
    let formatted_xml_vec = formatted_xml.unwrap().as_bytes().to_vec();
    Ok(formatted_xml_vec)
}

fn pretty_print_xml(xml: &str) -> Result<String, Box<dyn std::error::Error>> {
    let mut reader = Reader::from_str(xml);
    reader.trim_text(true);

    let mut writer = Writer::new_with_indent(Cursor::new(Vec::new()), b' ', 4);
    let mut buf = Vec::new();

    loop {
        match Reader::read_event(&mut reader, &mut buf)? {
            Event::Eof => break,
            event => writer.write_event(event)?,
        }
    }

    let result = writer.into_inner().into_inner();
    // println!("format xml: {}", String::from_utf8(result).unwrap());
    Ok(String::from_utf8(result)?)
}

fn detect_content_type(path: &str) -> String {
    let ext = Path::new(path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "xml" | "rels" => "xml".to_string(),
        "png" | "jpeg" | "jpg" | "gif" => "image".to_string(),
        "wmf" | "emf" => "vector-image".to_string(),
        _ => "unknown".to_string(),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_files,
            read_file,
            get_zip_structure,
            read_zip_entry,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
