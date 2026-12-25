import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import clerkClips from "../data/clerk-clips.json";
import savedAudio from "../data/saved-audio.json";
import { TRANSLATED_LANGUAGES } from "../lib/languages";
import { earlierClip, playClip } from "./play-clip";

/** A player that can't play the addresses in `broken`. */
function player(broken: Record<string, string>) {
  const tried: string[] = [];
  const audio = {
    src: "",
    play() {
      tried.push(this.src);
      return broken[this.src] ? Promise.reject(Object.assign(new Error(), { name: broken[this.src] })) : Promise.resolve();
    },
  };
  return { audio: audio as unknown as HTMLAudioElement, tried };
}
const clip = "/audio/clerk/id-en.mp3";
const earlier = "/audio/earlier/clerk/id-en.mp3";

describe("a saved clip", () => {
  it("plays the new recording", async () => {
    const { audio, tried } = player({});
    await playClip(audio, clip);
    expect(tried).toEqual([clip]);
  });
  it("falls back to the earlier recording when the new one can't be played", async () => {
    const { audio, tried } = player({ [clip]: "NotSupportedError" });
    await playClip(audio, clip);
    expect(tried).toEqual([clip, earlier]);
  });
  it("gives up when neither plays, so that the phone's own voice can take over", async () => {
    await expect(playClip(player({ [clip]: "NotSupportedError", [earlier]: "NotSupportedError" }).audio, clip)).rejects.toThrow();
  });
  it.each(["AbortError", "NotAllowedError"])("doesn't start the earlier one after %s", async (name) => {
    const { audio, tried } = player({ [clip]: name });
    await expect(playClip(audio, clip)).rejects.toThrow();
    expect(tried).toEqual([clip]);
  });
  it("has no earlier recording for a real letter", async () => {
    const live = "data:audio/mpeg;base64,AAAA";
    const { audio, tried } = player({ [live]: "NotSupportedError" });
    await expect(playClip(audio, live)).rejects.toThrow();
    expect(tried).toEqual([live]);
  });
});

it("every saved clip in English and Hindi has a new and an earlier recording, and they differ", () => {
  const translated: string[] = TRANSLATED_LANGUAGES.map((language) => `/audio/01-explanation-${language}.mp3`);
  const all = [...Object.keys(clerkClips).map((name) => `/audio/clerk/${name}.mp3`), ...Object.values(savedAudio).filter((address) => !translated.includes(address))];
  expect(all).toHaveLength(38);
  for (const address of all) {
    const files = [address, earlierClip(address)!].map((place) => `public${place}`);
    for (const file of files) expect(existsSync(file) && statSync(file).size > 5000, file).toBe(true);
    expect(readFileSync(files[0]).equals(readFileSync(files[1])), address).toBe(false);
  }
});
