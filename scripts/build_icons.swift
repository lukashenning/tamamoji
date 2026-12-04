// The home-screen app icons (D155) from the user's egg drawing art/icon/egg.png: on a white tile, the
// drawing (636 px with its white margin) takes 636/824 of the tile's width, centred, as in the user's
// reference (an 824 px tile on a 1024 px canvas). The egg then fills ~71% of the tile's height and
// stays inside Android's round safe zone (80%), so the same picture is also the maskable icon.
//
// Usage: swift scripts/build_icons.swift      (writes assets/icons/*.png)

import AppKit

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let source = NSImage(contentsOf: root.appendingPathComponent("art/icon/egg.png"))!
var rect = NSRect(origin: .zero, size: source.size)
let egg = source.cgImage(forProposedRect: &rect, context: nil, hints: nil)!
let SHARE = 636.0 / 824.0 // the drawing's width / the tile's

let out = root.appendingPathComponent("assets/icons")
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

for (name, size) in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)] {
  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!,
                      bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)) // white, no transparency (iOS would make it black)
  ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))
  ctx.interpolationQuality = .high
  let s = Double(size) * SHARE
  let o = (Double(size) - s) / 2
  ctx.draw(egg, in: CGRect(x: o, y: o, width: s, height: s))
  let png = NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
  try! png.write(to: out.appendingPathComponent(name))
  print(name, size)
}
