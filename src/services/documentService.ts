// src/services/documentService.ts
import { renderAsync } from "docx-preview";
import * as pdfjs from 'pdfjs-dist';
import { readFile, getZipStructure, readZipEntry } from "../lib/fileUtils";
import { FileInfo, ZipEntry, PreviewMode } from "../types/documentTypes";
import xmlFormatter from 'xml-formatter';
import hljs from 'highlight.js';
import 'highlight.js/lib/languages/xml'; // 注册XML语言支持

// 初始化PDF.js
pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.4.120/build/pdf.worker.min.js';

export class DocumentService {
  private currentFile: FileInfo | null = null;
  private previewMode: PreviewMode = 'preview';

  constructor(private previewContainer: HTMLElement, private zipEntryTree: HTMLElement) { }

  // 设置当前文件
  setCurrentFile(file: FileInfo) {
    this.currentFile = file;
    this.renderDocument();
  }

  // 切换预览模式
  setPreviewMode(mode: PreviewMode) {
    this.previewMode = mode;
    if (this.currentFile) {
      this.renderDocument();
    }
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

      if (this.previewMode === 'preview') {
        await this.renderPreview(arrayBuffer);
      } else {
        await this.renderExplorer(arrayBuffer);
      }
    } catch (error) {
      this.previewContainer.innerHTML = `<p class="error">预览失败：${error}</p>`;
    }
  }

  // 渲染预览内容
  private async renderPreview(arrayBuffer: ArrayBuffer) {
    if (!this.currentFile) return;

    const ext = this.currentFile.ext.toLowerCase();

    if (ext === 'docx') {
      await renderAsync(arrayBuffer, this.previewContainer, null, {
        className: "docx-preview",
        breakPages: true,
        ignoreWidth: true,
      });
    } else if (ext === 'pdf') {
      await this.renderPdf(arrayBuffer);
    } else {
      this.previewContainer.innerHTML = `<p>不支持的文件格式: ${ext}</p>`;
    }
  }

  // 渲染PDF
  private async renderPdf(arrayBuffer: ArrayBuffer) {
    const pdfDoc = await pdfjs.getDocument({ data: arrayBuffer }).promise;

    this.previewContainer.innerHTML = '<div class="pdf-canvas-container"></div>';
    const canvasContainer = this.previewContainer.querySelector('.pdf-canvas-container')!;

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.5 });

      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-page-canvas';
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      canvasContainer.appendChild(canvas);

      const context = canvas.getContext('2d');
      if (!context) continue;

      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;
    }
  }

  // 渲染文档结构浏览器
  private async renderExplorer(arrayBuffer: ArrayBuffer) {
    if (!this.currentFile) return;
    console.log("currentFile: ", this.currentFile);
    
    try {
      const structure = await getZipStructure(this.currentFile.path);

      let html = `<div class="zip-explorer">
        <div class="zip-header">
          <h3>文档内部结构: ${this.currentFile.name}</h3>
          <div class="file-count">${structure.length} 个文件</div>
        </div>
        <div class="zip-tree">`;

      structure.forEach(entry => {
        const icon = this.getEntryIcon(entry);
        const size = entry.is_dir ? '' : `(${this.formatFileSize(entry.size)})`;

        html += `
          <div class="zip-entry ${entry.content_type}" 
               data-path="${entry.path}" 
               data-type="${entry.content_type}">
            <div class="entry-icon">${icon}</div>
            <div class="entry-name">${entry.path}</div> 
            <div class="entry-size">${size}</div>
          </div>
        `;
      });

      html += `</div></div>`;
      this.zipEntryTree.innerHTML = html;

      // 添加条目点击事件
      this.setupEntryClickHandlers();
    } catch (error) {
      this.zipEntryTree.innerHTML = `<p class="error">无法读取文档结构: ${error}</p>`;
    }
  }

  // 设置条目点击处理器
  private setupEntryClickHandlers() {
    this.zipEntryTree.querySelectorAll('.zip-entry').forEach(entry => {
      entry.addEventListener('click', async () => {
        if (!this.currentFile) return;

        const path = entry.getAttribute('data-path')!;
        const type = entry.getAttribute('data-type')!;

        if (type === 'dir') return;

        try {
          const fileData = await readZipEntry(this.currentFile.path, path);
          const content = Uint8Array.from(fileData);
          console.log("uint8Array构造函数:", content.constructor.name); // 输出"Uint8Array"（正确）
          // const content = uint8Array.buffer;
          this.showZipEntryContent(path, type, content);
        } catch (error) {
          this.zipEntryTree.innerHTML = `<p class="error">读取条目失败: ${error}</p>`;
        }
      });
    });
  }

  // 显示ZIP条目内容
  private showZipEntryContent(entryPath: string, contentType: string, data: Uint8Array) {
    let contentHtml = '';

    if (contentType === 'xml') {
      console.log("show xml file:", entryPath);

      const decoder = new TextDecoder('utf-8');
      const xmlContent = decoder.decode(data);
      // 3. 格式化XML（调整缩进为2个空格，换行符为\n）
      const formattedXml = xmlFormatter(xmlContent, {
        indentation: '  ', // 缩进字符（可选：'\t'或'  '）
        lineSeparator: '\n', // 换行符（可选：'\r\n'或'\n'）
      });
      // 调试：打印格式化后的内容（确认有缩进和换行）
      console.log('Formatted XML:', formattedXml);
      // 4. 显示并高亮XML
      // xmlCodeEl.textContent = formattedXml;
      // hljs.highlightElement(xmlCodeEl); // 应用语法高亮
      contentHtml = `
        <div class="entry-viewer">
          <div class="entry-header">
            <h4>${entryPath}</h4>
            <button id="back-to-structure">← 返回结构</button>
          </div>
          <pre class="xml-content">${this.escapeHtml(formattedXml)}</pre>
        </div>
      `;
    } else if (contentType === 'image') {
      const blob = new Blob([data], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      contentHtml = `
        <div class="entry-viewer">
          <div class="entry-header">
            <h4>${entryPath}</h4>
            <button id="back-to-structure">← 返回结构</button>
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
            <button id="back-to-structure">← 返回结构</button>
          </div>
          <div class="binary-info">
            <p>二进制文件 (${this.formatFileSize(data.length)})</p>
          </div>
        </div>
      `;
    }

    this.previewContainer.innerHTML = contentHtml;

    // 返回按钮事件
    const backButton = document.getElementById('back-to-structure');
    if (backButton) {
      backButton.addEventListener('click', () => {
        if (this.currentFile) {
          this.renderExplorer(new ArrayBuffer(0)); // 重新渲染结构
        }
      });
    }
  }

  // 辅助函数
  private getEntryIcon(entry: ZipEntry): string {
    if (entry.is_dir) return '📁';
    if (entry.content_type === 'xml') return '📄';
    if (entry.content_type === 'image') return '🖼️';
    return '📦';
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