import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { downloadFile } from './download.js';

const ink = [17, 26, 36];
const red = [175, 24, 40];
const muted = [78, 95, 113];
const font = 'GoogleSans';
const regularFont = 'google-sans-400.ttf';
const boldFont = 'google-sans-700.ttf';
const margin = 15;
const emittedAt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const clean = (value) => String(value ?? '-').replace(/[–—]/g, '-').replace(/[\u00a0\u202f]/g, ' ');

function registerFont(doc, filename, weight, bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  doc.addFileToVFS(filename, binary);
  doc.addFont(filename, font, weight);
}

export function createBmaReport({ title, scope, metrics, tables, landscape = false, date = new Date() }, { logo, regular, bold }) {
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', putOnlyUsedFonts: true, compress: true });
  registerFont(doc, regularFont, 'normal', regular);
  registerFont(doc, boldFont, 'bold', bold);
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const contentWidth = width - margin * 2;

  doc.setProperties({ title, author: 'BMA', subject: 'Gestão de Materiais' });
  doc.setFont(font, 'bold').setFontSize(22).setTextColor(...ink);
  doc.text(clean(title), margin, 43);
  doc.setFont(font, 'normal').setFontSize(9).setTextColor(...muted);
  const scopeLines = scope.flatMap((line) => doc.splitTextToSize(clean(line), contentWidth));
  if (scopeLines.length) doc.text(scopeLines, margin, 50);
  let cursor = 50 + scopeLines.length * 4 + 4;

  const boxGap = 3;
  const boxWidth = (contentWidth - boxGap * (metrics.length - 1)) / metrics.length;
  metrics.forEach(([label, value], index) => {
    const x = margin + index * (boxWidth + boxGap);
    doc.setFillColor(246, 247, 250).roundedRect(x, cursor, boxWidth, 20, 2, 2, 'F');
    doc.setFillColor(...red).rect(x, cursor + 3, 0.6, 14, 'F');
    doc.setFont(font, 'normal').setFontSize(8).setTextColor(...muted);
    doc.text(clean(label), x + 3, cursor + 4, { maxWidth: boxWidth - 6, baseline: 'top' });
    doc.setFont(font, 'bold').setFontSize(10).setTextColor(...ink);
    doc.text(clean(value), x + 3, cursor + 16, { maxWidth: boxWidth - 6 });
  });
  cursor += 29;

  for (const { title: section, columns, rows, numeric = [] } of tables) {
    if (cursor + 24 > height - margin) {
      doc.addPage();
      cursor = 37;
    }
    doc.setFont(font, 'bold').setFontSize(12).setTextColor(...ink);
    doc.setFillColor(...red).roundedRect(margin, cursor - 3.2, 1.25, 3.6, .5, .5, 'F');
    doc.text(clean(section), margin + 4, cursor);
    doc.setFont(font, 'normal').setFontSize(8);
    const columnStyles = Object.fromEntries(numeric.map((column) => {
      const textWidth = rows.reduce((max, row) => Math.max(max, doc.getTextWidth(clean(row[column]))), 0);
      return [column, { halign: 'right', minCellWidth: Math.min(36, textWidth + 5) }];
    }));
    autoTable(doc, {
      startY: cursor + 4,
      margin: { left: margin, right: margin, top: 35, bottom: 17 },
      head: [columns.map(clean)],
      body: rows.length ? rows.map((row) => row.map(clean)) : [[{
        content: 'Nenhum registro encontrado.', colSpan: columns.length,
      }]],
      theme: 'striped',
      rowPageBreak: 'avoid',
      styles: { font: font, fontSize: 8, cellPadding: 2.3, textColor: ink, overflow: 'linebreak' },
      headStyles: { fillColor: [249, 235, 238], textColor: [120, 24, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [246, 248, 251] },
      columnStyles,
    });
    cursor = doc.lastAutoTable.finalY + 9;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFillColor(251, 247, 248).rect(0, 0, width, 26, 'F');
    doc.setFillColor(...red).rect(0, 0, width, 1.1, 'F');
    doc.setDrawColor(230, 213, 219).setLineWidth(.25).line(margin, 25.8, width - margin, 25.8);
    if (logo) {
      const image = doc.getImageProperties(logo);
      const logoWidth = Math.min(42, 18 * image.width / image.height);
      const logoHeight = logoWidth * image.height / image.width;
      doc.addImage(logo, 'PNG', margin, (25 - logoHeight) / 2, logoWidth, logoHeight, 'bma-logo');
    } else {
      doc.setFont(font, 'bold').setFontSize(20).setTextColor(...red);
      doc.text('BMA', margin, 16);
    }
    doc.setFont(font, 'bold').setFontSize(10).setTextColor(...ink);
    doc.text('Gestão de Materiais', width - margin, 11, { align: 'right' });
    doc.setFont(font, 'normal').setFontSize(8).setTextColor(...muted);
    doc.text('Emitido em ' + emittedAt.format(date), width - margin, 17, { align: 'right' });
    if (page > 1) {
      doc.setFont(font, 'bold').setFontSize(8).setTextColor(...muted);
      doc.text(clean(title), margin, 31);
    }
    doc.setDrawColor(215, 223, 231).line(margin, height - 13, width - margin, height - 13);
    doc.setFont(font, 'normal').setFontSize(8).setTextColor(...muted);
    doc.text('BMA  |  Dados do estoque', margin, height - 8);
    doc.text('Página ' + page + ' de ' + pages, width - margin, height - 8, { align: 'right' });
  }
  return doc;
}

async function readAsset(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('Não foi possível carregar os arquivos do modelo BMA.');
  return new Uint8Array(await response.arrayBuffer());
}

export async function downloadBmaReport(report, signal) {
  const [logo, regular, bold] = await Promise.all([
    readAsset('./dashboard/logo-sidebar.png', signal).catch(() => null),
    readAsset('./fonts/' + regularFont, signal),
    readAsset('./fonts/' + boldFont, signal),
  ]);
  signal?.throwIfAborted();
  const date = new Date();
  const pdf = createBmaReport({ ...report, date }, { logo, regular, bold });
  const filename = 'BMA-' + report.filename + '-' + date.toLocaleDateString('sv-SE') + '.pdf';
  downloadFile(filename, pdf.output('arraybuffer'), 'application/pdf');
}
