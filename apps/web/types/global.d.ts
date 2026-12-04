export {};

declare global {
  interface Window {
    __APPORA_RENDER_RESULT__?: {
      fixtureId: string;
      artboardIndex: number;
      width: number;
      height: number;
      renderMs: number;
      warnings: { code: string; message: string }[];
      fonts: { family: string; weight: number }[];
    };
    ApporaRenderer?: {
      version: string;
      render: (payload: unknown) => Promise<unknown>;
    };
  }
}
