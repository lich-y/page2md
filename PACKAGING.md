# 扩展打包指南

本指南说明如何将扩展打包成Chrome和Edge浏览器可安装的扩展包。

## 打包前准备

### 1. 确保所有文件完整

打包前请确认以下文件存在：

```
Page2MD/
├── manifest.json          ✅ 必需
├── background.js          ✅ 必需
├── content.js             ✅ 必需
├── popup.html             ✅ 必需
├── popup.js               ✅ 必需
├── popup.css              ✅ 必需
├── libs/
│   └── turndown.js        ✅ 必需
└── icons/
    ├── icon16.png         ✅ 必需
    ├── icon48.png         ✅ 必需
    └── icon128.png        ✅ 必需
```

### 2. 生成图标（如果还没有）

如果图标文件不存在，请先生成：
- 使用 `create_icons.html` 在浏览器中生成
- 或使用 `node generate-icons.js`（需要安装canvas）

## Chrome扩展打包

### 方法一：使用Chrome浏览器打包（推荐）

1. **打开扩展管理页面**
   - 访问 `chrome://extensions/`
   - 确保"开发者模式"已开启

2. **打包扩展**
   - 点击"打包扩展程序"按钮
   - 在"扩展程序根目录"中选择本扩展的目录（`/Users/lichenyang/Downloads/demo`）
   - "私有密钥文件"留空（首次打包）
   - 点击"打包扩展程序"

3. **获取打包文件**
   - 打包成功后，会在扩展目录的**上一级目录**生成：
     - `Page2MD.crx` - Chrome扩展包（可直接安装）
     - `Page2MD.pem` - 私钥文件（**请妥善保管，用于后续更新**）

4. **安装打包的扩展**
   - 将 `Page2MD.crx` 文件拖拽到 `chrome://extensions/` 页面即可安装
   - 或右键 `Page2MD.crx` 文件，选择"打开方式" → Chrome浏览器

### 方法二：使用命令行工具

如果安装了Chrome的命令行工具，可以使用：

```bash
# 在扩展目录的上一级目录执行
chrome --pack-extension=/Users/lichenyang/Downloads/demo \
       --pack-extension-key=/path/to/Page2MD.pem
```

## Edge扩展打包

### 方法一：使用Edge浏览器打包

1. **打开扩展管理页面**
   - 访问 `edge://extensions/`
   - 确保"开发人员模式"已开启

2. **打包扩展**
   - 点击"打包扩展"按钮
   - 在"扩展位置"中选择本扩展的目录
   - "私有密钥文件"留空（首次打包）
   - 点击"打包扩展"

3. **获取打包文件**
   - 打包成功后，会在扩展目录的**上一级目录**生成：
     - `Page2MD.appx` 或 `Page2MD.zip` - Edge扩展包
     - `Page2MD.pem` - 私钥文件

### 方法二：使用Chrome打包（兼容）

Edge扩展可以使用Chrome的打包方式，生成的 `.crx` 文件在Edge中也可以使用。

## 使用脚本自动打包

我提供了一个自动化打包脚本，可以简化打包过程：

```bash
# 运行打包脚本
./package.sh
```

或手动执行：

```bash
# 检查文件完整性
# 打包扩展（需要Chrome/Edge浏览器）
```

## 打包后的文件说明

### .crx 文件（Chrome扩展包）
- 可以直接分发给用户安装
- 用户拖拽到 `chrome://extensions/` 即可安装
- 适用于Chrome浏览器

### .appx 或 .zip 文件（Edge扩展包）
- Edge专用的扩展包格式
- 适用于Edge浏览器

### .pem 文件（私钥）
- **非常重要！请妥善保管**
- 用于后续更新扩展时签名
- 如果丢失，将无法更新已发布的扩展
- 建议备份到安全位置

## 发布到应用商店

### Chrome Web Store

1. **准备材料**
   - 扩展包（.crx或.zip）
   - 应用图标（128x128 PNG）
   - 应用截图（至少1张，最多5张）
   - 详细描述
   - 隐私政策（如果扩展收集数据）

2. **提交步骤**
   - 访问 [Chrome Web Store开发者控制台](https://chrome.google.com/webstore/devconsole)
   - 支付一次性注册费（$5）
   - 创建新应用
   - 上传扩展包
   - 填写应用信息
   - 提交审核

### Microsoft Edge Add-ons

1. **准备材料**
   - 扩展包（.appx或.zip）
   - 应用图标和截图
   - 应用描述

2. **提交步骤**
   - 访问 [Microsoft Edge Add-ons开发者中心](https://partner.microsoft.com/dashboard/microsoftedge/overview)
   - 注册开发者账号（免费）
   - 创建新扩展
   - 上传扩展包
   - 填写信息并提交审核

## 本地安装测试

打包后，可以在本地测试安装：

### Chrome
1. 打开 `chrome://extensions/`
2. 开启"开发者模式"
3. 将 `.crx` 文件拖拽到页面
4. 确认安装

### Edge
1. 打开 `edge://extensions/`
2. 开启"开发人员模式"
3. 将 `.appx` 或 `.zip` 文件拖拽到页面
4. 确认安装

## 常见问题

### Q: 打包时提示缺少文件？
A: 检查所有必需文件是否存在，特别是图标文件。

### Q: 打包后无法安装？
A: 
- 确保浏览器开启了开发者模式
- 检查扩展包是否完整
- 尝试重新打包

### Q: 如何更新已发布的扩展？
A: 
- 使用相同的 `.pem` 私钥文件重新打包
- 在 `manifest.json` 中更新版本号
- 上传新版本到应用商店

### Q: 可以同时支持Chrome和Edge吗？
A: 可以！使用相同的代码和打包方式，两个浏览器都支持。

## 注意事项

1. **版本号管理**
   - 每次更新时，记得在 `manifest.json` 中更新 `version` 字段
   - 使用语义化版本号（如 1.0.0, 1.0.1, 1.1.0）

2. **私钥安全**
   - `.pem` 文件包含扩展的签名密钥
   - 不要将私钥提交到版本控制系统
   - 建议添加到 `.gitignore`

3. **测试**
   - 打包前务必充分测试扩展功能
   - 在不同网站上测试选择功能
   - 测试LaTeX和Mermaid识别功能

4. **文件大小**
   - 检查打包后的文件大小
   - 如果过大，考虑优化资源文件

