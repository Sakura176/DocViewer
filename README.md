# DocViewer 文档预览工具
## 一、项目简介
本项目是一个跨平台的文档预览工具，基于Tauri（桌面应用框架）实现。主要用于完成各类文档的预览和office文档的内部文件查看功能。

## 二、功能特性
本地文件夹选择：通过Tauri的dialog插件选择本地文件夹。
docx文件过滤：自动扫描文件夹中的docx文件，展示文件列表（忽略非docx文件）。
文档预览：使用docx-preview解析docx文件，支持分页显示、保留原字体、图片渲染等功能。
错误处理：处理文件不存在、无权限读取、文件损坏等错误，显示友好提示。
## 三、环境要求
前端：Node.js 18+、pnpm 8+、TypeScript 5+。
后端：Rust 1.70+（Tauri依赖）。
工具：Tauri CLI（cargo install tauri-cli）。
## 四、安装与运行
1. 克隆仓库
Bash
git clone https://github.com/Sakura176/DocViewer.git
cd DocViewer
1. 安装前端依赖
Bash
pnpm install
1. 运行开发服务器
Bash
cargo tauri dev
（首次运行会下载Rust依赖，耗时较长）

## 五、使用说明
1. 选择文件夹
点击应用中的**“选择文件夹”**按钮，选择包含docx文件的本地文件夹（如C:\Users\Admin\Documents）。

2. 查看文件列表
文件夹中的docx文件会显示在文件列表中（非docx文件会被过滤）。

3. 预览文档
点击文件列表中的docx文件，右侧预览区域会展示文档内容（支持滚动分页）。

## 六、代码结构说明
```
DocViewer/
├── src/                     # 前端代码（TypeScript/HTML/CSS）
│   ├── main.ts              # 核心逻辑（文件夹选择、文件列表渲染、预览处理）
│   ├── index.html           # 应用入口HTML
│   ├── styles.css           # 样式文件（文件列表、预览区域）
│   └── assets/              # 静态资源（如docx图标）
├── src-tauri/               # 后端Rust代码
│   ├── main.rs              # 后端逻辑（文件读取、文件夹扫描）
│   ├── tauri.conf.json      # Tauri配置（权限、窗口设置）
│   └── Cargo.toml           # Rust依赖配置
└── package.json             # 前端依赖配置
```
## 七、核心代码说明
1. 前端（main.ts）
文件夹选择：使用@tauri-apps/plugin-dialog的open方法打开文件夹选择对话框。
文件列表渲染：调用后端get_files接口获取文件夹中的docx文件列表，动态生成HTML。
文档预览：调用后端read_file接口获取docx文件的二进制数据，转换为ArrayBuffer后，用docx-preview的renderAsync方法渲染预览。
2. 后端（main.rs）
获取文件列表（get_files）：遍历文件夹中的文件，过滤出docx文件，返回文件路径、名称和扩展名。
读取文件（read_file）：读取docx文件的二进制数据（Vec<u8>），返回给前端（Tauri自动转换为Uint8Array）。
八、常见问题解决
1. 错误：Can't find end of central directory
原因：docx文件损坏或不是标准ZIP格式（docx本质是ZIP压缩包）。
解决：使用正确的docx文件（如用Word创建的文档），或重新下载文件。
2. 错误：ArrayBuffer类型错误
原因：后端返回数据类型不正确（如手动序列化Vec<u8>为JSON数组），或Tauri序列化配置错误。
解决：
后端直接返回Vec<u8>（未手动序列化）；
确认tauri.conf.json中的serializer为msgpack（支持二进制数据）。
3. 错误：无权限读取文件
原因：Tauri的文件系统权限配置不足。
解决：修改tauri.conf.json中的fs.scope，允许读取目标文件夹：
```Json
  {
    "tauri": {
      "allowlist": {
        "fs": {
          "read": true,
          "scope": ["$HOME/**"] // 允许读取用户主目录下的所有文件
        }
      }
    }
  }
```
## TODO 列表（待优化/扩展功能）
+ [ ] 支持图像预览
+ [ ] 支持PDF预览
+ [ ] 支持word内部文件查看

## 九、贡献指南
Fork本仓库；
创建 feature 分支（git checkout -b feature/xxx）；
提交修改（git commit -am '添加xxx功能'）；
推送到分支（git push origin feature/xxx）；
提交Pull Request。
## 十、版权信息
本项目采用MIT License，详情请查看LICENSE文件。

## 十一、联系方式
仓库地址：https://github.com/your-repo/tauri-word-preview