/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_DATA_MODE?: "demo" | "live";
  readonly VITE_BASEMAP_LIGHT?: string;
  readonly VITE_BASEMAP_DARK?: string;
  readonly VITE_APP_VERSION?: string;
}
