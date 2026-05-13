import type { RefObject } from "react";
import { InteractionManager, Platform } from "react-native";
import { captureRef } from "react-native-view-shot";
import type ViewShot from "react-native-view-shot";



// called upon receipt being ready

export async function captureView(
  ref: RefObject<ViewShot>,
): Promise<string> {
  const uri = await captureRef(ref.current, { format: "png", quality: 0.9, result: "tmpfile" });
  return uri;
}



/**
 * 
 * @param getRef 
 * @param isReady 
 * @returns 
 
export async function captureView(
  getRef: () => RefObject<ViewShot> | null,
  isReady: () => boolean,
): Promise<string> {
  const interval = 200;
  let waited = 0;

  // while there is no ref, wait for 15 seconds
  while (!getRef()?.current && waited < 15000) {
    await new Promise((r) => setTimeout(r, interval));
    waited += interval;
  }
  // error if ref does initialize in time
  const ref = getRef()?.current;
  if (!ref) throw new Error("Ref not initialized within timeout");

  waited = 0;

  // another 20 seconds
  while (!isReady() && waited < 20000) {
    await new Promise((r) => setTimeout(r, interval));
    waited += interval;
  }
  if (!isReady()) throw new Error("Not ready within timeout");

  await new Promise((r) => setTimeout(r, 200));
  const liveRef = getRef()?.current;
  if (!liveRef) throw new Error("Ref disappeared before capture");

  const opts: any = { format: "png", quality: 0.9, result: "tmpfile" };
  if (Platform.OS === "android") opts.android = { delay: 200 };

  await new Promise((r) => requestAnimationFrame(r));
  if (Platform.OS !== "web") {
    await new Promise<void>((r) =>
      InteractionManager.runAfterInteractions(() => r()),
    );
  }

  const uri = await captureRef(liveRef, opts);
  if (!uri) throw new Error("Captured URI is empty");
  return uri;
}
*/