import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

guard CommandLine.arguments.count == 2 else {
  fputs("usage: generate-icon.swift <output.png>\n", stderr)
  exit(2)
}

let outputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let size = 512
let colorSpace = CGColorSpaceCreateDeviceRGB()
guard let context = CGContext(
  data: nil,
  width: size,
  height: size,
  bitsPerComponent: 8,
  bytesPerRow: size * 4,
  space: colorSpace,
  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue,
) else {
  fputs("could not create drawing context\n", stderr)
  exit(1)
}

context.setFillColor(CGColor(red: 0.027, green: 0.094, blue: 0.153, alpha: 1))
context.fill(CGRect(x: 0, y: 0, width: size, height: size))

context.setStrokeColor(CGColor(red: 0.467, green: 0.878, blue: 0.757, alpha: 1))
context.setLineWidth(56)
context.setLineCap(.round)
context.addArc(
  center: CGPoint(x: 256, y: 256),
  radius: 145,
  startAngle: CGFloat.pi * 0.22,
  endAngle: CGFloat.pi * 1.78,
  clockwise: false,
)
context.strokePath()

context.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
context.fillEllipse(in: CGRect(x: 318, y: 112, width: 56, height: 56))

guard let image = context.makeImage(),
      let destination = CGImageDestinationCreateWithURL(
        outputURL as CFURL,
        UTType.png.identifier as CFString,
        1,
        nil,
      ) else {
  fputs("could not create PNG destination\n", stderr)
  exit(1)
}

CGImageDestinationAddImage(destination, image, nil)
guard CGImageDestinationFinalize(destination) else {
  fputs("could not write PNG\n", stderr)
  exit(1)
}
