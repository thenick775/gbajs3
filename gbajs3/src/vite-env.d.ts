/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- extending type
interface ImportMetaEnv {
  readonly VITE_GBA_SERVER_LOCATION: string;
  readonly VITE_GBA_RELEASE_VERSION?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
