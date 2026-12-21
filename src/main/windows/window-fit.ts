type Size = { width: number; height: number };

const PREFERRED: Size = { width: 1200, height: 800 };
const SMALLEST: Size = { width: 960, height: 640 };
// Below this many CSS pixels the setup pages keep little room between the title and the footer.
const ROOMY: Size = { width: 720, height: 480 };

export const isCramped = ({ width, height }: Size, zoom: number) =>
  width / zoom < ROOMY.width || height / zoom < ROOMY.height;

// A window taller than the screen hides the setup footer, and with it Continue.
export const fitSetupWindow = (workArea: Size, zoom: number) => ({
  width: Math.min(PREFERRED.width, workArea.width),
  height: Math.min(PREFERRED.height, workArea.height),
  minWidth: Math.min(SMALLEST.width, workArea.width),
  minHeight: Math.min(SMALLEST.height, workArea.height),
  maximize:
    workArea.width < PREFERRED.width ||
    workArea.height < PREFERRED.height ||
    isCramped(PREFERRED, zoom),
});
