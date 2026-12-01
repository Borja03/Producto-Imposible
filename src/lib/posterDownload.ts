import { formatMoney, type RoundProductResult } from '../types/game';
import type { Language } from './i18n';

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : last;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40) || 'producto'
  );
}

export async function downloadProductPoster(
  product: RoundProductResult,
  roundNumber: number,
  lang: Language
): Promise<void> {
  const W = 1000;
  const H = 1360;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Outer 2000s Teletienda Studio Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#1f6fe0');
  bgGrad.addColorStop(0.55, '#0a2f8f');
  bgGrad.addColorStop(1, '#04134a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle broadcast scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < H; y += 6) {
    ctx.fillRect(0, y, W, 2);
  }

  // Outer yellow TV border
  ctx.strokeStyle = '#ffe600';
  ctx.lineWidth = 14;
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 28);
  ctx.stroke();

  // Top Header Ribbon
  ctx.fillStyle = '#c80018';
  drawRoundedRect(ctx, 44, 44, W - 88, 76, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe600';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Anton", Impact, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  const brandLabel =
    lang === 'en'
      ? `★ IMPOSSIBLE PRODUCT · ROUND ${roundNumber} ★`
      : `★ PRODUCTO IMPOSIBLE · RONDA ${roundNumber} ★`;
  ctx.fillText(brandLabel, 68, 84);

  // Money raised pill on top right
  const moneyStr = formatMoney(product.totalRaised, lang);
  ctx.font = '800 26px "JetBrains Mono", monospace';
  const moneyW = Math.max(150, ctx.measureText(moneyStr).width + 36);
  ctx.fillStyle = '#0d9488';
  drawRoundedRect(ctx, W - 64 - moneyW, 56, moneyW, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffe600';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(moneyStr, W - 64 - moneyW / 2, 83);
  ctx.textAlign = 'left';

  // Artwork Frame (4:3)
  const artX = 56;
  const artY = 142;
  const artW = W - 112; // 888
  const artH = Math.round((artW * 3) / 4); // 666

  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, artX, artY, artW, artH, 18);
  ctx.fill();
  ctx.strokeStyle = '#16033a';
  ctx.lineWidth = 6;
  ctx.stroke();

  const img = await loadImage(product.imageData);
  if (img) {
    ctx.save();
    drawRoundedRect(ctx, artX + 4, artY + 4, artW - 8, artH - 8, 14);
    ctx.clip();
    const scale = Math.min((artW - 16) / img.width, (artH - 16) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = artX + (artW - dw) / 2;
    const dy = artY + (artH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = '#64748b';
    ctx.font = '700 26px "Arimo", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      lang === 'en' ? '[ Product Artwork ]' : '[ Dibujo del producto ]',
      artX + artW / 2,
      artY + artH / 2
    );
    ctx.textAlign = 'left';
  }

  // Winner Ribbon Stamp on Artwork Corner
  if (product.isWinner) {
    ctx.save();
    ctx.fillStyle = '#ffe600';
    ctx.strokeStyle = '#04134a';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, artX + 20, artY + 18, 250, 44, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c80018';
    ctx.font = '900 22px "Arimo", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      lang === 'en' ? '★ ROUND WINNER ★' : '★ GANADOR DE RONDA ★',
      artX + 145,
      artY + 41
    );
    ctx.restore();
  }

  // Yellow Product Copy Card
  const copyX = 56;
  const copyY = artY + artH + 20;
  const copyW = W - 112;
  const copyH = 264;

  ctx.fillStyle = '#ffe600';
  drawRoundedRect(ctx, copyX, copyY, copyW, copyH, 18);
  ctx.fill();
  ctx.strokeStyle = '#04134a';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Designer pill
  const byLabel =
    lang === 'en' ? `By ${product.designerName}` : `Por ${product.designerName}`;
  ctx.font = '800 20px "JetBrains Mono", monospace';
  const byW = Math.min(340, ctx.measureText(byLabel).width + 28);
  ctx.fillStyle = '#04134a';
  drawRoundedRect(ctx, copyX + copyW - byW - 22, copyY + 18, byW, 38, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe600';
  ctx.textAlign = 'center';
  ctx.fillText(byLabel, copyX + copyW - byW / 2 - 22, copyY + 38);
  ctx.textAlign = 'left';

  // Product Title
  ctx.fillStyle = '#16033a';
  ctx.font = '900 44px "Anton", Impact, Arial, sans-serif';
  const titleText = (product.title || (lang === 'en' ? 'UNNAMED PRODUCT' : 'PRODUCTO SIN NOMBRE')).toUpperCase();
  const titleLines = wrapLines(ctx, titleText, copyW - byW - 64, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, copyX + 26, copyY + 46 + i * 48);
  });

  // Slogan
  let nextY = copyY + 54 + Math.max(1, titleLines.length) * 44;
  if (product.slogan) {
    ctx.fillStyle = '#c80018';
    ctx.font = 'italic 800 26px "Arimo", Arial, sans-serif';
    const sloganLines = wrapLines(ctx, `“${product.slogan}”`, copyW - 52, 2);
    sloganLines.forEach((line, i) => {
      ctx.fillText(line, copyX + 26, nextY + i * 32);
    });
    nextY += sloganLines.length * 32 + 10;
  }

  // Description
  if (product.description) {
    ctx.fillStyle = '#04134a';
    ctx.font = '700 22px "Arimo", Arial, sans-serif';
    const descLines = wrapLines(ctx, product.description, copyW - 52, 3);
    descLines.forEach((line, i) => {
      ctx.fillText(line, copyX + 26, nextY + i * 28);
    });
  }

  // Bottom Problem + Restriction Prompt Boxes
  const boxY = copyY + copyH + 18;
  const boxH = H - boxY - 46;
  const halfW = (copyW - 18) / 2;

  // Problem Box
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, copyX, boxY, halfW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = '#1f6fe0';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#0a2f8f';
  ctx.font = '800 18px "Arimo", Arial, sans-serif';
  const probHeader =
    lang === 'en'
      ? `PROBLEM · BY ${product.problemAuthorName.toUpperCase()}`
      : `PROBLEMA · POR ${product.problemAuthorName.toUpperCase()}`;
  ctx.fillText(probHeader, copyX + 18, boxY + 28);
  ctx.fillStyle = '#04134a';
  ctx.font = '700 20px "Arimo", Arial, sans-serif';
  wrapLines(ctx, `“${product.problemText}”`, halfW - 36, 4).forEach((line, i) => {
    ctx.fillText(line, copyX + 18, boxY + 60 + i * 26);
  });

  // Restriction Box
  const restX = copyX + halfW + 18;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, restX, boxY, halfW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = '#c80018';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#c80018';
  ctx.font = '800 18px "Arimo", Arial, sans-serif';
  const restHeader =
    lang === 'en'
      ? `RESTRICTION · BY ${product.restrictionAuthorName.toUpperCase()}`
      : `RESTRICCIÓN · POR ${product.restrictionAuthorName.toUpperCase()}`;
  ctx.fillText(restHeader, restX + 18, boxY + 28);
  ctx.fillStyle = '#04134a';
  ctx.font = '700 20px "Arimo", Arial, sans-serif';
  wrapLines(ctx, `“${product.restrictionText}”`, halfW - 36, 4).forEach((line, i) => {
    ctx.fillText(line, restX + 18, boxY + 60 + i * 26);
  });

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const prefix = lang === 'en' ? 'impossible-product' : 'producto-imposible';
  link.download = `${prefix}-r${roundNumber}-${slugify(product.title || product.designerName)}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
