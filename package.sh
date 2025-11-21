#!/bin/bash

# 扩展打包脚本
# 用于自动检查文件完整性并指导打包过程

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "=========================================="
echo "  扩展打包准备检查"
echo "=========================================="
echo ""

# 检查必需文件
REQUIRED_FILES=(
  "manifest.json"
  "background.js"
  "content.js"
  "popup.html"
  "popup.js"
  "popup.css"
  "libs/turndown.js"
  "icons/icon16.png"
  "icons/icon48.png"
  "icons/icon128.png"
)

MISSING_FILES=()

echo "检查必需文件..."
for file in "${REQUIRED_FILES[@]}"; do
  if [ -f "$file" ]; then
    echo -e "${GREEN}✓${NC} $file"
  else
    echo -e "${RED}✗${NC} $file (缺失)"
    MISSING_FILES+=("$file")
  fi
done

echo ""

if [ ${#MISSING_FILES[@]} -ne 0 ]; then
  echo -e "${RED}错误: 以下文件缺失，请先补充：${NC}"
  for file in "${MISSING_FILES[@]}"; do
    echo "  - $file"
  done
  echo ""
  echo "提示："
  echo "  - 图标文件可以使用 create_icons.html 生成"
  echo "  - 或运行: node generate-icons.js (需要安装canvas)"
  exit 1
fi

echo -e "${GREEN}所有必需文件检查通过！${NC}"
echo ""

# 检查manifest.json版本号
VERSION=$(grep -o '"version": "[^"]*"' manifest.json | cut -d'"' -f4)
echo "当前版本号: $VERSION"
echo ""

# 检查是否有未提交的更改（如果使用git）
if [ -d ".git" ]; then
  if [ -n "$(git status --porcelain)" ]; then
    echo -e "${YELLOW}警告: 检测到未提交的更改${NC}"
    echo ""
  fi
fi

# 显示打包说明
echo "=========================================="
echo "  打包步骤"
echo "=========================================="
echo ""
echo "Chrome浏览器："
echo "  1. 打开 chrome://extensions/"
echo "  2. 开启'开发者模式'"
echo "  3. 点击'打包扩展程序'"
echo "  4. 选择扩展目录: $(pwd)"
echo "  5. 点击'打包扩展程序'"
echo ""
echo "Edge浏览器："
echo "  1. 打开 edge://extensions/"
echo "  2. 开启'开发人员模式'"
echo "  3. 点击'打包扩展'"
echo "  4. 选择扩展目录: $(pwd)"
echo "  5. 点击'打包扩展'"
echo ""
echo "打包后的文件将生成在: $(dirname $(pwd))"
echo ""
echo -e "${GREEN}准备就绪，可以开始打包！${NC}"

