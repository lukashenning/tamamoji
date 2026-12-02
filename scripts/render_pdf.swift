// Render the pages of a PDF to PNG files at a given width (macOS only, no extra tools).
// Usage: swift scripts/render_pdf.swift <file.pdf> <width px> <out folder>
// Writes <out folder>/<name>-<page>.png (page = 1, 2, …) on a white background.

import AppKit
import PDFKit

let args = CommandLine.arguments
guard args.count == 4, let doc = PDFDocument(url: URL(fileURLWithPath: args[1])), let width = Double(args[2]) else {
  print("usage: swift render_pdf.swift <file.pdf> <width px> <out folder>")
  exit(1)
}
let out = URL(fileURLWithPath: args[3])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let name = URL(fileURLWithPath: args[1]).deletingPathExtension().lastPathComponent
for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i) else { continue }
  let box = page.bounds(for: .mediaBox)
  let scale = width / box.width
  let w = Int(box.width * scale), h = Int(box.height * scale)
  guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { continue }
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
  ctx.interpolationQuality = .high
  ctx.scaleBy(x: scale, y: scale)
  ctx.translateBy(x: -box.minX, y: -box.minY)
  page.draw(with: .mediaBox, to: ctx)
  guard let img = ctx.makeImage() else { continue }
  let rep = NSBitmapImageRep(cgImage: img)
  let file = out.appendingPathComponent("\(name)-\(i + 1).png")
  try? rep.representation(using: .png, properties: [:])?.write(to: file)
  print("\(file.lastPathComponent) \(w)×\(h)")
}
