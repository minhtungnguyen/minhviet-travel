declare module 'word-extractor' {
  type WordDocument = { getBody(): string; getHeaders?(options?: { includeFooters?: boolean }): string; getTextboxes?(): string }
  export default class WordExtractor {
    extract(source: string | Buffer): Promise<WordDocument>
  }
}

declare module 'heic-convert' {
  export default function convert(options: { buffer: ArrayBuffer; format: 'JPEG' | 'PNG'; quality?: number }): Promise<ArrayBuffer>
}
