import { drawIcon } from "@/components/drawIcon";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return drawIcon(size.width);
}
