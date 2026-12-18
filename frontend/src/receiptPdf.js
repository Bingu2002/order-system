import { jsPDF } from "jspdf";
import { PRODUCTS, money, formatDate, shortId } from "./catalog.js";

// Palette as [r, g, b] (jsPDF wants numbers, not hex)
const SAND = [234, 226, 204]; // #EAE2CC
const LINEN = [222, 214, 194]; // #DED6C2
const STONE = [206, 198, 176]; // #CEC6B0
const TAUPE = [182, 176, 158]; // #B6B09E
const PAPER = [250, 247, 239]; // lightest tint, for the paper itself
const INK = [59, 55, 46]; // dark text
const OK = [79, 107, 74]; // stamp green
const NO = [154, 59, 46]; // stamp red

const W = 80; // receipt width in mm (like a till roll)
const M = 6; // side margin in mm

// Builds the receipt and returns the jsPDF document (handy for testing)
export function buildReceiptPdf(order) {
  const items = order.items || [];
  const H = 150 + items.length * 9; // page grows with the number of items
  const doc = new jsPDF({ unit: "mm", format: [W, H] });

  // Background: the paper, with a band of the palette at the top
  doc.setFillColor(...PAPER);
  doc.rect(0, 0, W, H, "F");
  doc.setFillColor(...SAND);
  doc.rect(0, 0, W, 4, "F");
  doc.setFillColor(...LINEN);
  doc.rect(0, 4, W, 2, "F");

  let y = 16; // current writing position, moves down the page

  // Title
  doc.setTextColor(...INK);
  doc.setFont("courier", "bold");
  doc.setFontSize(14);
  doc.text("ORDER TRACKER", W / 2, y, { align: "center" });
  y += 5;
  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.text("cloud order processing - receipt", W / 2, y, { align: "center" });
  y += 5;
  y = dashedLine(doc, y);

  // Details (label on the left, value on the right)
  const details = [
    ["Receipt", shortId(order.orderId)],
    ["Date", formatDate(order.createdAt)],
    ["Customer", order.customerName],
    ["Payment", order.paymentMode === "SIMULATED_DECLINED" ? "Card (declined)" : "Card (simulated)"],
  ];
  doc.setFontSize(8.5);
  for (const [label, value] of details) {
    doc.text(label, M, y);
    doc.text(String(value), W - M, y, { align: "right" });
    y += 5;
  }
  y = dashedLine(doc, y);

  // Line items
  for (const item of items) {
    const product = PRODUCTS[item.productId] || { name: item.productId, price: 0 };
    doc.setFontSize(9);
    doc.text(product.name, M, y);
    doc.text(money(product.price * item.quantity), W - M, y, { align: "right" });
    y += 4;
    doc.setFontSize(7.5);
    doc.text(`  ${item.quantity} x ${money(product.price)}`, M, y);
    y += 5;
  }
  y = dashedLine(doc, y);

  // Total (from the server)
  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL", M, y + 1);
  doc.text(money(order.total), W - M, y + 1, { align: "right" });
  y += 8;

  // Status reason, wrapped to the page width
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  const reason = doc.splitTextToSize(order.reason || order.status, W - 2 * M);
  doc.text(reason, W / 2, y, { align: "center" });
  y += reason.length * 4 + 2;

  // The stamp
  const confirmed = order.status === "CONFIRMED";
  drawStamp(doc, confirmed ? "CONFIRMED" : "REJECTED", confirmed ? OK : NO, W / 2, y + 14);
  y += 32;

  // Footer
  doc.setTextColor(...INK);
  doc.setFontSize(6.5);
  doc.text(order.orderId, W / 2, y, { align: "center" });
  y += 4;
  doc.text("Thank you for your order", W / 2, y, { align: "center" });

  // Torn edge at the bottom: palette band with paper-coloured teeth
  tornEdge(doc, H);

  return doc;
}

// Called by the button: builds the PDF and starts the download
export function downloadReceiptPdf(order) {
  buildReceiptPdf(order).save(`receipt-${shortId(order.orderId)}.pdf`);
}

// ---------- small drawing helpers ----------

// A dotted separator line; returns the new y position
function dashedLine(doc, y) {
  doc.setDrawColor(...TAUPE);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(M, y - 1, W - M, y - 1);
  doc.setLineDashPattern([], 0); // back to solid lines
  return y + 5;
}

// A tilted rubber stamp: a double box with the word inside
function drawStamp(doc, word, color, cx, cy) {
  const angle = 10; // degrees, tilted anticlockwise
  const rad = (angle * Math.PI) / 180;

  // Turns an offset from the centre into a rotated page position
  const at = (dx, dy) => [
    cx + dx * Math.cos(rad) + dy * Math.sin(rad),
    cy - dx * Math.sin(rad) + dy * Math.cos(rad),
  ];

  doc.setDrawColor(...color);
  doc.setTextColor(...color);
  doc.setFont("courier", "bold");
  doc.setFontSize(18);
  const textW = doc.getTextWidth(word);

  // Two boxes, one inside the other
  for (const [w, h, line] of [[textW + 10, 15, 0.9], [textW + 6.5, 11.5, 0.4]]) {
    const corners = [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)];
    doc.setLineWidth(line);
    // jsPDF.lines wants steps relative to the first corner
    const steps = corners.slice(1).map((c, i) => [c[0] - corners[i][0], c[1] - corners[i][1]]);
    doc.lines(steps, corners[0][0], corners[0][1], [1, 1], "S", true);
  }

  // The word, centred in the box (baseline sits a little below centre)
  const [tx, ty] = at(-textW / 2, 2.2);
  doc.text(word, tx, ty, { angle });
}

// Zig-zag "torn paper" edge along the bottom of the page
function tornEdge(doc, H) {
  doc.setFillColor(...STONE);
  doc.rect(0, H - 5, W, 5, "F");
  doc.setFillColor(...PAPER);
  const tooth = 4;
  for (let x = 0; x < W; x += tooth) {
    doc.triangle(x, H - 5, x + tooth, H - 5, x + tooth / 2, H - 2, "F");
  }
}