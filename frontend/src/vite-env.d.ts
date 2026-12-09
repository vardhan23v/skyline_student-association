/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public backend origin for the split deployment, e.g. https://ssa-api.onrender.com/api. Empty = same origin. */
  readonly VITE_API_BASE_URL?: string;
  /** Public site origin used for canonical / Open Graph tags in index.html. Empty = relative links. */
  readonly VITE_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
