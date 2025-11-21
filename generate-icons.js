// 生成扩展图标脚本
// 运行: node generate-icons.js

const fs = require('fs');
const { createCanvas } = require('canvas');

// 如果canvas模块不可用，提供降级方案
function generateIconBase64(size) {
  // 这是一个最小的有效PNG（1x1透明像素）
  // 实际使用时应该用canvas生成
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  
  // 创建渐变背景
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#667eea');
  gradient.addColorStop(1, '#764ba2');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  
  // 绘制白色P2M文字
  ctx.fillStyle = 'white';
  ctx.font = `bold ${Math.floor(size * 0.35)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P2M', size / 2, size / 2);
  
  return canvas.toBuffer('image/png');
}

try {
  const sizes = [16, 48, 128];
  sizes.forEach(size => {
    const buffer = generateIconBase64(size);
    fs.writeFileSync(`icons/icon${size}.png`, buffer);
    console.log(`✓ 生成 icon${size}.png`);
  });
  console.log('\n所有图标生成完成！');
} catch (error) {
  if (error.message.includes('Cannot find module')) {
    console.log('需要安装canvas模块: npm install canvas');
    console.log('或者使用 create_icons.html 在浏览器中生成图标');
  } else {
    console.error('生成图标时出错:', error);
  }
}

