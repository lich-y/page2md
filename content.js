// 防止脚本重复注入
if (window.__page2md_injected__) {
  console.log('Page2MD already injected, skipping');
} else {
  window.__page2md_injected__ = true;

// 选择模式状态
let isSelectionMode = false;
let selectionOverlay = null;
let selectedElement = null;
let hoveredElement = null;
let highlightBox = null;
let hintBox = null;
let sidebarPanel = null;

// 防抖控制
let debounceTimer = null;
const DEBOUNCE_DELAY = 50;

// 初始化Turndown
let turndownService = null;

// 增强的Turndown初始化
function initTurndown() {
  if (typeof TurndownService === 'undefined') {
    console.error('TurndownService not loaded');
    return false;
  }
  
  try {
    turndownService = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced',
      bulletListMarker: '-',
      br: '\n',
      emDelimiter: '*',
      strongDelimiter: '**',
      blankReplacement: function (content, node) {
        return node.isBlock ? '\n\n' : ''
      },
      defaultReplacement: function (content, node) {
        return node.isBlock ? '\n\n' + content + '\n\n' : content
      }
    });
    
    // 设置增强的自定义规则
    setupEnhancedRules();
    
    console.log('Enhanced Turndown service initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing Turndown service:', error);
    return false;
  }
}

// 增强的自定义规则
function setupEnhancedRules() {
  if (!turndownService) return;

  // ==================== 增强标题规则 ====================
  turndownService.addRule('enhancedHeadings', {
    filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    replacement: function (content, node) {
      const level = parseInt(node.nodeName.charAt(1));
      const prefix = '#'.repeat(level);
      const cleanedContent = content.trim();
      return `\n${prefix} ${cleanedContent}\n`;
    }
  });

  // 处理基于 font-size 的伪标题（如 div.heading, .title 等）
  turndownService.addRule('fontSizeHeadings', {
    filter: function(node) {
      if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(node.nodeName)) return false;
      
      const classList = node.className || '';
      const id = node.id || '';
      
      const headingClasses = ['title', 'heading', 'header', 'headline', 'subtitle'];
      const hasHeadingClass = headingClasses.some(cls => 
        classList.toLowerCase().includes(cls) || id.toLowerCase().includes(cls)
      );
      
      if (!hasHeadingClass) return false;
      
      const style = window.getComputedStyle(node);
      const fontSize = parseFloat(style.fontSize);
      const fontWeight = style.fontWeight;
      
      if (fontSize > 18 || fontWeight === 'bold' || fontWeight === '700') {
        return true;
      }
      
      return false;
    },
    replacement: function (content, node) {
      const style = window.getComputedStyle(node);
      const fontSize = parseFloat(style.fontSize);
      
      let level = 3;
      if (fontSize > 28) level = 1;
      else if (fontSize > 24) level = 2;
      else if (fontSize > 20) level = 3;
      else if (fontSize > 18) level = 4;
      
      const prefix = '#'.repeat(level);
      const cleanedContent = content.trim();
      return `\n${prefix} ${cleanedContent}\n`;
    }
  });

  // ==================== 增强列表规则 ====================
  // 有序列表增强
  turndownService.addRule('enhancedOrderedList', {
    filter: 'ol',
    replacement: function (content, node) {
      const items = content.trim().split('\n').filter(item => item.trim());
      const start = node.getAttribute('start') ? parseInt(node.getAttribute('start')) : 1;
      
      let result = '\n';
      items.forEach((item, index) => {
        if (item.startsWith('- ')) {
          item = item.substring(2);
        }
        const num = start + index;
        result += `${num}. ${item.trim()}\n`;
      });
      return result + '\n';
    }
  });

  // 无序列表增强
  turndownService.addRule('enhancedUnorderedList', {
    filter: 'ul',
    replacement: function (content, node) {
      const items = content.trim().split('\n').filter(item => item.trim());
      
      let result = '\n';
      items.forEach(item => {
        if (!item.startsWith('- ')) {
          result += `- ${item.trim()}\n`;
        } else {
          result += `${item.trim()}\n`;
        }
      });
      return result + '\n';
    }
  });

  // 嵌套列表处理
  turndownService.addRule('nestedListItem', {
    filter: 'li',
    replacement: function (content, node, options) {
      content = content
        .replace(/^\n+/, '')
        .replace(/\n+$/, '')
        .replace(/\n/gm, '\n    ');
      
      let prefix = options.bulletListMarker + ' ';
      const parent = node.parentNode;
      
      if (parent.nodeName === 'OL') {
        const start = parent.getAttribute('start');
        const index = Array.prototype.indexOf.call(parent.children, node);
        prefix = (start ? Number(start) + index : index + 1) + '. ';
      }
      
      const depth = getListDepth(node);
      const indent = '    '.repeat(depth);
      
      return indent + prefix + content + (node.nextSibling && !/\n$/.test(content) ? '\n' : '');
    }
  });

  // ==================== 增强代码块规则 ====================
  // 处理 pre > code 结构
  turndownService.addRule('enhancedCodeBlock', {
    filter: function (node) {
      const isPreCode = node.nodeName === 'PRE' && 
        (node.querySelector('code') || node.querySelector('[class*="language-"]'));
      const isHighlighted = node.classList && (
        node.classList.contains('highlight') ||
        node.classList.contains('code-block') ||
        node.classList.contains('sourceCode')
      );
      return isPreCode || isHighlighted || node.nodeName === 'PRE';
    },
    replacement: function (content, node) {
      let language = '';
      
      const codeElement = node.querySelector('code');
      if (codeElement) {
        const classList = codeElement.className || '';
        const langMatch = classList.match(/language-(\w+)/);
        if (langMatch) {
          language = langMatch[1];
        }
      }
      
      if (!language && node.className) {
        const classList = node.className;
        const langMatch = classList.match(/language-(\w+)/);
        if (langMatch) {
          language = langMatch[1];
        }
      }
      
      if (codeElement && !language) {
        const textContent = codeElement.textContent || '';
        if (textContent.includes('```')) {
          const fenceMatch = textContent.match(/```(\w+)/);
          if (fenceMatch) {
            language = fenceMatch[1];
          }
        }
      }
      
      let codeContent = content;
      if (codeElement) {
        codeContent = codeElement.textContent || content;
      }
      
      codeContent = codeContent.trim();
      
      return `\n\`\`\`${language}\n${codeContent}\n\`\`\`\n`;
    }
  });

  // 行内代码增强
  turndownService.addRule('enhancedInlineCode', {
    filter: function (node) {
      const hasCodeClass = node.classList && (
        node.classList.contains('code') ||
        node.classList.contains('inline-code') ||
        Array.from(node.classList).some(cls => cls.includes('token'))
      );
      return node.nodeName === 'CODE' || hasCodeClass;
    },
    replacement: function (content, node) {
      const parent = node.parentNode;
      if (parent && (parent.nodeName === 'PRE' || parent.classList?.contains('code-block'))) {
        return content;
      }
      
      const trimmedContent = content.trim();
      if (trimmedContent.includes('`')) {
        return `\`\` ${trimmedContent} \`\``;
      }
      
      return `\`${trimmedContent}\``;
    }
  });

  // ==================== 增强表格规则 ====================
  turndownService.addRule('enhancedTable', {
    filter: 'table',
    replacement: function (content, node) {
      const rows = node.querySelectorAll('tr');
      if (rows.length === 0) return '';
      
      const tableData = [];
      const colWidths = [];
      
      rows.forEach((row, rowIndex) => {
        const cells = row.querySelectorAll('th, td');
        const rowData = [];
        
        cells.forEach((cell, colIndex) => {
          let cellContent = cell.textContent.trim();
          
          cellContent = cellContent
            .replace(/\n/g, ' ')
            .replace(/\|/g, '\\|')
            .replace(/\s+/g, ' ')
            .trim();
          
          if (!cellContent) cellContent = ' ';
          
          rowData.push(cellContent);
          
          if (!colWidths[colIndex] || cellContent.length > colWidths[colIndex]) {
            colWidths[colIndex] = Math.max(cellContent.length, 3);
          }
        });
        
        if (rowData.length > 0) {
          tableData.push(rowData);
        }
      });
      
      if (tableData.length === 0) return '';
      
      const numCols = Math.max(...tableData.map(row => row.length));
      
      let markdown = '\n';
      
      tableData.forEach((row, rowIndex) => {
        while (row.length < numCols) row.push(' ');
        
        const paddedRow = row.map((cell, i) => {
          const width = colWidths[i] || 3;
          return ' ' + cell.padEnd(width, ' ') + ' ';
        });
        
        markdown += '|' + paddedRow.join('|') + '|\n';
        
        if (rowIndex === 0) {
          const separatorRow = row.map((_, i) => {
            const width = colWidths[i] || 3;
            return ' ' + '-'.repeat(width) + ' ';
          });
          markdown += '|' + separatorRow.join('|') + '|\n';
        }
      });
      
      return markdown + '\n';
    }
  });

  // ==================== LaTeX 公式规则 ====================
  // 处理MathML元素
  turndownService.addRule('mathml', {
    filter: function(node) {
      return node.nodeName === 'MATH' || 
             (node.nodeName === 'SPAN' && node.classList.contains('math'));
    },
    replacement: function(content, node) {
      const latex = extractLaTeXFromNode(node);
      if (latex) {
        return `$$${latex}$$`;
      }
      return content;
    }
  });

  // 处理KaTeX渲染的公式
  turndownService.addRule('katex', {
    filter: function(node) {
      if (node.getAttribute('data-processed-by')) return false;
      
      return node.classList && (
        node.classList.contains('katex') ||
        node.classList.contains('katex-display') ||
        node.classList.contains('katex-html')
      );
    },
    replacement: function(content, node) {
      node.setAttribute('data-processed-by', 'katex');
      
      const latex = extractLaTeXFromKaTeX(node);
      if (latex) {
        return node.classList.contains('katex-display') ? `$$${latex}$$` : `\\(${latex}\\)`;
      }
      return '';
    }
  });

  // 处理MathJax渲染的公式
  turndownService.addRule('mathjax', {
    filter: function(node) {
      if (node.getAttribute('data-processed-by')) return false;
      
      return node.classList && (
        node.classList.contains('MathJax') ||
        node.classList.contains('MathJax_Display') ||
        node.classList.contains('mjx-chtml') ||
        node.classList.contains('MJXc-display')
      );
    },
    replacement: function(content, node) {
      node.setAttribute('data-processed-by', 'mathjax');
      
      const latex = extractLaTeXFromMathJax(node);
      if (latex) {
        const isDisplay = node.classList.contains('MathJax_Display') || 
                         node.classList.contains('MJXc-display') ||
                         node.classList.contains('mjx-display');
        return isDisplay ? `$$${latex}$$` : `\\(${latex}\\)`;
      }
      return '';
    }
  });

  // 处理Mermaid图表
  turndownService.addRule('mermaid', {
    filter: function(node) {
      return node.classList && (
        node.classList.contains('mermaid') ||
        (node.nodeName === 'SVG' && node.closest('.mermaid'))
      );
    },
    replacement: function(content, node) {
      const mermaidCode = extractMermaidCode(node);
      if (mermaidCode) {
        return `\`\`\`mermaid\n${mermaidCode}\n\`\`\``;
      }
      return content;
    }
  });

  // 处理SVG中的LaTeX公式
  turndownService.addRule('svg-latex', {
    filter: function(node) {
      if (node.getAttribute('data-processed-by')) return false;
      
      if (node.nodeName === 'SVG') {
        const parent = node.parentElement;
        if (parent && parent.getAttribute('data-processed-by')) {
          return false;
        }
        
        if (node.closest('.MathJax') || 
            node.closest('[data-mjx-latex]') ||
            node.closest('[class*="MathJax"]') ||
            (node.getAttribute && node.getAttribute('aria-hidden') === 'true' && node.getAttribute('role') === 'img')) {
          return true;
        }
        
        if (node.classList && (
          node.classList.contains('katex-svg') ||
          node.closest('.katex')
        )) {
          return true;
        }
        
        if (parent) {
          if (parent.classList && (
            parent.classList.contains('MathJax') ||
            parent.classList.contains('MathJax_Display') ||
            Array.from(parent.classList).some(cls => cls.includes('MathJax'))
          )) {
            return true;
          }
          
          if (parent.getAttribute('data-mjx-latex') ||
              parent.getAttribute('data-latex') ||
              parent.querySelector('[data-original]') ||
              parent.querySelector('script[type="math/tex"]')) {
            return true;
          }
        }
      }
      return false;
    },
    replacement: function(content, node) {
      node.setAttribute('data-processed-by', 'svg-latex');
      
      let container = node.parentElement;
      let depth = 0;
      const maxDepth = 10;
      
      while (container && depth < maxDepth) {
        const mathjaxLatex = extractLaTeXFromMathJax(container);
        if (mathjaxLatex) {
          const isDisplay = container.classList && (
            container.classList.contains('MathJax_Display') ||
            container.classList.contains('mjx-display')
          );
          return isDisplay ? `$$${mathjaxLatex}$$` : `\\(${mathjaxLatex}\\)`;
        }
        
        const katexLatex = extractLaTeXFromKaTeX(container);
        if (katexLatex) {
          const isDisplay = container.classList && container.classList.contains('katex-display');
          return isDisplay ? `$$${katexLatex}$$` : `\\(${katexLatex}\\)`;
        }
        
        if (container.getAttribute && container.getAttribute('data-latex')) {
          return `$$${container.getAttribute('data-latex')}$$`;
        }
        
        if (container.querySelector) {
          const script = container.querySelector('script[type="math/tex"], script[type="math/tex; mode=display"]');
          if (script) {
            const latex = cleanLatexString(script.textContent.trim());
            if (latex) {
              const isDisplay = script.getAttribute('type') === 'math/tex; mode=display';
              return isDisplay ? `$$${latex}$$` : `\\(${latex}\\)`;
            }
          }
        }
        
        container = container.parentElement;
        depth++;
      }
      
      if (node.getAttribute && node.getAttribute('data-latex')) {
        return `$$${cleanLatexString(node.getAttribute('data-latex'))}$$`;
      }
      
      return '';
    }
  });

  // ==================== 额外增强规则 ====================
  // 处理引用块
  turndownService.addRule('enhancedBlockquote', {
    filter: 'blockquote',
    replacement: function (content) {
      const lines = content.trim().split('\n');
      const quotedLines = lines.map(line => line.trim() ? `> ${line.trim()}` : '>');
      return '\n' + quotedLines.join('\n') + '\n\n';
    }
  });

  // 处理水平线
  turndownService.addRule('enhancedHr', {
    filter: 'hr',
    replacement: function () {
      return '\n\n---\n\n';
    }
  });

  // 处理图片增强
  turndownService.addRule('enhancedImage', {
    filter: 'img',
    replacement: function (content, node) {
      const alt = node.alt || '';
      const src = node.getAttribute('src') || '';
      const title = node.title || '';
      
      if (!src) return '';
      
      let markdown = `![${alt}](${src}`;
      if (title) {
        markdown += ` "${title}"`;
      }
      markdown += ')';
      
      return markdown;
    }
  });

  // 处理链接增强
  turndownService.addRule('enhancedLink', {
    filter: 'a',
    replacement: function (content, node) {
      const href = node.getAttribute('href') || '';
      const title = node.title || '';
      
      if (!href || href.startsWith('javascript:')) {
        return content;
      }
      
      if (!content || content.trim() === '') {
        return href;
      }
      
      let markdown = `[${content}](${href}`;
      if (title) {
        markdown += ` "${title}"`;
      }
      markdown += ')';
      
      return markdown;
    }
  });

  // 处理删除线
  turndownService.addRule('strikethrough', {
    filter: ['del', 's', 'strike'],
    replacement: function (content) {
      return `~~${content}~~`;
    }
  });

  // 处理标记/高亮
  turndownService.addRule('mark', {
    filter: 'mark',
    replacement: function (content) {
      return `==${content}==`;
    }
  });

  // 处理上标
  turndownService.addRule('superscript', {
    filter: 'sup',
    replacement: function (content) {
      return `^${content}^`;
    }
  });

  // 处理下标
  turndownService.addRule('subscript', {
    filter: 'sub',
    replacement: function (content) {
      return `~${content}~`;
    }
  });

  // 处理键盘输入
  turndownService.addRule('kbd', {
    filter: 'kbd',
    replacement: function (content) {
      return `<kbd>${content}</kbd>`;
    }
  });
}

// 辅助函数：获取列表嵌套深度
function getListDepth(node) {
  let depth = 0;
  let current = node.parentNode;
  
  while (current) {
    if (current.nodeName === 'UL' || current.nodeName === 'OL') {
      depth++;
    }
    current = current.parentNode;
  }
  
  return Math.max(0, depth - 1);
}

// 从MathML节点提取LaTeX
function extractLaTeXFromNode(node) {
  if (node.nodeName === 'MATH') {
    if (node.getAttribute('data-latex')) {
      return node.getAttribute('data-latex');
    }
    const annotation = node.querySelector('annotation[encoding="application/x-tex"]');
    if (annotation) {
      return annotation.textContent.trim();
    }
    return convertMathMLToLaTeX(node);
  }
  return null;
}

// 简单的MathML到LaTeX转换
function convertMathMLToLaTeX(node) {
  let latex = '';
  for (let child of node.childNodes) {
    if (child.nodeType === 1) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'mi' || tag === 'mn' || tag === 'mo') {
        latex += child.textContent;
      } else if (tag === 'mfrac') {
        const num = child.querySelector('mrow, mi, mn');
        const den = child.querySelectorAll('mrow, mi, mn')[1];
        latex += `\\frac{${num ? num.textContent : ''}}{${den ? den.textContent : ''}}`;
      } else if (tag === 'msup') {
        const base = child.firstElementChild;
        const exp = child.lastElementChild;
        latex += `{${base ? base.textContent : ''}}^{${exp ? exp.textContent : ''}}`;
      } else if (tag === 'msub') {
        const base = child.firstElementChild;
        const sub = child.lastElementChild;
        latex += `{${base ? base.textContent : ''}}_{${sub ? sub.textContent : ''}}`;
      } else if (tag === 'msqrt') {
        latex += `\\sqrt{${child.textContent}}`;
      } else if (tag === 'mrow') {
        latex += `{${convertMathMLToLaTeX(child)}}`;
      }
    } else if (child.nodeType === 3) {
      latex += child.textContent;
    }
  }
  return latex;
}

// 从KaTeX节点提取LaTeX
function extractLaTeXFromKaTeX(node) {
  if (node.getAttribute('data-original')) {
    return cleanLatexString(node.getAttribute('data-original'));
  }
  
  const originalNode = node.querySelector('[data-original]') || 
                       node.parentElement?.querySelector('[data-original]');
  if (originalNode) {
    return cleanLatexString(originalNode.getAttribute('data-original'));
  }
  
  if (node.getAttribute('aria-label')) {
    const ariaLabel = node.getAttribute('aria-label');
    const match = ariaLabel.match(/公式[：:]\s*(.+)/);
    if (match) {
      return cleanLatexString(match[1]);
    }
    if (ariaLabel.includes('\\') || ariaLabel.includes('{') || ariaLabel.includes('}')) {
      return cleanLatexString(ariaLabel);
    }
  }
  
  if (node.previousElementSibling) {
    const prev = node.previousElementSibling;
    if (prev.tagName === 'NOSCRIPT' || prev.getAttribute('type') === 'math/tex') {
      return cleanLatexString(prev.textContent || prev.innerText);
    }
  }
  
  return null;
}

// 从MathJax节点提取LaTeX
function extractLaTeXFromMathJax(node) {
  const script = node.querySelector('script[type="math/tex"], script[type="math/tex; mode=display"]');
  if (script) {
    return cleanLatexString(script.textContent.trim());
  }
  
  if (node.getAttribute('data-mjx-latex')) {
    return cleanLatexString(node.getAttribute('data-mjx-latex'));
  }
  
  let current = node;
  let depth = 0;
  const maxDepth = 5;
  
  while (current && depth < maxDepth) {
    if (current.getAttribute && current.getAttribute('data-mjx-latex')) {
      return cleanLatexString(current.getAttribute('data-mjx-latex'));
    }
    
    if (current.querySelector) {
      const scriptInCurrent = current.querySelector('script[type="math/tex"], script[type="math/tex; mode=display"]');
      if (scriptInCurrent) {
        return cleanLatexString(scriptInCurrent.textContent.trim());
      }
    }
    
    if (current.getAttribute && current.getAttribute('data-latex')) {
      return cleanLatexString(current.getAttribute('data-latex'));
    }
    
    if (current.previousElementSibling) {
      const prev = current.previousElementSibling;
      if (prev.tagName === 'NOSCRIPT' || prev.getAttribute('type')?.includes('math/tex')) {
        return cleanLatexString(prev.textContent || prev.innerText);
      }
    }
    
    current = current.parentElement;
    depth++;
  }
  
  return null;
}

// 清理LaTeX字符串
function cleanLatexString(latex) {
  if (!latex) return null;
  
  latex = latex.trim();
  latex = latex.replace(/^(公式|LaTeX|Math|Equation)[：:\s]*/i, '');
  latex = latex.replace(/[：:\s]*(公式|LaTeX|Math|Equation)$/i, '');
  latex = latex.replace(/&nbsp;/g, ' ');
  latex = latex.replace(/&lt;/g, '<');
  latex = latex.replace(/&gt;/g, '>');
  latex = latex.replace(/&amp;/g, '&');
  latex = latex.replace(/\\([=+\-*()\[\]])/g, '$1');
  latex = latex.replace(/\\\\{2,}/g, '\\\\');
  latex = latex.replace(/[ \t]+/g, ' ');
  latex = latex.replace(/([^\\])\\+$/gm, '$1');
  
  return latex.trim();
}

// 从Mermaid节点提取代码
function extractMermaidCode(node) {
  if (node.getAttribute('data-diagram')) {
    return node.getAttribute('data-diagram');
  }
  
  const parent = node.closest('.mermaid');
  if (parent) {
    if (parent.getAttribute('data-mermaid')) {
      return parent.getAttribute('data-mermaid');
    }
    
    if (parent.getAttribute('data-processed')) {
      const processed = parent.getAttribute('data-processed');
      try {
        const data = JSON.parse(processed);
        if (data.code) return data.code;
      } catch (e) {}
    }
    
    if (parent.classList.contains('mermaid') && parent.textContent) {
      const text = parent.textContent.trim();
      if (text && !text.startsWith('<svg') && !text.includes('http')) {
        return text;
      }
    }
  }
  
  const prevScript = node.previousElementSibling;
  if (prevScript && prevScript.tagName === 'SCRIPT') {
    const scriptType = prevScript.getAttribute('type');
    if (scriptType && scriptType.includes('mermaid')) {
      return prevScript.textContent.trim();
    }
  }
  
  return null;
}

// ==================== 增强的选区体验 ====================

// 创建选择覆盖层
function createSelectionOverlay() {
  if (selectionOverlay) return;
  
  selectionOverlay = document.createElement('div');
  selectionOverlay.id = 'markdown-converter-overlay';
  selectionOverlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 999999;
    pointer-events: none;
  `;
  document.body.appendChild(selectionOverlay);
  
  createHintBox();
  createSelectionControls();
}

// 创建提示框（增强版）
function createHintBox() {
  if (hintBox) return;
  
  hintBox = document.createElement('div');
  hintBox.id = 'markdown-converter-hint';
  hintBox.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    z-index: 1000000;
    pointer-events: none;
    box-shadow: 0 4px 16px rgba(102, 126, 234, 0.4);
    animation: fadeInDown 0.3s ease-out;
    display: flex;
    align-items: center;
    gap: 8px;
  `;
  hintBox.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"></path>
      <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"></path>
      <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"></path>
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"></path>
    </svg>
    <div>
      <div style="font-weight: 600;">元素选择模式</div>
      <div style="font-size: 12px; opacity: 0.9;">移动鼠标选择元素 | 点击确认 | <strong>ESC</strong> 退出 | <strong>R</strong> 重新选择</div>
    </div>
  `;
  document.body.appendChild(hintBox);
  
  if (!document.getElementById('markdown-converter-styles')) {
    const style = document.createElement('style');
    style.id = 'markdown-converter-styles';
    style.textContent = `
      @keyframes fadeInDown {
        from { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes fadeIn {
        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
      }
    `;
    document.head.appendChild(style);
  }
}

// 创建选择控制按钮
function createSelectionControls() {
  const controls = document.createElement('div');
  controls.id = 'markdown-converter-controls';
  controls.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 10px;
    z-index: 1000000;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    animation: fadeInDown 0.3s ease-out 0.1s both;
  `;
  
  controls.innerHTML = `
    <button class="control-btn" data-action="reset" title="重新选择 (R)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
        <path d="M3 3v5h5"></path>
      </svg>
      重新选择
    </button>
    <button class="control-btn" data-action="cancel" title="取消 (ESC)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
      取消
    </button>
  `;
  
  const controlStyle = document.createElement('style');
  controlStyle.textContent = `
    .control-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 16px;
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      color: #333;
      transition: all 0.2s ease;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      pointer-events: auto;
    }
    .control-btn:hover {
      background: #667eea;
      color: white;
      border-color: #667eea;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
    }
    .control-btn:active {
      transform: translateY(0);
    }
  `;
  document.head.appendChild(controlStyle);
  
  controls.querySelectorAll('.control-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const action = btn.dataset.action;
      if (action === 'reset') {
        selectedElement = null;
        clearHighlight();
      } else if (action === 'cancel') {
        stopSelectionMode();
      }
    });
  });
  
  document.body.appendChild(controls);
  selectionOverlay._controls = controls;
}

// 清除高亮
function clearHighlight() {
  if (highlightBox) {
    highlightBox.remove();
    highlightBox = null;
  }
  document.querySelectorAll('.markdown-converter-hover').forEach(el => {
    el.classList.remove('markdown-converter-hover');
  });
  hoveredElement = null;
}

// 移除选择覆盖层
function removeSelectionOverlay() {
  if (selectionOverlay) {
    if (selectionOverlay._controls) {
      selectionOverlay._controls.remove();
    }
    selectionOverlay.remove();
    selectionOverlay = null;
  }
  if (hintBox) {
    hintBox.remove();
    hintBox = null;
  }
  clearHighlight();
}

// 获取元素在页面中的位置
function getElementPosition(element) {
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top + window.scrollY,
    left: rect.left + window.scrollX,
    bottom: rect.bottom + window.scrollY,
    right: rect.right + window.scrollX,
    width: rect.width,
    height: rect.height
  };
}

// 增强的元素高亮
function highlightElement(element) {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  
  debounceTimer = setTimeout(() => {
    doHighlightElement(element);
  }, DEBOUNCE_DELAY);
}

function doHighlightElement(element) {
  if (highlightBox) {
    highlightBox.remove();
    highlightBox = null;
  }
  
  document.querySelectorAll('.markdown-converter-hover').forEach(el => {
    el.classList.remove('markdown-converter-hover');
  });

  if (!element) return;

  element.classList.add('markdown-converter-hover');
  
  if (!document.getElementById('markdown-converter-hover-styles')) {
    const style = document.createElement('style');
    style.id = 'markdown-converter-hover-styles';
    style.textContent = `
      .markdown-converter-hover {
        outline: none !important;
        cursor: pointer !important;
        position: relative !important;
      }
    `;
    document.head.appendChild(style);
  }

  const rect = element.getBoundingClientRect();
  
  highlightBox = document.createElement('div');
  highlightBox.className = 'markdown-converter-highlight';
  highlightBox.style.cssText = `
    position: fixed;
    top: ${rect.top}px;
    left: ${rect.left}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    border: 2px solid #667eea;
    background: rgba(102, 126, 234, 0.08);
    pointer-events: none;
    z-index: 999998;
    box-sizing: border-box;
    transition: all 0.15s ease-out;
    border-radius: 4px;
  `;
  
  const cornerSize = 8;
  const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  corners.forEach(corner => {
    const cornerEl = document.createElement('div');
    cornerEl.style.cssText = `
      position: absolute;
      width: ${cornerSize * 2}px;
      height: ${cornerSize * 2}px;
      border-color: #667eea;
      border-style: solid;
      border-width: 3px;
      background: transparent;
    `;
    
    switch(corner) {
      case 'top-left':
        cornerEl.style.cssText += `top: -3px; left: -3px; border-right: none; border-bottom: none;`;
        break;
      case 'top-right':
        cornerEl.style.cssText += `top: -3px; right: -3px; border-left: none; border-bottom: none;`;
        break;
      case 'bottom-left':
        cornerEl.style.cssText += `bottom: -3px; left: -3px; border-right: none; border-top: none;`;
        break;
      case 'bottom-right':
        cornerEl.style.cssText += `bottom: -3px; right: -3px; border-left: none; border-top: none;`;
        break;
    }
    
    highlightBox.appendChild(cornerEl);
  });
  
  const infoBox = document.createElement('div');
  infoBox.style.cssText = `
    position: absolute;
    top: -28px;
    left: 0;
    background: #667eea;
    color: white;
    padding: 4px 10px;
    border-radius: 4px 4px 0 0;
    font-size: 12px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-weight: 500;
    white-space: nowrap;
  `;
  infoBox.textContent = `<${element.tagName.toLowerCase()}>`;
  highlightBox.appendChild(infoBox);
  
  document.body.appendChild(highlightBox);
}

// 智能查找元素（增强版）
function findElementAtPoint(x, y) {
  const elements = document.elementsFromPoint(x, y);
  
  if (elements.length === 0) {
    return null;
  }
  
  const excludedIds = [
    'markdown-converter-overlay',
    'markdown-converter-hint',
    'markdown-converter-highlight',
    'markdown-converter-controls',
    'page2md-sidebar'
  ];
  
  const filteredElements = elements.filter(el => {
    if (excludedIds.includes(el.id)) return false;
    if (el.closest('#page2md-sidebar')) return false;
    if (el.closest('#markdown-converter-overlay')) return false;
    return true;
  });
  
  if (filteredElements.length === 0) return null;
  
  const targetElement = filteredElements[0];
  
  const minSize = 20;
  const rect = targetElement.getBoundingClientRect();
  
  if (rect.width < minSize || rect.height < minSize) {
    const parentBlock = findParentBlockElement(targetElement);
    if (parentBlock) {
      return parentBlock;
    }
  }
  
  return targetElement;
}

// 查找合适的父级块元素
function findParentBlockElement(element) {
  const blockTags = ['DIV', 'SECTION', 'ARTICLE', 'MAIN', 'ASIDE', 'HEADER', 'FOOTER', 'NAV', 'UL', 'OL', 'TABLE', 'PRE', 'BLOCKQUOTE'];
  let current = element.parentElement;
  let depth = 0;
  const maxDepth = 5;
  
  while (current && depth < maxDepth) {
    if (blockTags.includes(current.nodeName)) {
      const rect = current.getBoundingClientRect();
      if (rect.width > 50 && rect.height > 50) {
        return current;
      }
    }
    current = current.parentElement;
    depth++;
  }
  
  return null;
}

// 启动选择模式（增强版）
function startSelectionMode() {
  if (isSelectionMode) return;
  
  isSelectionMode = true;
  createSelectionOverlay();
  
  document.body.style.cursor = 'crosshair';
  
  let lastX = -1;
  let lastY = -1;
  
  const handleMouseMove = (e) => {
    if (!isSelectionMode) return;
    
    const dx = Math.abs(e.clientX - lastX);
    const dy = Math.abs(e.clientY - lastY);
    
    if (dx < 3 && dy < 3) return;
    
    lastX = e.clientX;
    lastY = e.clientY;
    
    const element = findElementAtPoint(e.clientX, e.clientY);
    
    if (element && element !== hoveredElement) {
      hoveredElement = element;
      highlightElement(element);
    } else if (!element && hoveredElement) {
      hoveredElement = null;
      clearHighlight();
    }
  };

  const handleClick = (e) => {
    if (!isSelectionMode) {
      return;
    }
    
    e.preventDefault();
    e.stopPropagation();
    
    const element = findElementAtPoint(e.clientX, e.clientY);
    
    if (element) {
      selectedElement = element;
      processSelection();
      stopSelectionMode();
    } else {
      console.warn('No element found at click point');
    }
  };

  const handleKeyDown = (e) => {
    if (!isSelectionMode) return;
    
    if (e.key === 'Escape') {
      e.preventDefault();
      stopSelectionMode();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      selectedElement = null;
      clearHighlight();
    }
  };

  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown);
  
  selectionOverlay._handlers = {
    mousemove: handleMouseMove,
    click: handleClick,
    keydown: handleKeyDown
  };
}

// 停止选择模式
function stopSelectionMode() {
  if (!isSelectionMode) return;
  
  isSelectionMode = false;
  
  if (selectionOverlay && selectionOverlay._handlers) {
    document.removeEventListener('mousemove', selectionOverlay._handlers.mousemove, true);
    document.removeEventListener('click', selectionOverlay._handlers.click, true);
    document.removeEventListener('keydown', selectionOverlay._handlers.keydown);
    delete selectionOverlay._handlers;
  }
  
  document.body.style.cursor = '';
  
  removeSelectionOverlay();
  selectedElement = null;
  hoveredElement = null;
}

// 处理选中的内容
function processSelection() {
  if (!selectedElement) {
    console.error('No element selected');
    return;
  }

  console.log('Processing selection for element:', selectedElement);

  const container = document.createElement('div');
  
  try {
    const clonedElement = selectedElement.cloneNode(true);
    container.appendChild(clonedElement);
  } catch (e) {
    console.error('Error cloning element:', e);
    container.innerHTML = selectedElement.innerHTML;
  }

  detectAndPreserveLaTeXBlocks(container);
  detectAndPreserveMermaidBlocks(container);

  ensureTurndownAndConvert(container);
}

// 确保Turndown已初始化并执行转换
function ensureTurndownAndConvert(container) {
  if (typeof TurndownService === 'undefined') {
    console.warn('TurndownService not loaded, waiting...');
    let retries = 0;
    const maxRetries = 20;
    
    const checkTurndown = () => {
      if (typeof TurndownService !== 'undefined') {
        initTurndown();
        if (turndownService) {
          convertToMarkdown(container);
        } else {
          sendToPopup('错误: Turndown服务初始化失败');
        }
      } else if (retries < maxRetries) {
        retries++;
        setTimeout(checkTurndown, 50);
      } else {
        console.error('TurndownService failed to load after retries');
        sendToPopup('错误: Turndown库加载失败，请刷新页面后重试');
      }
    };
    
    checkTurndown();
    return;
  }

  if (!turndownService) {
    console.log('Initializing Turndown service...');
    initTurndown();
  }

  if (!turndownService) {
    console.error('Failed to initialize Turndown service');
    sendToPopup('错误: Turndown服务初始化失败');
    return;
  }

  console.log('Converting to Markdown...');
  convertToMarkdown(container);
}

// 检测并保留LaTeX代码块
function detectAndPreserveLaTeXBlocks(container) {
  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );

  const textNodes = [];
  let node;
  while (node = walker.nextNode()) {
    textNodes.push(node);
  }

  textNodes.forEach(textNode => {
    const text = textNode.textContent;
    const blockFormulaRegex = /\$\$([\s\S]*?)\$\$/g;
    const inlineFormulaRegex = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
    
    if (blockFormulaRegex.test(text) || inlineFormulaRegex.test(text)) {
      const parent = textNode.parentElement;
      if (parent) {
        parent.setAttribute('data-latex-preserved', 'true');
      }
    }
  });
}

// 检测并保留Mermaid代码块
function detectAndPreserveMermaidBlocks(container) {
  const preCodeBlocks = container.querySelectorAll('pre code.language-mermaid, pre code.mermaid');
  preCodeBlocks.forEach(block => {
    const code = block.textContent.trim();
    if (code) {
      block.setAttribute('data-mermaid-code', code);
      block.parentElement.setAttribute('data-mermaid-preserved', 'true');
    }
  });

  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );

  let node;
  while (node = walker.nextNode()) {
    const text = node.textContent;
    const mermaidBlockRegex = /```mermaid\s*([\s\S]*?)```/g;
    if (mermaidBlockRegex.test(text)) {
      const parent = node.parentElement;
      if (parent) {
        parent.setAttribute('data-mermaid-preserved', 'true');
      }
    }
  }
}

// 转换为Markdown
function convertToMarkdown(container) {
  if (!turndownService) {
    console.error('Turndown service not initialized');
    sendToPopup('错误: Turndown服务未初始化');
    return;
  }

  try {
    console.log('Converting container to Markdown, container:', container);
    let markdown = turndownService.turndown(container);
    
    if (!markdown || markdown.trim() === '') {
      console.warn('Converted markdown is empty');
      markdown = '未检测到可转换的内容';
    }
    
    markdown = postProcessMarkdown(markdown);
    
    console.log('Markdown conversion successful, length:', markdown.length);
    
    showSidebar(markdown);
  } catch (error) {
    console.error('Error converting to Markdown:', error);
    console.error('Error stack:', error.stack);
    sendToPopup('转换失败: ' + error.message);
  }
}

// 后处理Markdown
function postProcessMarkdown(markdown) {
  markdown = markdown.replace(/\\\$/g, '$');
  
  markdown = markdown.replace(/(\$\$[^$]+\$\$)\s*\1+/g, '$1');
  markdown = markdown.replace(/(\\\([^)]+\\\))\s*\1+/g, '$1');
  markdown = markdown.replace(/(\\\[[^\]]+\\\])\s*\1+/g, '$1');
  
  markdown = markdown.replace(/([^$]+\$\$[^$]+\$\$)\s*\1+/g, '$1');
  
  markdown = markdown.replace(/\$\$([^$]+)\$\$/g, (match, content) => {
    const cleaned = content.replace(/\\([=+\-*()\[\]])/g, '$1');
    return `$$${cleaned}$$`;
  });
  markdown = markdown.replace(/\\\(([^)]+)\\\)/g, (match, content) => {
    const cleaned = content.replace(/\\([=+\-*()\[\]])/g, '$1');
    return `\\(${cleaned}\\)`;
  });
  
  markdown = markdown.replace(/```\s*mermaid\s*/gi, '```mermaid\n');
  
  markdown = markdown.replace(/\n{3,}/g, '\n\n');
  
  markdown = markdown.replace(/([^\n])(```)/g, '$1\n$2');
  markdown = markdown.replace(/(```[^\n]*\n[^`]*```)([^\n])/g, '$1\n\n$2');
  
  markdown = markdown.trim();
  
  return markdown;
}

// 压缩Markdown格式
function compressMarkdown(markdown) {
  if (!markdown) return markdown;
  
  let compressed = markdown;
  
  compressed = compressed.replace(/\n{3,}/g, '\n\n');
  compressed = compressed.replace(/[ \t]+/g, ' ');
  compressed = compressed.replace(/^[ \t]+/gm, '');
  compressed = compressed.replace(/[ \t]+$/gm, '');
  compressed = compressed.trim();
  
  return compressed;
}

// 显示右侧边栏（增强版）
function showSidebar(markdown) {
  if (sidebarPanel) {
    sidebarPanel.remove();
    sidebarPanel = null;
  }

  sidebarPanel = document.createElement('div');
  sidebarPanel.id = 'page2md-sidebar';
  
  const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const bgColor = isDark ? '#1e1e1e' : '#ffffff';
  const textColor = isDark ? '#d4d4d4' : '#333333';
  const borderColor = isDark ? '#3c3c3c' : '#e0e0e0';
  const headerBg = isDark ? '#252526' : '#f8f9fa';
  
  sidebarPanel.innerHTML = `
    <div class="page2md-sidebar-header">
      <div style="display: flex; align-items: center; gap: 10px;">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#667eea" stroke-width="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
          <line x1="16" y1="13" x2="8" y2="13"></line>
          <line x1="16" y1="17" x2="8" y2="17"></line>
          <polyline points="10 9 9 9 8 9"></polyline>
        </svg>
        <div>
          <h3>Page2MD</h3>
          <div class="conversion-info">转换完成 · ${markdown.length} 字符</div>
        </div>
      </div>
      <button class="page2md-close-btn" title="关闭">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
    <div class="page2md-sidebar-toolbar">
      <div class="format-toggle">
        <button class="format-btn active" data-format="standard">标准</button>
        <button class="format-btn" data-format="compressed">压缩</button>
      </div>
      <div class="toolbar-spacer"></div>
      <button class="toolbar-btn" id="sidebar-clear-btn" title="清空">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    </div>
    <div class="page2md-sidebar-content">
      <pre class="page2md-markdown-content"></pre>
    </div>
    <div class="page2md-sidebar-footer">
      <button class="page2md-copy-btn" id="sidebar-copy-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        复制
      </button>
    </div>
  `;

  if (!document.getElementById('page2md-sidebar-styles')) {
    const style = document.createElement('style');
    style.id = 'page2md-sidebar-styles';
    style.textContent = `
      #page2md-sidebar {
        position: fixed;
        top: 0;
        right: 0;
        width: 480px;
        height: 100vh;
        background: ${bgColor};
        box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
        z-index: 1000001;
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        animation: slideInRight 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      }
      
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      
      .page2md-sidebar-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding: 16px 20px;
        border-bottom: 1px solid ${borderColor};
        background: ${headerBg};
      }
      
      .page2md-sidebar-header h3 {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        color: ${textColor};
      }
      
      .conversion-info {
        font-size: 12px;
        color: #888;
        margin-top: 2px;
      }
      
      .page2md-close-btn {
        background: none;
        border: none;
        cursor: pointer;
        color: #888;
        padding: 4px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      
      .page2md-close-btn:hover {
        color: ${textColor};
        background: ${isDark ? '#3c3c3c' : '#f0f0f0'};
      }
      
      .page2md-sidebar-toolbar {
        display: flex;
        align-items: center;
        padding: 10px 16px;
        border-bottom: 1px solid ${borderColor};
        background: ${headerBg};
      }
      
      .format-toggle {
        display: flex;
        background: ${isDark ? '#3c3c3c' : '#e9ecef'};
        border-radius: 6px;
        padding: 2px;
      }
      
      .format-btn {
        padding: 6px 12px;
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        color: #888;
        border-radius: 4px;
        transition: all 0.2s ease;
      }
      
      .format-btn.active {
        background: ${isDark ? '#667eea' : '#667eea'};
        color: white;
      }
      
      .format-btn:hover:not(.active) {
        color: ${textColor};
      }
      
      .toolbar-spacer {
        flex: 1;
      }
      
      .toolbar-btn {
        padding: 6px 10px;
        border: none;
        background: transparent;
        cursor: pointer;
        color: #888;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      
      .toolbar-btn:hover {
        color: ${textColor};
        background: ${isDark ? '#3c3c3c' : '#e9ecef'};
      }
      
      .page2md-sidebar-content {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        background: ${isDark ? '#1e1e1e' : '#fafafa'};
      }
      
      .page2md-markdown-content {
        margin: 0;
        padding: 12px;
        white-space: pre-wrap;
        word-wrap: break-word;
        font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
        font-size: 13px;
        line-height: 1.6;
        color: ${textColor};
        background: ${bgColor};
        border: 1px solid ${borderColor};
        border-radius: 6px;
        max-height: 100%;
        overflow-x: auto;
      }
      
      .page2md-sidebar-footer {
        padding: 16px 20px;
        border-top: 1px solid ${borderColor};
        background: ${headerBg};
      }
      
      .page2md-copy-btn {
        width: 100%;
        padding: 12px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: all 0.2s ease;
        box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
      }
      
      .page2md-copy-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
      }
      
      .page2md-copy-btn:active {
        transform: translateY(0);
      }
      
      .page2md-copy-btn.copied {
        background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
      }
      
      .page2md-sidebar-content::-webkit-scrollbar {
        width: 8px;
      }
      
      .page2md-sidebar-content::-webkit-scrollbar-track {
        background: ${isDark ? '#252526' : '#f1f1f1'};
      }
      
      .page2md-sidebar-content::-webkit-scrollbar-thumb {
        background: #888;
        border-radius: 4px;
      }
      
      .page2md-sidebar-content::-webkit-scrollbar-thumb:hover {
        background: #555;
      }
    `;
    document.head.appendChild(style);
  }

  let currentMarkdown = markdown;
  let currentFormat = 'standard';

  const contentEl = sidebarPanel.querySelector('.page2md-markdown-content');
  contentEl.textContent = currentMarkdown;

  const closeBtn = sidebarPanel.querySelector('.page2md-close-btn');
  closeBtn.addEventListener('click', () => {
    hideSidebar();
  });

  const formatBtns = sidebarPanel.querySelectorAll('.format-btn');
  formatBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      formatBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      currentFormat = btn.dataset.format;
      if (currentFormat === 'compressed') {
        currentMarkdown = compressMarkdown(markdown);
      } else {
        currentMarkdown = markdown;
      }
      contentEl.textContent = currentMarkdown;
    });
  });

  const clearBtn = sidebarPanel.querySelector('#sidebar-clear-btn');
  clearBtn.addEventListener('click', () => {
    currentMarkdown = '';
    contentEl.textContent = '';
  });

  const copyBtn = sidebarPanel.querySelector('#sidebar-copy-btn');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentMarkdown);
      copyBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        已复制！
      `;
      copyBtn.classList.add('copied');
      
      saveToHistory(currentMarkdown);
      
      setTimeout(() => {
        copyBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          复制
        `;
        copyBtn.classList.remove('copied');
      }, 2000);
    } catch (err) {
      console.error('复制失败:', err);
      const textArea = document.createElement('textarea');
      textArea.value = currentMarkdown;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        copyBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          已复制！
        `;
        copyBtn.classList.add('copied');
        saveToHistory(currentMarkdown);
        setTimeout(() => {
          copyBtn.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            复制
          `;
          copyBtn.classList.remove('copied');
        }, 2000);
      } catch (fallbackErr) {
        copyBtn.textContent = '复制失败';
        setTimeout(() => {
          copyBtn.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            复制
          `;
        }, 2000);
      }
      document.body.removeChild(textArea);
    }
  });

  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.3);
    z-index: 1000000;
    animation: fadeIn 0.3s ease-out;
  `;
  overlay.addEventListener('click', () => {
    hideSidebar();
  });
  document.body.appendChild(overlay);
  sidebarPanel._overlay = overlay;

  document.body.appendChild(sidebarPanel);
}

function hideSidebar() {
  if (sidebarPanel) {
    if (sidebarPanel._overlay) {
      sidebarPanel._overlay.remove();
    }
    sidebarPanel.remove();
    sidebarPanel = null;
  }
}

function saveToHistory(markdown) {
  if (!markdown || markdown.trim() === '') return;
  
  const historyItem = {
    id: Date.now(),
    content: markdown,
    timestamp: new Date().toISOString(),
    length: markdown.length
  };
  
  chrome.storage.local.get(['page2mdHistory'], (result) => {
    let history = result.page2mdHistory || [];
    history.unshift(historyItem);
    
    if (history.length > 20) {
      history = history.slice(0, 20);
    }
    
    chrome.storage.local.set({ page2mdHistory: history }, () => {
      if (chrome.runtime.lastError) {
        const errorMessage = chrome.runtime.lastError.message || String(chrome.runtime.lastError);
        console.error('Error saving history:', errorMessage);
      }
    });
  });
}

function sendToPopup(markdown) {
  console.log('Sending markdown to popup, length:', markdown ? markdown.length : 0);
  
  chrome.storage.local.set({ markdownResult: markdown }, () => {
    if (chrome.runtime.lastError) {
      const errorMessage = chrome.runtime.lastError.message || String(chrome.runtime.lastError);
      console.error('Error storing markdown:', errorMessage);
      return;
    }
    
    console.log('Markdown stored successfully');
    
    chrome.runtime.sendMessage({ 
      action: 'showResult',
      markdown: markdown 
    }, (response) => {
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message || String(chrome.runtime.lastError) || 'Unknown error';
        if (!errorMsg.includes('Receiving end does not exist') && 
            !errorMsg.includes('Could not establish connection')) {
          console.error('Error sending message:', errorMsg);
        } else {
          console.log('Popup may be closed, result saved to storage');
        }
      } else {
        console.log('Message sent successfully');
      }
    });
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startSelection') {
    startSelectionMode();
    sendResponse({ success: true });
  } else if (request.action === 'convertSelection') {
    const selection = window.getSelection();
    if (selection && selection.toString().trim() !== '') {
      const range = selection.getRangeAt(0);
      const container = document.createElement('div');
      const clonedContent = range.cloneContents();
      container.appendChild(clonedContent);
      
      detectAndPreserveLaTeXBlocks(container);
      detectAndPreserveMermaidBlocks(container);
      ensureTurndownAndConvert(container);
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, message: 'No text selected' });
    }
  } else if (request.action === 'getHistory') {
    chrome.storage.local.get(['page2mdHistory'], (result) => {
      sendResponse({ history: result.page2mdHistory || [] });
    });
    return true;
  } else if (request.action === 'clearHistory') {
    chrome.storage.local.remove(['page2mdHistory'], () => {
      sendResponse({ success: true });
    });
    return true;
  }
  return true;
});

function ensureTurndownReady() {
  if (typeof TurndownService !== 'undefined') {
    const success = initTurndown();
    if (success) {
      console.log('Turndown service ready');
    } else {
      console.error('Failed to initialize Turndown service');
    }
  } else {
    let retries = 0;
    const maxRetries = 100;
    
    const checkInterval = setInterval(() => {
      retries++;
      if (typeof TurndownService !== 'undefined') {
        clearInterval(checkInterval);
        const success = initTurndown();
        if (success) {
          console.log('Turndown service ready (delayed)');
        } else {
          console.error('Failed to initialize Turndown service (delayed)');
        }
      } else if (retries >= maxRetries) {
        clearInterval(checkInterval);
        console.error('TurndownService not loaded after 5 seconds');
      }
    }, 50);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', ensureTurndownReady);
} else {
  ensureTurndownReady();
}

} // 关闭防止重复注入的 if 块