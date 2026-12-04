export type DevicePlatform = 'ios' | 'android';
export type DeviceFamily = 'phone' | 'tablet';
export type DeviceOrientation = 'portrait' | 'landscape';

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Cutout =
  | ({ kind: 'island'; radius: number } & Rect)
  | ({ kind: 'punch-hole'; radius: number } & Rect);

export type DeviceFrame = {
  id: string;
  version: number;
  name: string;
  platform: DevicePlatform;
  family: DeviceFamily;
  /** Native logical screen pixels used by capture assets. */
  screen: { width: number; height: number; cornerRadius: number };
  body: { width: number; height: number; cornerRadius: number };
  screenRect: Rect;
  cutout?: Cutout;
  colors: {
    frame: string;
    frameEdge: string;
    frameHighlight: string;
    screen: string;
  };
  buttons: { side: 'left' | 'right'; y: number; height: number }[];
  supportedOrientations: DeviceOrientation[];
  licensing: {
    kind: 'original-vector';
    note: string;
  };
};

export type DeviceGeometry = {
  orientation: DeviceOrientation;
  body: { width: number; height: number; cornerRadius: number };
  screen: { x: number; y: number; width: number; height: number; cornerRadius: number };
  cutout?: Cutout;
  buttons: { side: 'left' | 'right'; y: number; height: number }[];
};
