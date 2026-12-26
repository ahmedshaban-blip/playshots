/**
 * Device frames, generated from openbezels device specs (MIT, see
 * LICENSES-openbezels.txt). Geometry is measured, never hand-tuned.
 */
export interface DeviceFrame {
  id: string;
  src: string;
  /** body height / body width */
  aspect: number;
  /** screen inset / body width */
  inset: number;
  /** screen corner radius / body width */
  radius: number;
  /** screen height / screen width */
  screenAspect: number;
  /** what sits in the glass at the top of the screen */
  cutout: 'island' | 'hole' | 'none';
  /** cutout bottom edge, as a fraction of the screen height */
  cutoutBottom: number;
  /** cutout x-span, as fractions of the screen width */
  cutoutSpan: [number, number];
  /** home indicator rows, as a fraction of the screen height */
  homeBottom: number;
}

export const DEVICE_FRAMES: DeviceFrame[] = [
  {
    id: 'iphone-17-pro',
    src: 'frame-iphone.png',
    aspect: 2.086,
    inset: 0.03687,
    radius: 0.14286,
    screenAspect: 2.1741,
    cutout: 'island',
    cutoutBottom: 0.058,
    cutoutSpan: [0.344, 0.656],
    homeBottom: 0.0195,
  },
  {
    id: 'pixel-10-pro',
    src: 'frame-pixel.png',
    aspect: 2.1241,
    inset: 0.04351,
    radius: 0.11198,
    screenAspect: 2.2313,
    cutout: 'hole',
    cutoutBottom: 0.053,
    cutoutSpan: [0.462, 0.538],
    homeBottom: 0.0195,
  },
];

/** The frame follows the screenshot's own aspect, so the screen is never stretched. */
export function frameForShot(screen: HTMLImageElement | null): DeviceFrame {
  if (!screen?.naturalWidth || !screen?.naturalHeight) return DEVICE_FRAMES[0];
  const aspect = screen.naturalHeight / screen.naturalWidth;
  let best = DEVICE_FRAMES[0];
  for (const device of DEVICE_FRAMES) {
    if (Math.abs(device.screenAspect - aspect) < Math.abs(best.screenAspect - aspect)) best = device;
  }
  return best;
}
