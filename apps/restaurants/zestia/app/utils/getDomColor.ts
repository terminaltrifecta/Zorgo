import sharp from "sharp"
import path from "path"
import fs from "fs"


export async function getDominantColor(imagePath: string): Promise<string> {
    try {
        const fullPath = path.join(process.cwd(), "public", imagePath)
        if (!fs.existsSync(fullPath)) return "#ffffff"

        const borderSize = 1 // px to sample from each edge

        const { data, info } = await sharp(fullPath)
            .resize(100, 100)
            .raw()
            .toBuffer({ resolveWithObject: true })

        const { width, height, channels } = info
        const pixels: [number, number, number][] = []

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const isBorder =
                    x < borderSize || x >= width - borderSize ||
                    y < borderSize || y >= height - borderSize

                if (isBorder) {
                    const idx = (y * width + x) * channels
                    pixels.push([data[idx]!, data[idx + 1]!, data[idx + 2]!])
                }
            }
        }

        const avg = pixels.reduce(
            (acc, [r, g, b]) => [acc[0] + r, acc[1] + g, acc[2] + b],
            [0, 0, 0]
        ).map(v => Math.round(v / pixels.length))

        return `rgb(${avg[0]}, ${avg[1]}, ${avg[2]})`
    } catch {
        return "#ffffff"
    }
}