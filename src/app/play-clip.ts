/** Where the earlier recording of a saved clip is: "/audio/clerk/id-en.mp3" is also at "/audio/earlier/clerk/id-en.mp3". */
export const earlierClip = (address: string) => (address.startsWith("/audio/") ? address.replace("/audio/", "/audio/earlier/") : null);

/**
 * Plays a sound. If a saved clip doesn't load or play, its earlier recording plays instead.
 * Not when the player was stopped or given another sound meanwhile, or when the phone allows no sound at all.
 */
export async function playClip(audio: HTMLAudioElement, address: string): Promise<void> {
  audio.src = address;
  try {
    await audio.play();
  } catch (error) {
    const earlier = earlierClip(address);
    const name = (error as Error)?.name;
    if (!earlier || name === "AbortError" || name === "NotAllowedError") throw error;
    audio.src = earlier;
    await audio.play();
  }
}
