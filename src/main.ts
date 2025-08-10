import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { renderAsync } from "docx-preview";

window.addEventListener("DOMContentLoaded", () => {
  // 获取页面元素
  const selectBtn = document.getElementById('select-folder');
  const fileTree = document.getElementById('file-tree');
  const previewContent = document.getElementById('preview-content');
  // const fileListDiv = document.getElementById('file-list');
  console.log("tauri app begin");
  // 点击选择文件夹按钮
  if (selectBtn) {
    selectBtn.addEventListener('click', async () => {
      try {
        // 打开文件夹选择对话框
        const selected = await open({
          directory: true,
          multiple: false,
          title: '请选择文件夹'
        });

        if (selected) {
          // currentFolderDiv.innerHTML = `<p>当前文件夹: <strong>${selected}</strong></p>`;


          // 调用 Rust 后端获取文件列表
          const files = await invoke('get_files', { folderPath: selected });

          // 显示文件列表
          if (files.length > 0) {
            let html = '<h3>文件列表:</h3>';
            files.forEach(file => {
              if (file.ext == 'docx') {
                html += `<div class="file-item" data-path="${file.path}">
                <img src="src/assets/docx.svg" alt="docx文档" class="file-icon">
                ${file.name}</div>`;
              } else {
                html += `<div class="file-item">📄 ${file.name}</div>`;
              }
            });

            if (fileTree) {
              fileTree.innerHTML = html;

              fileTree.addEventListener('click', async (e) => {
                const target = e.target as HTMLElement;
                const fileItem = target.closest('.file-item') as HTMLDivElement | null;
                // 获取文件路径（从data-path属性中提取）
                const filePath = fileItem.dataset.path;
                console.log('点击了文件:', filePath);
                if (!fileItem) return;

                try {
                  const result = await invoke<Uint8Array>("read_file", { filePath });
                  console.log("result构造函数:", result.constructor.name); // 应输出"Uint8Array"
                  console.log("读取文件成功：", filePath, "（大小：", result.length, "字节）"); // 调试用（可选）
                  const uint8Array = Uint8Array.from(result);
                  console.log("uint8Array构造函数:", uint8Array.constructor.name); // 输出"Uint8Array"（正确）
                  const arrayBuffer = uint8Array.buffer;
                  console.log("ArrayBuffer类型:", arrayBuffer instanceof ArrayBuffer); // 必须为true
                  console.log("ArrayBuffer大小：", arrayBuffer); // 应与result.length一致（可选）

                  if (!previewContent) return;
                  previewContent.innerHTML = "";
                  await renderAsync(arrayBuffer, previewContent, null, {
                    className: "docx-preview",
                    breakPage: true,
                    ignoreFonts: false,
                  });
                } catch (error) {
                  console.error("预览失败：", error);
                  // 错误情况下，显示友好提示（避免执行后续代码）
                  if (previewContent) {
                    previewContent.innerHTML = `<p style="color: red;">无法预览文件：${(error as Error).message}</p>`;
                  }
                }

              });
            }
          } else {
            // fileListDiv.innerHTML = '<p>这个文件夹是空的</p>';
          }
        }
      } catch (error) {
        // fileListDiv.innerHTML = `<p style="color:red;">出错啦: ${error}</p>`;
      }
    });
  }
});


