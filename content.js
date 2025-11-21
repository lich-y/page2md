// 选择模式状态
let isSelectionMode = false;
let selectionOverlay = null;
let selectedElement = null;
let hoveredElement = null;
let highlightBox = null;
let hintBox = null;
let sidebarPanel = null;

// 初始化Turndown（使用CDN，实际使用时需要确保网络连接或使用本地文件）
let turndownService = null;

// 初始化Turndown服务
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
      // 保留换行符，确保格式正确
      br: '\n',
      // 确保块级元素之间有换行
      blankReplacement: function (content, node) {
        return node.isBlock ? '\n\n' : ''
      },
      defaultReplacement: function (content, node) {
        return node.isBlock ? '\n\n' + content + '\n\n' : content
      }
    });
    setupCustomRules();
    console.log('Turndown service initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing Turndown service:', error);
    return false;
  }
}

// 设置自定义规则处理LaTeX和Mermaid
function setupCustomRules() {
  if (!turndownService) return;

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

  // 处理KaTeX渲染的公式（优先级较高，避免与其他规则冲突）
  turndownService.addRule('katex', {
    filter: function(node) {
      // 如果已经被其他规则处理过，跳过
      if (node.getAttribute('data-processed-by')) return false;
      
      return node.classList && (
        node.classList.contains('katex') ||
        node.classList.contains('katex-display') ||
        node.classList.contains('katex-html')
      );
    },
    replacement: function(content, node) {
      // 标记为已处理，避免重复
      node.setAttribute('data-processed-by', 'katex');
      
      const latex = extractLaTeXFromKaTeX(node);
      if (latex) {
        // 返回LaTeX公式，不包含文本内容
        return node.classList.contains('katex-display') ? `$$${latex}$$` : `\\(${latex}\\)`;
      }
      // 如果无法提取LaTeX，返回空字符串而不是content（避免显示渲染后的文本）
      return '';
    }
  });

  // 处理MathJax渲染的公式（优先级较高，避免与其他规则冲突）
  turndownService.addRule('mathjax', {
    filter: function(node) {
      // 如果已经被其他规则处理过，跳过
      if (node.getAttribute('data-processed-by')) return false;
      
      return node.classList && (
        node.classList.contains('MathJax') ||
        node.classList.contains('MathJax_Display')
      );
    },
    replacement: function(content, node) {
      // 标记为已处理，避免重复
      node.setAttribute('data-processed-by', 'mathjax');
      
      const latex = extractLaTeXFromMathJax(node);
      if (latex) {
        // 返回LaTeX公式，不包含文本内容
        return node.classList.contains('MathJax_Display') ? `$$${latex}$$` : `\\(${latex}\\)`;
      }
      // 如果无法提取LaTeX，返回空字符串而不是content（避免显示渲染后的文本）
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

  // 处理SVG中的LaTeX公式（MathJax、KaTeX等渲染的SVG）
  // 注意：这个规则应该在katex和mathjax规则之后，作为兜底
  turndownService.addRule('svg-latex', {
    filter: function(node) {
      // 如果已经被其他规则处理过，跳过
      if (node.getAttribute('data-processed-by')) return false;
      
      // 检查是否是SVG元素，且包含数学公式相关的类或属性
      if (node.nodeName === 'SVG') {
        // 检查父元素是否已经被katex或mathjax规则处理
        const parent = node.parentElement;
        if (parent && parent.getAttribute('data-processed-by')) {
          // 父元素已被处理，SVG应该被忽略
          return false;
        }
        
        // MathJax SVG - 更全面的检测
        // MathJax SVG通常有特定的结构或属性
        if (node.closest('.MathJax') || 
            node.closest('[data-mjx-latex]') ||
            node.closest('[class*="MathJax"]') ||
            (node.getAttribute && node.getAttribute('aria-hidden') === 'true' && node.getAttribute('role') === 'img')) {
          return true;
        }
        
        // KaTeX SVG
        if (node.classList && (
          node.classList.contains('katex-svg') ||
          node.closest('.katex')
        )) {
          return true;
        }
        
        // 其他包含LaTeX的SVG（通过父元素判断）
        if (parent) {
          // 检查父元素是否有MathJax相关的类或属性
          if (parent.classList && (
            parent.classList.contains('MathJax') ||
            parent.classList.contains('MathJax_Display') ||
            Array.from(parent.classList).some(cls => cls.includes('MathJax'))
          )) {
            return true;
          }
          
          // 检查父元素是否有LaTeX相关的data属性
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
      // 标记为已处理
      node.setAttribute('data-processed-by', 'svg-latex');
      
      // 向上查找包含LaTeX的容器
      let container = node.parentElement;
      let depth = 0;
      const maxDepth = 10; // 最多向上查找10层
      
      while (container && depth < maxDepth) {
        // 尝试从MathJax获取
        const mathjaxLatex = extractLaTeXFromMathJax(container);
        if (mathjaxLatex) {
          // 判断是否为块级公式
          const isDisplay = container.classList && (
            container.classList.contains('MathJax_Display') ||
            container.classList.contains('mjx-display')
          );
          return isDisplay ? `$$${mathjaxLatex}$$` : `\\(${mathjaxLatex}\\)`;
        }
        
        // 尝试从KaTeX获取
        const katexLatex = extractLaTeXFromKaTeX(container);
        if (katexLatex) {
          const isDisplay = container.classList && container.classList.contains('katex-display');
          return isDisplay ? `$$${katexLatex}$$` : `\\(${katexLatex}\\)`;
        }
        
        // 尝试从data属性获取
        if (container.getAttribute && container.getAttribute('data-latex')) {
          return `$$${container.getAttribute('data-latex')}$$`;
        }
        
        // 检查是否有script标签包含LaTeX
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
        
        // 向上查找
        container = container.parentElement;
        depth++;
      }
      
      // 如果SVG本身有data属性
      if (node.getAttribute && node.getAttribute('data-latex')) {
        return `$$${cleanLatexString(node.getAttribute('data-latex'))}$$`;
      }
      
      // 如果无法提取，返回空（避免显示SVG的文本内容）
      return '';
    }
  });
}

// 从MathML节点提取LaTeX
function extractLaTeXFromNode(node) {
  if (node.nodeName === 'MATH') {
    // 尝试从data属性获取
    if (node.getAttribute('data-latex')) {
      return node.getAttribute('data-latex');
    }
    // 尝试从annotation元素获取
    const annotation = node.querySelector('annotation[encoding="application/x-tex"]');
    if (annotation) {
      return annotation.textContent.trim();
    }
    // 简单的MathML到LaTeX转换（基础实现）
    return convertMathMLToLaTeX(node);
  }
  return null;
}

// 简单的MathML到LaTeX转换
function convertMathMLToLaTeX(node) {
  // 这是一个简化的实现，实际应该使用更完整的转换库
  let latex = '';
  for (let child of node.childNodes) {
    if (child.nodeType === 1) { // Element node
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
      }
    } else if (child.nodeType === 3) { // Text node
      latex += child.textContent;
    }
  }
  return latex;
}

// 从KaTeX节点提取LaTeX
function extractLaTeXFromKaTeX(node) {
  // KaTeX通常在data-attributes中存储原始LaTeX
  if (node.getAttribute('data-original')) {
    return cleanLatexString(node.getAttribute('data-original'));
  }
  // 查找包含原始LaTeX的兄弟节点或子节点
  const originalNode = node.querySelector('[data-original]') || 
                       node.parentElement?.querySelector('[data-original]');
  if (originalNode) {
    return cleanLatexString(originalNode.getAttribute('data-original'));
  }
  // 尝试从aria-label获取（但需要清理，因为可能包含多余信息）
  if (node.getAttribute('aria-label')) {
    const ariaLabel = node.getAttribute('aria-label');
    // aria-label可能包含"公式: ..."这样的前缀，需要提取
    const match = ariaLabel.match(/公式[：:]\s*(.+)/);
    if (match) {
      return cleanLatexString(match[1]);
    }
    // 如果aria-label看起来像LaTeX，直接使用
    if (ariaLabel.includes('\\') || ariaLabel.includes('{') || ariaLabel.includes('}')) {
      return cleanLatexString(ariaLabel);
    }
  }
  return null;
}

// 从MathJax节点提取LaTeX
function extractLaTeXFromMathJax(node) {
  // MathJax通常在script标签中存储原始LaTeX
  const script = node.querySelector('script[type="math/tex"], script[type="math/tex; mode=display"]');
  if (script) {
    return cleanLatexString(script.textContent.trim());
  }
  
  // 尝试从data属性获取（MathJax 3.x使用data-mjx-latex）
  if (node.getAttribute('data-mjx-latex')) {
    return cleanLatexString(node.getAttribute('data-mjx-latex'));
  }
  
  // 向上查找包含LaTeX的祖先元素
  let current = node;
  let depth = 0;
  const maxDepth = 5; // 最多向上查找5层
  
  while (current && depth < maxDepth) {
    // 检查当前元素的data-mjx-latex属性
    if (current.getAttribute && current.getAttribute('data-mjx-latex')) {
      return cleanLatexString(current.getAttribute('data-mjx-latex'));
    }
    
    // 检查当前元素内的script标签
    if (current.querySelector) {
      const scriptInCurrent = current.querySelector('script[type="math/tex"], script[type="math/tex; mode=display"]');
      if (scriptInCurrent) {
        return cleanLatexString(scriptInCurrent.textContent.trim());
      }
    }
    
    // 检查当前元素的data-latex属性（某些实现使用这个）
    if (current.getAttribute && current.getAttribute('data-latex')) {
      return cleanLatexString(current.getAttribute('data-latex'));
    }
    
    // 向上查找
    current = current.parentElement;
    depth++;
  }
  
  return null;
}

// 清理LaTeX字符串，去除多余内容
function cleanLatexString(latex) {
  if (!latex) return null;
  
  // 去除首尾空白
  latex = latex.trim();
  
  // 去除常见的多余前缀/后缀
  // 例如："公式: ..." 或 "LaTeX: ..." 等
  latex = latex.replace(/^(公式|LaTeX|Math|Equation)[：:\s]*/i, '');
  latex = latex.replace(/[：:\s]*(公式|LaTeX|Math|Equation)$/i, '');
  
  // 去除HTML实体编码
  latex = latex.replace(/&nbsp;/g, ' ');
  latex = latex.replace(/&lt;/g, '<');
  latex = latex.replace(/&gt;/g, '>');
  latex = latex.replace(/&amp;/g, '&');
  
  // 清理转义字符（某些提取方法会转义特殊字符）
  // 但保留LaTeX命令中的反斜杠
  // 将 \= 转换为 =，但保留 \begin, \end, \frac 等命令
  latex = latex.replace(/\\([=+\-*()\[\]])/g, '$1');
  
  // 清理重复的反斜杠（但保留LaTeX命令）
  // 将 \\\\ 转换为 \\（保留换行命令）
  latex = latex.replace(/\\\\{2,}/g, '\\\\');
  
  // 去除多余的空白字符（但保留LaTeX中的必要空格）
  // 将多个连续空白替换为单个空格，但保留换行
  latex = latex.replace(/[ \t]+/g, ' ');
  
  // 清理行尾的反斜杠（除了换行命令）
  latex = latex.replace(/([^\\])\\+$/gm, '$1');
  
  return latex.trim();
}

// 从Mermaid节点提取代码
function extractMermaidCode(node) {
  // 优先从data属性获取
  if (node.getAttribute('data-diagram')) {
    return node.getAttribute('data-diagram');
  }
  // 从父元素获取
  const parent = node.closest('.mermaid');
  if (parent) {
    if (parent.getAttribute('data-mermaid')) {
      return parent.getAttribute('data-mermaid');
    }
    // 尝试从data-processed属性获取（某些Mermaid实现）
    if (parent.getAttribute('data-processed')) {
      const processed = parent.getAttribute('data-processed');
      try {
        const data = JSON.parse(processed);
        if (data.code) return data.code;
      } catch (e) {}
    }
    // 如果节点本身是mermaid类，尝试获取文本内容
    if (parent.classList.contains('mermaid') && parent.textContent) {
      return parent.textContent.trim();
    }
  }
  return null;
}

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
  
  // 创建提示框
  createHintBox();
}

// 创建提示框
function createHintBox() {
  if (hintBox) return;
  
  hintBox = document.createElement('div');
  hintBox.id = 'markdown-converter-hint';
  hintBox.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.85);
    color: white;
    padding: 12px 24px;
    border-radius: 6px;
    font-size: 14px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    z-index: 1000000;
    pointer-events: none;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    animation: fadeIn 0.3s ease-out;
  `;
  hintBox.textContent = '将鼠标悬停在div元素上查看高亮，点击选择该div | 按ESC退出';
  document.body.appendChild(hintBox);
  
  // 添加CSS动画
  if (!document.getElementById('markdown-converter-styles')) {
    const style = document.createElement('style');
    style.id = 'markdown-converter-styles';
    style.textContent = `
      @keyframes fadeIn {
        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
    `;
    document.head.appendChild(style);
  }
}

// 移除选择覆盖层
function removeSelectionOverlay() {
  if (selectionOverlay) {
    selectionOverlay.remove();
    selectionOverlay = null;
  }
  if (hintBox) {
    hintBox.remove();
    hintBox = null;
  }
  if (highlightBox) {
    highlightBox.remove();
    highlightBox = null;
  }
  // 移除所有高亮样式
  document.querySelectorAll('.markdown-converter-hover').forEach(el => {
    el.classList.remove('markdown-converter-hover');
  });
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

// 高亮显示当前悬停的div元素
function highlightElement(element) {
  // 移除之前的高亮
  if (highlightBox) {
    highlightBox.remove();
    highlightBox = null;
  }
  
  // 移除之前的悬停样式
  document.querySelectorAll('.markdown-converter-hover').forEach(el => {
    el.classList.remove('markdown-converter-hover');
  });

  if (!element) return;

  // 给元素添加悬停样式类
  element.classList.add('markdown-converter-hover');
  
  // 添加CSS样式（如果还没有）
  if (!document.getElementById('markdown-converter-hover-styles')) {
    const style = document.createElement('style');
    style.id = 'markdown-converter-hover-styles';
    style.textContent = `
      .markdown-converter-hover {
        outline: 3px solid #667eea !important;
        outline-offset: 2px !important;
        background-color: rgba(102, 126, 234, 0.1) !important;
        cursor: pointer !important;
        position: relative !important;
      }
    `;
    document.head.appendChild(style);
  }

  const rect = element.getBoundingClientRect();
  
  // 创建高亮框（作为视觉辅助）
  highlightBox = document.createElement('div');
  highlightBox.className = 'markdown-converter-highlight';
  highlightBox.style.cssText = `
    position: fixed;
    top: ${rect.top}px;
    left: ${rect.left}px;
    width: ${rect.width}px;
    height: ${rect.height}px;
    border: 3px solid #667eea;
    background: rgba(102, 126, 234, 0.1);
    pointer-events: none;
    z-index: 999998;
    box-sizing: border-box;
    transition: all 0.1s ease-out;
  `;
  document.body.appendChild(highlightBox);
}

// 查找鼠标位置下的div元素
function findDivAtPoint(x, y) {
  // 获取该位置下的所有元素
  const elements = document.elementsFromPoint(x, y);
  
  if (elements.length === 0) {
    console.log('No elements found at point');
    return null;
  }
  
  // 从最上层开始查找，找到第一个div元素
  for (let element of elements) {
    // 跳过覆盖层和提示框
    if (element.id === 'markdown-converter-overlay' || 
        element.id === 'markdown-converter-hint' ||
        element.id === 'markdown-converter-highlight') {
      continue;
    }
    
    // 如果是div元素，返回它
    if (element.tagName === 'DIV') {
      // 确保这个div不是覆盖层的一部分
      if (!element.closest('#markdown-converter-overlay')) {
        console.log('Found div element:', element);
        return element;
      }
    }
  }
  
  // 如果没有找到div，尝试查找其他块级元素的父div
  for (let element of elements) {
    if (element.id === 'markdown-converter-overlay' || 
        element.id === 'markdown-converter-hint' ||
        element.id === 'markdown-converter-highlight') {
      continue;
    }
    
    // 查找块级元素的父div
    const parentDiv = element.closest('div');
    if (parentDiv && !parentDiv.closest('#markdown-converter-overlay')) {
      console.log('Found parent div:', parentDiv);
      return parentDiv;
    }
  }
  
  console.log('No suitable div found');
  return null;
}

// 启动选择模式
function startSelectionMode() {
  if (isSelectionMode) return;
  
  isSelectionMode = true;
  createSelectionOverlay();
  
  // 给body添加样式，使所有div可交互
  document.body.style.cursor = 'crosshair';
  
  const handleMouseMove = (e) => {
    if (!isSelectionMode) return;
    
    // 查找鼠标位置下的div元素
    const div = findDivAtPoint(e.clientX, e.clientY);
    
    if (div && div !== hoveredElement) {
      hoveredElement = div;
      highlightElement(div);
    } else if (!div && hoveredElement) {
      // 如果鼠标移出div，清除高亮
      hoveredElement = null;
      if (highlightBox) {
        highlightBox.remove();
        highlightBox = null;
      }
      document.querySelectorAll('.markdown-converter-hover').forEach(el => {
        el.classList.remove('markdown-converter-hover');
      });
    }
  };

  const handleClick = (e) => {
    if (!isSelectionMode) {
      console.log('Click ignored: not in selection mode');
      return;
    }
    
    console.log('Click detected in selection mode at:', e.clientX, e.clientY);
    
    // 阻止默认行为
    e.preventDefault();
    e.stopPropagation();
    
    // 查找点击位置下的div元素
    const div = findDivAtPoint(e.clientX, e.clientY);
    
    if (div) {
      console.log('Div found:', div);
      selectedElement = div;
      // 处理选中的内容
      processSelection();
      // 退出选择模式
      stopSelectionMode();
    } else {
      console.warn('No div found at click point');
      // 即使没找到div，也退出选择模式
      stopSelectionMode();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && isSelectionMode) {
      stopSelectionMode();
    }
  };

  // 使用捕获阶段确保能捕获到所有事件
  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown);
  
  // 保存事件处理器以便清理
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
  
  // 移除事件监听器
  if (selectionOverlay && selectionOverlay._handlers) {
    document.removeEventListener('mousemove', selectionOverlay._handlers.mousemove, true);
    document.removeEventListener('click', selectionOverlay._handlers.click, true);
    document.removeEventListener('keydown', selectionOverlay._handlers.keydown);
    delete selectionOverlay._handlers;
  }
  
  // 恢复body样式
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

  // 创建一个临时容器来包含选中的元素
  const container = document.createElement('div');
  
  // 直接克隆选中的div元素
  try {
    const clonedElement = selectedElement.cloneNode(true);
    container.appendChild(clonedElement);
  } catch (e) {
    console.error('Error cloning element:', e);
    // 降级方案：使用innerHTML
    container.innerHTML = selectedElement.innerHTML;
  }

  // 检测并处理LaTeX代码块（在HTML转换前）
  detectAndPreserveLaTeXBlocks(container);
  
  // 检测并处理Mermaid代码块（在HTML转换前）
  detectAndPreserveMermaidBlocks(container);

  // 确保Turndown已初始化并转换
  ensureTurndownAndConvert(container);
}

// 确保Turndown已初始化并执行转换
function ensureTurndownAndConvert(container) {
  // 如果TurndownService未定义，尝试等待
  if (typeof TurndownService === 'undefined') {
    console.warn('TurndownService not loaded, waiting...');
    let retries = 0;
    const maxRetries = 20; // 最多等待1秒 (20 * 50ms)
    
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

  // 如果TurndownService已定义但服务未初始化，初始化它
  if (!turndownService) {
    console.log('Initializing Turndown service...');
    initTurndown();
  }

  // 如果初始化后仍然没有服务，报错
  if (!turndownService) {
    console.error('Failed to initialize Turndown service');
    sendToPopup('错误: Turndown服务初始化失败');
    return;
  }

  // 执行转换
  console.log('Converting to Markdown...');
  convertToMarkdown(container);
}

// 检测并保留LaTeX代码块
function detectAndPreserveLaTeXBlocks(container) {
  // 查找所有文本节点，检测LaTeX代码块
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
    // 检测 $$...$$ 块级公式
    const blockFormulaRegex = /\$\$([\s\S]*?)\$\$/g;
    // 检测 \(...\) 和 \[...\] 行内和块级公式
    const inlineFormulaRegex = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
    
    if (blockFormulaRegex.test(text) || inlineFormulaRegex.test(text)) {
      // 标记为已处理的LaTeX，避免被Turndown转换
      const parent = textNode.parentElement;
      if (parent) {
        parent.setAttribute('data-latex-preserved', 'true');
      }
    }
  });
}

// 检测并保留Mermaid代码块
function detectAndPreserveMermaidBlocks(container) {
  // 查找pre code.mermaid或```mermaid代码块
  const preCodeBlocks = container.querySelectorAll('pre code.language-mermaid, pre code.mermaid');
  preCodeBlocks.forEach(block => {
    const code = block.textContent.trim();
    if (code) {
      block.setAttribute('data-mermaid-code', code);
      block.parentElement.setAttribute('data-mermaid-preserved', 'true');
    }
  });

  // 查找文本中的```mermaid代码块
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
    
    // 后处理：确保LaTeX和Mermaid代码块格式正确
    markdown = postProcessMarkdown(markdown);
    
    console.log('Markdown conversion successful, length:', markdown.length);
    
    // 显示在右侧边栏
    showSidebar(markdown);
  } catch (error) {
    console.error('Error converting to Markdown:', error);
    console.error('Error stack:', error.stack);
    // 发送错误消息
    sendToPopup('转换失败: ' + error.message);
  }
}

// 后处理Markdown
function postProcessMarkdown(markdown) {
  // 确保LaTeX公式格式正确
  // 处理可能被转义的$符号
  markdown = markdown.replace(/\\\$/g, '$');
  
  // 清理重复的LaTeX公式（可能是由于多个规则匹配导致的）
  // 匹配形如：$$latex$$$$latex$$ 或 \(latex\)\(latex\)
  markdown = markdown.replace(/(\$\$[^$]+\$\$)\s*\1+/g, '$1');
  markdown = markdown.replace(/(\\\([^)]+\\\))\s*\1+/g, '$1');
  markdown = markdown.replace(/(\\\[[^\]]+\\\])\s*\1+/g, '$1');
  
  // 清理形如：文本$$latex$$文本$$latex$$（重复的公式）
  markdown = markdown.replace(/([^$]+\$\$[^$]+\$\$)\s*\1+/g, '$1');
  
  // 清理转义字符（后处理，确保LaTeX格式正确）
  // 将 \= 转换为 =（在公式内部），但保留LaTeX命令中的反斜杠
  markdown = markdown.replace(/\$\$([^$]+)\$\$/g, (match, content) => {
    // 清理转义字符，但保留LaTeX命令（如 \begin, \end, \frac 等）
    const cleaned = content.replace(/\\([=+\-*()\[\]])/g, '$1');
    return `$$${cleaned}$$`;
  });
  markdown = markdown.replace(/\\\(([^)]+)\\\)/g, (match, content) => {
    const cleaned = content.replace(/\\([=+\-*()\[\]])/g, '$1');
    return `\\(${cleaned}\\)`;
  });
  
  // 确保Mermaid代码块格式正确
  markdown = markdown.replace(/```\s*mermaid\s*/gi, '```mermaid\n');
  
  // 清理多余的连续空行（保留最多两个连续换行）
  markdown = markdown.replace(/\n{3,}/g, '\n\n');
  
  // 确保代码块前后有适当的换行
  markdown = markdown.replace(/([^\n])(```)/g, '$1\n$2');
  markdown = markdown.replace(/(```[^\n]*\n[^`]*```)([^\n])/g, '$1\n\n$2');
  
  return markdown;
}

// 显示右侧边栏
function showSidebar(markdown) {
  // 如果边栏已存在，先移除
  if (sidebarPanel) {
    sidebarPanel.remove();
    sidebarPanel = null;
  }

  // 创建边栏容器
  sidebarPanel = document.createElement('div');
  sidebarPanel.id = 'page2md-sidebar';
  sidebarPanel.innerHTML = `
    <div class="page2md-sidebar-header">
      <h3>Markdown 结果</h3>
      <button class="page2md-close-btn" title="关闭">×</button>
    </div>
    <div class="page2md-sidebar-content">
      <pre class="page2md-markdown-content"></pre>
    </div>
    <div class="page2md-sidebar-footer">
      <button class="page2md-copy-btn">复制</button>
    </div>
  `;

  // 添加样式
  if (!document.getElementById('page2md-sidebar-styles')) {
    const style = document.createElement('style');
    style.id = 'page2md-sidebar-styles';
    style.textContent = `
      #page2md-sidebar {
        position: fixed;
        top: 0;
        right: 0;
        width: 400px;
        height: 100vh;
        background: white;
        box-shadow: -2px 0 10px rgba(0, 0, 0, 0.1);
        z-index: 1000001;
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
        animation: slideInRight 0.3s ease-out;
      }
      
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
        }
        to {
          transform: translateX(0);
        }
      }
      
      .page2md-sidebar-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border-bottom: 1px solid #e0e0e0;
        background: #f8f9fa;
      }
      
      .page2md-sidebar-header h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        color: #333;
      }
      
      .page2md-close-btn {
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #666;
        padding: 0;
        width: 24px;
        height: 24px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .page2md-close-btn:hover {
        color: #333;
      }
      
      .page2md-sidebar-content {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
      }
      
      .page2md-markdown-content {
        margin: 0;
        padding: 0;
        white-space: pre-wrap;
        word-wrap: break-word;
        font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
        font-size: 13px;
        line-height: 1.6;
        color: #333;
        background: transparent;
        border: none;
      }
      
      .page2md-sidebar-footer {
        padding: 16px;
        border-top: 1px solid #e0e0e0;
        background: #f8f9fa;
      }
      
      .page2md-copy-btn {
        width: 100%;
        padding: 10px;
        background: #667eea;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 500;
        transition: background 0.2s;
      }
      
      .page2md-copy-btn:hover {
        background: #5568d3;
      }
      
      .page2md-copy-btn:active {
        background: #4457c2;
      }
      
      .page2md-copy-btn.copied {
        background: #28a745;
      }
    `;
    document.head.appendChild(style);
  }

  // 设置内容
  const contentEl = sidebarPanel.querySelector('.page2md-markdown-content');
  contentEl.textContent = markdown;

  // 关闭按钮事件
  const closeBtn = sidebarPanel.querySelector('.page2md-close-btn');
  closeBtn.addEventListener('click', () => {
    hideSidebar();
  });

  // 复制按钮事件
  const copyBtn = sidebarPanel.querySelector('.page2md-copy-btn');
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      copyBtn.textContent = '已复制！';
      copyBtn.classList.add('copied');
      setTimeout(() => {
        copyBtn.textContent = '复制';
        copyBtn.classList.remove('copied');
      }, 2000);
    } catch (err) {
      console.error('复制失败:', err);
      // 降级方案
      const textArea = document.createElement('textarea');
      textArea.value = markdown;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        copyBtn.textContent = '已复制！';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = '复制';
          copyBtn.classList.remove('copied');
        }, 2000);
      } catch (fallbackErr) {
        copyBtn.textContent = '复制失败';
        setTimeout(() => {
          copyBtn.textContent = '复制';
        }, 2000);
      }
      document.body.removeChild(textArea);
    }
  });

  // 添加到页面
  document.body.appendChild(sidebarPanel);

  // 点击外部关闭（可选）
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
}

// 隐藏右侧边栏
function hideSidebar() {
  if (sidebarPanel) {
    if (sidebarPanel._overlay) {
      sidebarPanel._overlay.remove();
    }
    sidebarPanel.remove();
    sidebarPanel = null;
  }
}

// 发送结果到popup
function sendToPopup(markdown) {
  console.log('Sending markdown to popup, length:', markdown ? markdown.length : 0);
  
  // 存储结果到chrome.storage，popup可以读取
  chrome.storage.local.set({ markdownResult: markdown }, () => {
    if (chrome.runtime.lastError) {
      console.error('Error storing markdown:', chrome.runtime.lastError);
      return;
    }
    
    console.log('Markdown stored successfully');
    
    // 尝试发送消息给background（如果popup打开，background会转发）
    // 注意：如果popup已关闭，这个调用会失败，但这是正常的
    chrome.runtime.sendMessage({ 
      action: 'showResult',
      markdown: markdown 
    }, (response) => {
      // 忽略连接错误，因为popup可能已经关闭
      // 这是正常情况，结果已经保存到storage，用户重新打开popup时会自动显示
      if (chrome.runtime.lastError) {
        const errorMsg = chrome.runtime.lastError.message;
        // 只记录非连接错误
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

// 监听来自background的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startSelection') {
    startSelectionMode();
    sendResponse({ success: true });
  }
  return true;
});

// 页面加载时初始化Turndown
// 由于Turndown通过manifest注入，应该已经加载
function ensureTurndownReady() {
  if (typeof TurndownService !== 'undefined') {
    const success = initTurndown();
    if (success) {
      console.log('Turndown service ready');
    } else {
      console.error('Failed to initialize Turndown service');
    }
  } else {
    // 如果还没加载，稍后重试（最多等待5秒）
    let retries = 0;
    const maxRetries = 100; // 5秒
    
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

