// src/main.ts
import { open } from "@tauri-apps/plugin-dialog";
import { getFiles } from "./lib/fileUtils";
import { DocumentService } from "./services/documentService";
// import { InspectorTabs } from "./components/InspectorTabs";
import { EventService, FILE_SELECTED_EVENT } from "./services/eventService";
import { FileInfo } from "./types/documentTypes";

// 初始化事件服务
const eventService = new EventService();

// 获取DOM元素
const selectBtn = document.getElementById('select-folder');
console.log("selectBtn: ", selectBtn);

const fileTree = document.getElementById('file-tree');
const previewContent = document.getElementById('preview-content')!;
const zipEntryTree = document.getElementById('zip-entry-tree')!;

// 确保DOM已加载
window.addEventListener("DOMContentLoaded", () => {
  // 初始化文档服务
  const documentService = new DocumentService(previewContent, zipEntryTree);
  
  // 初始化检查器标签
  // const inspectorTabs = new InspectorTabs('tabs', (mode) => {
  //   documentService.setPreviewMode(mode);
  // });
  
  // 文件选择按钮事件
  if (selectBtn) {
    console.log("selectBtn is true");
    
    selectBtn.addEventListener('click', async () => {
      console.log(" select-folder clicked");
      
      const selected = await open({
        directory: true,
        multiple: false,
        title: '请选择文件夹'
      });
      
      if (selected) {
        loadFolder(selected);
      }
    });
  }
  
  // 加载文件夹内容
  async function loadFolder(folderPath: string) {
    if (!fileTree) return;
    console.log("folder path: ", folderPath);
    
    try {
      const files = await getFiles(folderPath);
      renderFileList(files);
    } catch (error) {
      fileTree.innerHTML = `<p style="color: red;">获取文件失败：${error}</p>`;
    }
  }
  
  // 渲染文件列表
  function renderFileList(files: FileInfo[]) {
    if (!fileTree) return;
    
    if (files.length === 0) {
      fileTree.innerHTML = '<p>文件夹为空</p>';
      return;
    }
    
    const fileListHTML = files
      .map(file => createFileItem(file))
      .join('');

    
    fileTree.innerHTML = `<h3 class="nav-header">文件列表（共${files.length}个）</h3>${fileListHTML}`;
    const title = document.getElementById('document-title');

    // 添加文件点击事件
    fileTree.querySelectorAll('.file-item').forEach(item => {
      item.addEventListener('click', () => {
        const filePath = item.getAttribute('data-path')!;
        const fileExt = item.getAttribute('data-ext')!;
        if (title) {
          title.innerText = `当前文档: ${filePath}`;
        }
        
        // 触发文件选择事件
        eventService.emit(FILE_SELECTED_EVENT, {
          path: filePath,
          ext: fileExt,
        });
      });
    });
  }
  
  // 创建文件项HTML
  function createFileItem(file: FileInfo): string {
    const isOffice = ['docx', 'xlsx', 'pptx'].includes(file.ext.toLowerCase());
    const isPdf = file.ext.toLowerCase() === 'pdf';
    
    const icon = isOffice ? `<img src="src/assets/docx.svg" class="file-icon">` :
               isPdf ? `<img src="src/assets/pdf.svg" class="file-icon">` :
               `<span class="generic-icon">📄</span>`;
    
    return `
      <div class="file-item" data-path="${file.path}" data-ext="${file.ext}">
        ${icon}
        <span class="file-name">${file.name}</span>
      </div>
    `;
  }
  
  // 监听文件选择事件
  eventService.on(FILE_SELECTED_EVENT, (file: FileInfo) => {
    documentService.setCurrentFile(file);
    // inspectorTabs.setMode('preview');
  });
});