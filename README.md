# Page2MD 浏览器扩展

一个支持Chrome和Edge浏览器的扩展，可以将页面元素转换为Markdown格式，特别支持LaTeX数学公式和Mermaid图的识别。

## 功能特性

- ✅ 通过光标圈选页面元素内容
- ✅ 将HTML内容识别为Markdown格式
- ✅ 支持LaTeX数学公式识别（MathML、KaTeX、MathJax、源码代码块）
- ✅ 支持Mermaid图识别（已渲染SVG和源码代码块）
- ✅ 一键复制功能
- ✅ 支持扩展图标点击和右键菜单两种触发方式

## 安装方法

### Chrome浏览器

1. 打开Chrome浏览器，访问 `chrome://extensions/`
2. 开启右上角的"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择本扩展的目录

### Edge浏览器

1. 打开Edge浏览器，访问 `edge://extensions/`
2. 开启左下角的"开发人员模式"
3. 点击"加载解压缩的扩展"
4. 选择本扩展的目录

## 使用方法

### 方式一：点击扩展图标

1. 在任意网页上，点击浏览器工具栏中的扩展图标
2. 页面进入选择模式，光标变为十字形
3. 按住鼠标左键拖动，选择需要转换的页面元素
4. 松开鼠标，转换结果会自动显示在弹出窗口中
5. 点击"复制"按钮将结果复制到剪贴板

### 方式二：右键菜单

1. 在任意网页上，右键点击页面
2. 选择"转换为Markdown"菜单项
3. 页面进入选择模式，按上述步骤操作

### 快捷键

- 在选择模式下，按 `Esc` 键可以取消选择

## 图标生成

扩展需要图标文件才能正常显示。请使用以下方法之一生成图标：

### 方法一：使用Node.js脚本（推荐）

```bash
npm install canvas
node generate-icons.js
```

### 方法二：使用HTML工具

1. 在浏览器中打开 `create_icons.html`
2. 图标会自动下载到下载文件夹
3. 将下载的图标文件移动到 `icons/` 目录

### 方法三：手动创建

在 `icons/` 目录下放置以下尺寸的PNG图标：
- `icon16.png` (16x16像素)
- `icon48.png` (48x48像素)
- `icon128.png` (128x128像素)

可以使用在线工具生成：
- https://www.favicon-generator.org/
- https://realfavicongenerator.net/

## 技术实现

### 核心依赖

- **Turndown**: HTML到Markdown转换库（已包含在 `libs/` 目录）

### 文件结构

```
Page2MD/
├── manifest.json          # 扩展配置
├── background.js          # 后台服务脚本
├── content.js             # 内容脚本（选择与转换逻辑）
├── popup.html             # 弹出窗口UI
├── popup.js               # 弹出窗口逻辑
├── popup.css              # 弹出窗口样式
├── libs/
│   └── turndown.js        # Turndown库
├── icons/                 # 扩展图标
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md              # 本文件
```

### LaTeX识别支持

- MathML元素（`<math>`标签）
- KaTeX渲染的公式（通过data属性识别）
- MathJax渲染的公式（通过script标签识别）
- 源码中的LaTeX代码块（`$$...$$`, `\(...\)`, `\[...\]`）

### Mermaid识别支持

- 已渲染的Mermaid SVG（从data属性提取源码）
- 源码中的Mermaid代码块（`````mermaid`）

## 开发说明

### 调试

1. 在扩展管理页面，点击扩展的"检查视图"链接
2. 使用浏览器开发者工具调试content script和popup
3. 查看控制台输出以排查问题

### 权限说明

扩展需要以下权限：
- `activeTab`: 访问当前活动标签页
- `contextMenus`: 创建右键菜单
- `clipboardWrite`: 写入剪贴板
- `notifications`: 显示通知提示

## 已知限制

1. 对于已渲染的Mermaid图，如果无法从DOM属性提取源码，可能无法完全还原
2. 复杂的MathML结构可能需要手动调整
3. 某些动态加载的内容可能无法被正确选择

## 打包扩展

扩展开发完成后，需要打包成 `.crx`（Chrome）或 `.appx`（Edge）格式才能分发。

详细打包步骤请参考 [PACKAGING.md](PACKAGING.md)

### 快速打包

1. 运行打包检查脚本：
   ```bash
   ./package.sh
   ```

2. 在浏览器中打包：
   - **Chrome**: 打开 `chrome://extensions/` → 点击"打包扩展程序"
   - **Edge**: 打开 `edge://extensions/` → 点击"打包扩展"

3. 打包后的文件会生成在扩展目录的上一级目录

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！

