/**
 * The page's ambient modules, declared here so the typecheck does not
 * need vite's own types (the root package does not carry vite).
 */

declare module "*?url" {
  const src: string
  export default src
}

declare module "*.css" {
  const css: string
  export default css
}
