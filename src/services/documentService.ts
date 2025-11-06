// src/services/documentService.ts
import { renderAsync } from "docx-preview";
import * as pdfjs from "pdfjs-dist";
import { readFile, getZipStructure, readZipEntry } from "../lib/fileUtils";
import { FileInfo, ZipEntry, TreeNode } from "../types/documentTypes";
import xmlFormatter from "xml-formatter";
// import hljs from "highlight.js";
import "highlight.js/lib/languages/xml"; // 注册XML语言支持

// 初始化PDF.js
pdfjs.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/5.4.54/pdf.worker.min.js";

/**
 * 格式化文件大小为人类可读的格式
 *
 * @param {number} bytes - 文件大小（字节）
 * @returns {string} 格式化后的文件大小字符串
 */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

/**
 * 获取条目图标（基于文件类型）
 *
 * @param {ZipEntry} entry - 文件条目
 * @returns {string} 图标HTML字符串
 */
function getEntryIcon(entry: ZipEntry): string {
  if (entry.is_dir) return '<span class="folder-icon">📁</span>';
  if (entry.content_type.startsWith("image/"))
    return '<span class="image-icon">🖼️</span>';
  if (entry.content_type.includes("xml") || entry.content_type.includes("xsd"))
    return '<span class="xml-icon">📄</span>';
  if (
    entry.content_type.startsWith("text/") ||
    entry.content_type.includes("markdown")
  )
    return '<span class="text-icon">📝</span>';
  if (
    entry.content_type.includes("javascript") ||
    entry.content_type.includes("json")
  )
    return '<span class="code-icon">💻</span>';
  if (entry.content_type.includes("zip") || entry.content_type.includes("rar"))
    return '<span class="archive-icon">📦</span>';
  return '<span class="file-icon">📄</span>';
}

/**
 * 构建树状结构（将扁平列表转换为层次结构）
 *
 * @param {ZipEntry[]} entries - 扁平的文件条目数组
 * @returns {TreeNode[]} 树状结构数组
 */
function buildTree(entries: ZipEntry[]): TreeNode[] {
  const tree: TreeNode[] = [];
  const map: Record<string, TreeNode> = {};

  // 创建所有节点
  entries.forEach((entry) => {
    console.log("path: ", entry.path);
    const parts = entry.path.split("/");
    console.log("parts: ", parts);
    let currentPath = "";

    parts.forEach((part, index) => {
      if (part === "") return;
      const isLast = index === parts.length - 1;
      const isFolder = entry.is_dir || !isLast;
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      console.log("currentPath: ", currentPath);
      if (!map[currentPath]) {
        const node: TreeNode = {
          path: currentPath,
          name: part,
          is_dir: isFolder,
          size: isFolder ? 0 : entry.size,
          content_type: isFolder ? "folder" : entry.content_type,
          children: [],
        };

        map[currentPath] = node;

        // 添加到父节点或根树
        const parentPath = currentPath.substring(
          0,
          currentPath.lastIndexOf("/"),
        );
        if (parentPath && map[parentPath]) {
          map[parentPath].children.push(node);
        } else if (!parentPath) {
          tree.push(node);
        }
      }
    });
  });

  return tree;
}
/**
 * 递归渲染树结构
 *
 * @param {TreeNode[]} nodes - 树节点数组
 * @param {number} [level=0] - 当前层级（内部使用）
 * @returns {string} 渲染后的HTML字符串
 */
function renderTree(nodes: TreeNode[], level: number = 0): string {
  let html = "";

  nodes.forEach((node) => {
    const icon = getEntryIcon(node);
    const size = node.is_dir ? "" : formatFileSize(node.size);
    const children = renderTree(node.children, level + 1);
    const hasChildren = node.children.length > 0;
    const folderClass = hasChildren ? "" : " collapsed";
    const folderCount = node.is_dir ? `${node.children.length} 项` : "";

    if (node.is_dir) {
      html += `
            <div class="folder-item">
              <div class="folder-header${folderClass}"
                   data-path="${node.path}"
                   data-type="folder">
                <div class="folder-toggle">▼</div>
                <div class="entry-icon">${icon}</div>
                <div class="folder-name">${node.name}</div>
                <div class="folder-count">${folderCount}</div>
              </div>
              <div class="folder-children">
                ${children}
              </div>
            </div>
          `;
    } else {
      html += `
            <div class="zip-entry"
                 data-path="${node.path}"
                 data-type="${node.content_type}">
              <div class="entry-icon">${icon}</div>
              <div class="entry-name">${node.name}</div>
              <div class="entry-size">${size}</div>
            </div>
          `;
    }
  });

  return html;
}

export class DocumentService {
  private currentFile: FileInfo | null = null;
  // private previewMode: PreviewMode = 'preview';

  constructor(
    private previewContainer: HTMLElement,
    private zipEntryTree: HTMLElement,
  ) {}

  // 设置当前文件
  setCurrentFile(file: FileInfo) {
    this.currentFile = file;
    this.renderDocument();
  }

  // 渲染文档
  private async renderDocument() {
    if (!this.currentFile) return;

    this.previewContainer.innerHTML = '<div class="loading">加载中...</div>';

    try {
      const fileData = await readFile(this.currentFile.path);
      const uint8Array = Uint8Array.from(fileData);
      console.log("uint8Array构造函数:", uint8Array.constructor.name); // 输出"Uint8Array"（正确）
      const arrayBuffer = uint8Array.buffer;

      // if (this.previewMode === 'preview') {
      await this.renderPreview(arrayBuffer);
      // } else {
      await this.renderExplorer();
      // }
    } catch (error) {
      this.previewContainer.innerHTML = `<p class="error">预览失败：${error}</p>`;
    }
  }

  // 渲染预览内容
  private async renderPreview(arrayBuffer: ArrayBuffer) {
    if (!this.currentFile) return;

    const ext = this.currentFile.ext.toLowerCase();

    if (ext === "docx") {
      await renderAsync(arrayBuffer, this.previewContainer, null, {
        className: "docx-preview",
        breakPages: true,
        ignoreWidth: true,
      });
    } else if (ext === "pdf") {
      await this.renderPdf(arrayBuffer);
    } else {
      this.previewContainer.innerHTML = `<p>不支持的文件格式: ${ext}</p>`;
    }
  }

  // 渲染PDF
  private async renderPdf(arrayBuffer: ArrayBuffer) {
    const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;

    this.previewContainer.innerHTML =
      '<div class="pdf-canvas-container"></div>';
    const canvasContainer = this.previewContainer.querySelector(
      ".pdf-canvas-container",
    )!;

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.5 });

      const canvas = document.createElement("canvas");
      canvas.className = "pdf-page-canvas";
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      canvasContainer.appendChild(canvas);

      const context = canvas.getContext("2d");
      if (!context) continue;

      await page.render({
        canvasContext: context,
        canvas: canvas,
        viewport: viewport,
      }).promise;
    }
  }

  // 渲染文档结构浏览器
  private async renderExplorer() {
    if (!this.currentFile) return;
    console.log("currentFile: ", this.currentFile);

    try {
      const structure = await getZipStructure(this.currentFile.path);
      const tree = buildTree(structure);

      let html = `<div class="zip-explorer">
        <div class="zip-header">
          <h3>内部结构</h3>
          <div class="file-count">${structure.length} 个文件</div>
        </div>
        <div class="zip-tree">
        ${renderTree(tree)}
      </div>
        </div>`;

      this.zipEntryTree.innerHTML = html;

      // 添加条目点击事件
      this.setupEntryClickHandlers();
    } catch (error) {
      this.zipEntryTree.innerHTML = `<p class="error">无法读取文档结构: ${error}</p>`;
    }
  }

  // 设置条目点击处理器
  private setupEntryClickHandlers() {
    this.zipEntryTree.querySelectorAll(".zip-entry").forEach((entry) => {
      entry.addEventListener("click", async () => {
        if (!this.currentFile) return;

        const path = entry.getAttribute("data-path")!;
        const type = entry.getAttribute("data-type")!;

        if (type === "dir") return;

        try {
          const fileData = await readZipEntry(this.currentFile.path, path);
          const content = Uint8Array.from(fileData);
          console.log("uint8Array构造函数:", content.constructor.name); // 输出"Uint8Array"（正确）
          // const content = uint8Array.buffer;
          console.log("content buffer: ", content.buffer);
          this.showZipEntryContent(path, type, content);
        } catch (error) {
          this.zipEntryTree.innerHTML = `<p class="error">读取条目失败: ${error}</p>`;
        }
      });
    });
  }

  // 显示ZIP条目内容
  private showZipEntryContent(
    entryPath: string,
    contentType: string,
    data: Uint8Array,
  ) {
    let contentHtml = "";

    if (contentType === "xml") {
      console.log("show xml file:", entryPath);

      const decoder = new TextDecoder("utf-8");
      const xmlContent = decoder.decode(data);
      console.log("xml content: {}", xmlContent);
      // 3. 格式化XML（调整缩进为2个空格，换行符为\n）
      const formattedXml = xmlFormatter(xmlContent, {
        indentation: "  ", // 缩进字符（可选：'\t'或'  '）
        lineSeparator: "\n", // 换行符（可选：'\r\n'或'\n'）
      });
      // 4. 显示并高亮XML
      contentHtml = `
        <div class="entry-viewer">
          <div class="entry-header">
            <h4>${entryPath}</h4>
          </div>
          <pre class="xml-content">${this.escapeHtml(xmlContent)}</pre>
        </div>
      `;
    } else if (contentType === "image") {
      const blob = new Blob([data], { type: "image/png" });
      const url = URL.createObjectURL(blob);
      contentHtml = `
        <div class="entry-viewer">
          <div class="entry-header">
            <h4>${entryPath}</h4>
          </div>
          <div class="image-preview">
            <img src="${url}" alt="${entryPath}">
          </div>
        </div>
      `;
    } else {
      contentHtml = `
        <div class="entry-viewer">
          <div class="entry-header">
            <h4>${entryPath}</h4>
          </div>
          <div class="binary-info">
            <p>二进制文件 (${this.formatFileSize(xmlContent)})</p>
          </div>
        </div>
      `;
    }

    this.previewContainer.innerHTML = contentHtml;

    // 返回按钮事件
    // const backButton = document.getElementById("back-to-structure");
    // if (backButton) {
    //   backButton.addEventListener("click", () => {
    //     if (this.currentFile) {
    //       this.renderExplorer(new ArrayBuffer(0)); // 重新渲染结构
    //     }
    //   });
    // }
  }

  // 辅助函数
  private getEntryIcon(entry: ZipEntry): string {
    if (entry.is_dir) return "📁";
    if (entry.content_type === "xml") return "📄";
    if (entry.content_type === "image") return "🖼️";
    return "📦";
  }

  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  private escapeHtml(unsafe: string): string {
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
}
