// jsdom ships no types and @types/jsdom does not match jsdom 25. test-mermaid.ts uses only this part.
declare module 'jsdom' {
  export class JSDOM {
    constructor(html: string);
    readonly window: { readonly document: unknown };   // no DOM lib here: the test only copies these to globalThis
  }
}
