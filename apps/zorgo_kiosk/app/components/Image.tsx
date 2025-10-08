import { Image as RNImage } from "react-native";
import { cssInterop } from "nativewind";

export const Image = cssInterop(RNImage, {
  className: "style",
});